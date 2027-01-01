import type { Rect, VacuumSpec } from "../src/utils/house-scene/house/format"
import { chargerOf, fitOf, guessFit, hasMap, layOf, mapIdOf, roomsOf, scoreOf, sightOf, spotOf } from "../src/utils/house-scene/house/vacuum"
import { around, rectOf, type LevelId } from "./model"
import { host } from "./host"
import { commit, doc, uploadPlan } from "./store"

const GOOD = 0.5
const WORDS: Record<LevelId, RegExp> = { ground: /parter|ground|d[oó][lł]|main/i, upper: /pi[eę]tro|poddasze|g[oó]r[ay]|upper|first|upstairs|attic/i }
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
const states = () => host?.hass().states ?? {}
const nameOf = (id: string) => String(states()[id]?.attributes.friendly_name ?? id)

const DRAWN_TRIES = 20
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const attributesOf = (id: string): Record<string, any> => states()[id]?.attributes ?? {}
function drawable(id: string) {
  const found = attributesOf(id)
  return hasMap(found) || !!found.entity_picture && !/wifi|_data$/.test(id) && (roomsOf(found).length > 0 || mapIdOf(found) !== undefined)
}
export const mapKey = (level: LevelId) => `vacuum_${level}` as const
export const mapsNow = () => Object.keys(states()).filter((id) => id.startsWith("camera.") && drawable(id)).map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name))
function mapsOf() {
  const camera = doc.house?.vacuum?.camera
  const all = mapsNow()
  const own = all.filter(({ id }) => camera && id.startsWith(camera))
  const mine = own.length ? own : all
  const saved = mine.filter(({ id }) => id !== camera)
  return saved.length ? saved : mine
}
const named = (level: LevelId, { id, name }: { id: string; name: string }) => WORDS[level].test(plain(`${name} ${states()[id]!.attributes.custom_name ?? ""}`))
const homeOf = (level: LevelId) => doc.house!.levels.find(({ id }) => id === level)?.rooms.map(({ inside }) => around(inside)) ?? []
export function mapsByLevel(): Partial<Record<LevelId, string>> {
  const out: Partial<Record<LevelId, string>> = {}
  let [maps, levels] = [mapsOf(), doc.house!.levels.map(({ id }) => id as LevelId)]
  const take = (level: LevelId, id: string) => {
    out[level] = id
    maps = maps.filter((one) => one.id !== id)
    levels = levels.filter((one) => one !== level)
  }
  for (const level of [...levels]) {
    const one = maps.find((map) => named(level, map))
    if (one) take(level, one.id)
  }
  const pairs = levels.flatMap((level) => maps.filter((map) => !(["ground", "upper"] as const).some((other) => named(other, map))).map(({ id }) => {
    const [rooms, home] = [roomsOf(states()[id]!.attributes), homeOf(level)]
    const fit = guessFit(rooms, home)
    return { level, id, score: fit ? scoreOf(fit, rooms, home) : 0 }
  })).sort((a, b) => b.score - a.score)
  for (const { level, id } of pairs) if (!out[level] && !Object.values(out).includes(id)) take(level, id)
  return out
}
export const vacuums = () => Object.keys(states()).filter((id) => id.startsWith("vacuum."))
export function fitsWell(level: LevelId) {
  const [one, fit] = [doc.extra.plans[mapKey(level)], doc.house?.vacuum?.maps?.[level]?.fit]
  return !!one?.map && !!fit && scoreOf(fit, one.map.rooms, homeOf(level)) >= GOOD
}
export function pickVacuum(entity: string) {
  if (doc.house!.vacuum?.entity !== entity) {
    for (const level of ["ground", "upper"] as const) delete doc.extra.plans[mapKey(level)]
    doc.house!.vacuum = { entity, ...relatives(entity) }
  }
  commit()
}
export async function fetchAll() {
  const missed: string[] = []
  for (const [level, source] of Object.entries(mapsByLevel()) as [LevelId, string][]) {
    try { if (await fetchMap(level, source, true) === "none") missed.push(`${source}: entity_picture`) } catch (error) { missed.push(error instanceof Error ? error.message : String(error)) }
  }
  return missed
}
export function relatives(entity: string): Pick<VacuumSpec, "battery" | "camera"> {
  const name = entity.split(".")[1]!
  const all = Object.keys(states())
  const battery = [`sensor.${name}_battery_level`, `sensor.${name}_battery`, `sensor.${name}_bateria`].find((id) => all.includes(id))
  const camera = [`camera.${name}_map`, `camera.${name}_mapa`, `camera.${name}`].find((id) => all.includes(id)) ?? all.find((id) => id.startsWith(`camera.${name}`) && hasMap(states()[id]!.attributes))
  return { ...(battery ? { battery } : {}), ...(camera ? { camera } : {}) }
}
function middleOf(level: LevelId) {
  const walls = (doc.house!.levels.find(({ id }) => id === level) ?? doc.house!.levels[0]!).walls
  if (!walls.length) return { x: 600, z: 500 }
  const [x0, x1, z0, z1] = around(walls.map(rectOf))
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
}
async function pictureOf(source: string) {
  let answer = await fetch(String(attributesOf(source).entity_picture))
  for (let i = 0; i < 3 && !answer.ok; i++) {
    await pause(700)
    answer = await fetch(String(attributesOf(source).entity_picture))
  }
  if (!answer.ok) throw new Error(`${source}: ${answer.status}`)
  const picture = await createImageBitmap(await answer.blob())
  const canvas = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height })
  canvas.getContext("2d")!.drawImage(picture, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"))
  if (!blob) throw new Error("png")
  return { width: picture.width, height: picture.height, file: new File([blob], "map.png", { type: "image/png" }) }
}
function chargerNow(attributes: Record<string, any>) {
  const spot = spotOf(chargerOf(attributes))
  return spot ? { x: spot.at[0], y: spot.at[1], a: spot.angle } : undefined
}
const guessOn = (level: LevelId, rooms: Rect[]) => guessFit(rooms, homeOf(level))
export async function fetchMap(level: LevelId, source: string, fresh = false): Promise<"laid" | "loose" | "none"> {
  if (!attributesOf(source).entity_picture) return "none"
  const ready = hasMap(attributesOf(source))
  let picture = await pictureOf(source)
  for (let i = 0; i < DRAWN_TRIES && !hasMap(attributesOf(source)); i++) await pause(400)
  if (!ready) picture = await pictureOf(source)
  const attributes = { ...attributesOf(source) }
  const { width, height, file } = picture
  const sight = sightOf(attributes.calibration_points, width, height)
  if (!sight || !roomsOf(attributes).length && mapIdOf(attributes) === undefined && !spotOf(attributes.vacuum_position)) throw new Error(`${source}: calibration_points`)
  const name = await uploadPlan(file)
  const before = doc.extra.plans[mapKey(level)]
  const rooms = roomsOf(attributes)
  const map = mapIdOf(attributes)
  const old = !fresh && before?.map && before.map.id === map ? fitOf(before.map.sight, before) : null
  const guess = old ?? guessOn(level, rooms)
  const scale = Math.hypot(...sight.slice(0, 2) as [number, number]) || 1
  const laid = guess ? layOf(sight, width / height, guess) : { ...middleOf(level), width: 0.1 / scale, height: (0.1 / scale) * (height / width), turn: 0 }
  doc.extra.plans[mapKey(level)] = { ...laid, file: name, opacity: before?.opacity ?? 0.9, map: { sight, id: map, rooms, dock: chargerNow(attributes) } }
  commit()
  return guess ? "laid" : "loose"
}
export function layAgain(level: LevelId) {
  const one = doc.extra.plans[mapKey(level)]
  const guess = one?.map && guessOn(level, one.map.rooms)
  if (!one?.map || !guess) return false
  Object.assign(one, layOf(one.map.sight, one.width / one.height, guess))
  commit()
  return true
}
export function dropMap(level: LevelId) {
  delete doc.extra.plans[mapKey(level)]
  const maps = doc.house?.vacuum?.maps
  if (maps) delete maps[level]
  commit()
}
export function dropVacuum() {
  delete doc.house!.vacuum
  for (const level of ["ground", "upper"] as const) delete doc.extra.plans[mapKey(level)]
  commit()
}

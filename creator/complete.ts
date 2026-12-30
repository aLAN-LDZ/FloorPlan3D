import { copiesOf } from "../src/utils/house-scene/house/parts"
import type { DeviceId, House, Mounted, Rect, RoomSpec } from "../src/utils/house-scene/house/format"
import { groundsOf } from "../src/utils/house-scene/house/grounds"
import { cornersOf, inGarage } from "../src/utils/house-scene/house/garages"
import { crosses } from "../src/utils/house-scene/house/land"
import { frontOfGarage, garageOf, originOf, plotOf, plotProblem } from "../src/utils/house-scene/house/plot"
import { mountAt } from "../src/utils/house-scene/house/mounts"
import { stands } from "../src/utils/house-scene/house/outline"
import { closed, areaOf, around, axisOf, openingRect, overlap, rectOf } from "./model"

export type Kept = "heatPump" | "powerBox" | "wallbox" | "water" | "inverter"
export const DEVICES: DeviceId[] = ["suv", "sedan", "wallbox", "septic", "station", "heatPump", "powerBox", "water", "inverter", "battery"]
export const devicesOf = (house: House, auto: boolean, kept: Kept[] = []): DeviceId[] => house.devices ?? (auto ? [...new Set<DeviceId>([...kept, ...Object.keys(house.outside.places ?? {}) as DeviceId[]])] : DEVICES)
export function complete(source: House, moved: Kept[] = []): House {
  const house: House = JSON.parse(JSON.stringify(source))
  house.devices = devicesOf(source, true, moved)
  const ground = house.levels.find(({ id }) => id === "ground")!
  const upper = house.levels.find(({ id }) => id === "upper")
  if (!ground.walls.length) return house
  const box = around(ground.walls.map(rectOf))
  const { ceiling } = house.heights
  const own = ground.rooms.find(({ id }) => id === source.equipment.room)
  const kept = moved.filter((key) => key !== "inverter" || own)

  for (const key of ["roof", "flats", "solar"] as const) delete house[key]

  const spot = (kind: string) => {
    const one = ground.openings.find((opening) => opening.kind === kind)
    const wall = one && ground.walls.find(({ id }) => id === one.wall)
    return one && wall ? { rect: openingRect(one, wall), axis: axisOf(wall) } : undefined
  }
  const entry = spot("entry")
  const [originX, originFront] = originOf(house)
  const beside = house.kind !== "apartment" && entry?.axis === "z"
  const behind = house.kind !== "apartment" && entry?.axis === "x" && originFront === box[3] && entry.rect[3] < box[3] - 1
  const doorX = beside ? originX : entry ? (entry.rect[0] + entry.rect[1]) / 2 : (box[0] + box[1]) / 2
  const front = beside || behind ? originFront : entry?.rect[3] ?? box[3]
  const patio: Rect[] = [beside ? [doorX - 75, doorX + 75, entry!.rect[2] - 25, front + 300] : behind ? [doorX - 130, doorX + 130, entry!.rect[2] - 150, entry!.rect[2]] : [doorX - 130, doorX + 130, front, front + 300]]
  const terrace = spot("sliding")
  if (terrace?.axis === "x") {
    const garden: Rect = [Math.max(box[0], terrace.rect[0] - 120), Math.min(box[1], terrace.rect[1] + 120), box[2] - 280, box[2]]
    if (!house.parts?.some((one) => one.kind === "deck" && one.level === "ground" && copiesOf(one).some((rect) => overlap(rect, garden)))) patio.push(garden)
  }
  const lights: House["outside"]["lights"] = []
  if (entry && house.roofs?.some(({ level, slopes, over: [x0, x1, z0, z1] }) => level === "ground" && !slopes && x0 < doorX - 60 && x1 > doorX + 60 && z0 < front + 70 && z1 > front + 70)) {
    lights.push({ zone: "przed_domem", at: [doorX - 60, front + 70] }, { zone: "przed_domem", at: [doorX + 60, front + 70] })
  }
  const [cx, wide] = [(box[0] + box[1]) / 2, box[1] - box[0]]
  const garage = garageOf(house)
  if (!house.outside.driveway && !house.outside.drawn?.includes("driveway") && garage && !frontOfGarage(house)) {
    const [x0, x1, , z] = garage
    const more = Math.max(380 - (x1 - x0), 70)
    const toRight = doorX < x0
    const wide: [number, number, number, number] = [x0 - (toRight ? 35 : more - 35), x1 + (toRight ? more - 35 : 35), z, z + 800]
    if (entry && !toRight) wide[1] = Math.max(Math.min(wide[1], doorX - 100), x1)
    if (entry && toRight) wide[0] = Math.min(Math.max(wide[0], doorX + 100), x0)
    house.outside.driveway = wide
  }
  house.outside = {
    ...house.outside, patio, step: [doorX - 60, doorX + 60, front + 300, front + 350], lights,
    buttons: { przed_domem: [doorX, 300, front + 150], lampki_ogrodowe: [doorX + 150, 105, front + 640], taras: [cx, 280, box[2] - 40] },
    cameras: house.outside.cameras ?? (house.kind === "apartment" ? [] : [
      { id: "wjazd", name: "Wjazd", label: "Wjazd", at: [box[0] + 30, ceiling - 20, box[3] + 12], look: [box[0] + 200, box[3] + 900], button: [box[0] - 15, ceiling - 20, box[3] + 45] },
      { id: "ogrod", name: "Ogród", label: "Ogród 360°", at: [box[1] - 40, ceiling - 20, box[2] - 12], button: [box[1] - 40, ceiling, box[2] - 45] },
    ]),
  }
  if (house.number) house.number.at = numberAt(house)

  const by = (...kinds: string[]) => kinds.map((kind) => ground.rooms.find((room) => room.kind === kind)).find(Boolean)
  const largest = (room: RoomSpec) => room.inside.reduce((best, one) => (areaOf(one) > areaOf(best) ? one : best))
  const tech = by("garage", "utility", "pantry", "hall") ?? ground.rooms[0]
  const [tx0, tx1, tz0] = tech ? largest(tech) : box
  const gate = spot("garage")
  house.equipment = {
    ...(tech ? { room: tech.id } : {}),
    inverter: { wall: tz0, at: tx0 + (tx1 - tx0) * 0.75, battery: tx0 + (tx1 - tx0) * 0.75 - Math.min(150, (tx1 - tx0) * 0.45) },
    wallbox: gate ? [gate.rect[1] + 35, gate.rect[3]] : [box[0] + 60, box[3]],
    powerBox: box[2] + (box[3] - box[2]) * 0.72, heatPump: box[2] + (box[3] - box[2]) * 0.88,
    heatPumpRoom: (by("utility", "garage", "pantry", "kitchen", "hall") ?? ground.rooms[0])?.id ?? "",
    water: [Math.min(box[1] - 60, cx + wide * 0.35), box[3]],
    ...Object.fromEntries(kept.map((key) => [key, source.equipment[key]])), ...(own && kept.includes("inverter") ? { room: own.id } : {}),
  }
  const holes = ground.openings.flatMap((one) => { const wall = ground.walls.find(({ id }) => id === one.wall); return wall ? [{ rect: openingRect(one, wall), k: axisOf(wall) === "x" ? 0 : 1 }] : [] })
  const dodge = (at: number, k: 0 | 1, line: number, half: number, taken: [number, number][] = []) => {
    const across = k ? 0 : 2
    const busy = [...holes.filter((one) => one.k === k && Math.abs(one.rect[across + 1]! - line) < 60).map(({ rect }): [number, number] => [rect[2 * k]!, rect[2 * k + 1]!]), ...taken].map(([a, b]) => [a - half - 5, b + half + 5] as const)
    const free = (one: number) => busy.every(([a, b]) => one <= a || one >= b)
    const [low, high] = [box[2 * k]! + half + 5, box[2 * k + 1]! - half - 5]
    return free(at) ? at : busy.flat().filter((one) => one >= low && one <= high && free(one)).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0] ?? at
  }
  const { equipment } = house
  equipment.wallbox = [dodge(equipment.wallbox[0], 0, equipment.wallbox[1], 20), equipment.wallbox[1]]
  equipment.water = [dodge(equipment.water[0], 0, equipment.water[1], 20, [[equipment.wallbox[0] - 20, equipment.wallbox[0] + 20]]), equipment.water[1]]
  equipment.heatPump = dodge(equipment.heatPump, 1, box[1], 55)
  equipment.powerBox = dodge(equipment.powerBox, 1, box[1], 40, [[equipment.heatPump - 55, equipment.heatPump + 55]])
  const mounts = kept.flatMap((key) => { const own = key !== "inverter" && source.equipment.mounts?.[key]; return own ? [[key, own] as const] : [] })
  if (mounts.length) {
    equipment.mounts = Object.fromEntries(mounts)
    for (const [key, { at }] of mounts) equipment.mounts[key as Mounted] = mountAt(house, key as Mounted, at) ?? equipment.mounts[key as Mounted]
  }
  const living = by("living", "dining", "hall")
  if (living) {
    const [x0, , z0] = largest(living)
    house.tree = { room: living.id, at: [x0 + 65, z0 + 65] }
  } else delete house.tree
  if (house.stairs && upper) {
    const { void: hole } = house.stairs
    const wider: Rect = [hole[0] - 25, hole[1] + 25, hole[2] - 25, hole[3] + 25]
    const beside = upper.rooms.filter(({ inside }) => inside.some((rect) => overlap(rect, wider)))
    house.stairs.room = (beside.find(({ kind }) => kind === "stairs" || kind === "hall") ?? beside[0] ?? upper.rooms[0])?.id ?? ""
  }
  return house
}

export function numberAt(house: House): readonly [number, number] {
  const ground = house.levels.find(({ id }) => id === "ground")!
  const door = ground.openings.find(({ kind }) => kind === "entry")
  const wall = ground.walls.find(({ id }) => id === door?.wall)
  const right = around(ground.walls.map(rectOf))[1]
  return door && wall ? [Math.min(openingRect(door, wall)[1] + 70, right - 40), 160] : [right - 100, 160]
}

export function problemsOf(house: House): { key: string; name?: string }[] {
  const out: { key: string; name?: string }[] = []
  const ground = house.levels.find(({ id }) => id === "ground")!
  if (!ground.walls.length) return [{ key: "problem.noWalls" }]
  if (!ground.rooms.length && !closed(ground.walls.map(rectOf))) return [{ key: "problem.notClosed" }]
  if (!ground.rooms.length) out.push({ key: "problem.noRooms" })
  const upper = house.levels.find(({ id }) => id === "upper")
  if (upper && !stands(upper)) out.push({ key: "problem.upperOpen" })
  const box = around(ground.walls.map(rectOf))
  const doors = ground.openings.filter((one, i, all) => one.kind === "garage" || (one.kind === "entry" && all.findIndex(({ kind }) => kind === "entry") === i))
  if (!doors.some(({ kind }) => kind === "entry")) out.push({ key: "problem.noEntry" })
  if (house.kind !== "apartment" && (house.garage === "built" || house.garage === "both") && !doors.some(({ kind }) => kind === "garage")) out.push({ key: "problem.noGarage" })
  for (const one of house.kind === "apartment" ? [] : doors) {
    const wall = ground.walls.find(({ id }) => id === one.wall)!
    if (axisOf(wall) !== "x" || ground.rooms.some(({ inside }) => inside.some((rect) => rect[2] > wall.from[1] && overlap(rect, [...openingRect(one, wall).slice(0, 2), wall.from[1], box[3]] as unknown as Rect)))) out.push({ key: one.kind === "entry" ? "problem.entrySide" : "problem.garageSide" })
  }
  for (const level of house.levels) for (const one of level.openings) {
    const wall = level.walls.find(({ id }) => id === one.wall)!
    if (level.openings.some((other) => other !== one && other.id > one.id && other.wall === one.wall && overlap(openingRect(one, wall), openingRect(other, wall)))) out.push({ key: "problem.openingsOverlap" })
  }
  if (upper && stands(upper) && !house.stairs) out.push({ key: "problem.noStairs" })
  if (house.kind !== "apartment" && (house.garage === "free" || house.garage === "both") && !house.outside.garages?.length) out.push({ key: "problem.noFreeGarage" })
  const home = house.levels[0]!.walls.map(rectOf).map(([x0, x1, z0, z1]) => ({ at: [(x0 + x1) / 2, (z0 + z1) / 2] as const, half: [(x1 - x0) / 2, (z1 - z0) / 2] as const }))
  if (house.outside.garages?.some((one) => cornersOf(one).some(([x, z]) => ground.rooms.some(({ inside }) => inside.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1))) || home.some(({ at, half }) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].some(([a, b]) => inGarage(one, [at[0] + a! * half[0], at[1] + b! * half[1]]))))) out.push({ key: "problem.garageHouse" })
  if (house.outside.paving?.some(({ ring }) => crosses(ring))) out.push({ key: "problem.pavingCross" })
  const bad = plotProblem(house)
  if (bad) out.push({ key: { few: "problem.plotFew", cross: "problem.plotCross", house: "problem.plotHouse" }[bad] })
  const { land, wx, wz } = plotOf(house)
  if (land) {
    const { aslant, gates, farExit } = groundsOf(house)
    if ((!aslant && !land.frontAt(farExit)) || gates.some(({ from, to }) => !land.frontAt(from) || !land.frontAt(to))) out.push({ key: "problem.plotGate" })
    const spots = [...(house.items ?? []).filter(({ room }) => !room).map(({ at }) => at), ...Object.values(house.outside.places ?? {}), ...(house.outside.garages ?? []).flatMap(cornersOf)]
    if (spots.some(([x, z]) => !land.within(wx(x), wz(z)))) out.push({ key: "problem.plotThings" })
  }
  return out
}

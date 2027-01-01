import type { GarageSpec, GateSpec, House, PavingSpec, Point } from "../src/utils/house-scene/house/format"
import { cornersOf, doorsOf, fromGarage } from "../src/utils/house-scene/house/garages"
import { groundsOf } from "../src/utils/house-scene/house/grounds"
import { crosses } from "../src/utils/house-scene/house/land"
import { CM, plotOf } from "../src/utils/house-scene/house/plot"
import { freeItemId } from "../src/utils/house-scene/house/upgrade"
import { t } from "./i18n"
import { commit, commitRoads, doc, fence, gatesNow, ownGates, result, ui } from "./store"

export const MOVERS = ["cover", "switch", "input_boolean"]
const WALL = 0.24
export function frontOf(x: number) {
  const { land, wx, toPlan, size } = plotOf(doc.house!)
  const at = wx(x)
  if (land) { const front = land.frontAt(at); return front ? toPlan(at, front.z - WALL)[1] : null }
  return Math.abs(at) < size.radius - 1 ? toPlan(at, size.middle + Math.sqrt((size.radius - WALL) ** 2 - at ** 2))[1] : null
}
function lineOf(at: number, width: number): [Point, Point] | null {
  const [from, to] = [at - width / 2, at + width / 2]
  const { land, wx, toPlan } = plotOf(doc.house!)
  if (!land) {
    const [left, right] = [frontOf(from), frontOf(to)]
    return left === null || right === null ? null : [[from, left], [to, right]]
  }
  const front = land.frontAt(wx(at))
  if (!front) return null
  const [low, high] = land.between(wx(from), wx(to), 0)
  if (!land.frontAt(low) || !land.frontAt(high)) return null
  const end = (x: number): Point => toPlan(x, front.z - Math.tan(front.angle) * (x - wx(at)))
  return [end(low), end(high)]
}
export const gateLine = ({ at, width }: GateSpec) => lineOf(at, width)
const wicketAt = (house: House) => { const { toPlan } = plotOf(house); const [from, to] = groundsOf(house).wicket.map((x) => toPlan(x, 0)[0]) as [number, number]; return { at: (from + to) / 2, width: to - from } }
export function wicketLine(): [Point, Point] | null {
  const house = result()
  const { aslant, wicket } = groundsOf(house)
  if (aslant) {
    const { leaf, along, out, share } = aslant
    const half = ((wicket[1] - wicket[0]) / 2) * share
    const { toPlan } = plotOf(house)
    const end = (k: number) => toPlan(leaf[0] + along[0] * half * k + out[0] * WALL, leaf[1] + along[1] * half * k + out[1] * WALL)
    return [end(-1), end(1)]
  }
  const { at, width } = wicketAt(house)
  return lineOf(at, width)
}
export function placeWicket([x, z]: Point) {
  const { outside } = doc.house!
  const old = outside.wicket
  const { land, wx, wz, toPlan } = plotOf(doc.house!)
  const spot = land && toPlan(...land.sideAt(wx(x), wz(z)).at)
  outside.wicket = spot ? [Math.round(spot[0]), Math.round(spot[1])] : Math.round(x)
  const house = result()
  const { aslant } = groundsOf(house)
  if (aslant ? aslant.share > 0.6 : stands(spot?.[0] ?? x, house)) return
  if (old === undefined) delete outside.wicket
  else outside.wicket = old
  ui.notice = t(land ? "yard.wicketShort" : "yard.wicketHere")
}
function stands(x: number, house: House) {
  const { at, width } = wicketAt(house)
  if (!lineOf(x, width) || !lineOf(at, width)) return false
  doc.house!.outside.wicket = Math.round(at)
  return true
}
export function resetWicket() {
  const before = fence()
  delete doc.house!.outside.wicket
  commitRoads(before)
}
export function drawOwn(kind: "driveway" | "path") {
  const { outside } = doc.house!
  outside.drawn = [...new Set([...outside.drawn ?? [], kind])]
}
export function dropUsual(kind: "driveway" | "path") {
  const before = fence()
  if (kind === "driveway") delete doc.house!.outside.driveway
  drawOwn(kind)
  ui.selected = null
  commitRoads(before)
}
export function gateAt(x: number, width: number) {
  const line = gateLine({ id: "", at: x, width })
  return line && Math.round((line[0][0] + line[1][0]) / 2)
}
export function addGate(x: number) {
  const width = 400
  const at = gateAt(x, width)
  if (at === null) return void (ui.notice = t("yard.gateHere"))
  if (gatesNow().some((one) => Math.abs(one.at - at) < (one.width + width) / 2 + 20)) return void (ui.notice = t("yard.gateClose"))
  const before = fence()
  const all = ownGates()
  const id = freeItemId(all, "gate")
  all.push({ id, at, width })
  ui.selected = { type: "gate", id }
  commitRoads(before)
}
export function dropCovered() {
  const { outside } = doc.house!
  const { driveway } = outside
  if (!driveway) return
  delete outside.driveway
  if (plotOf(doc.house!).replaced) drawOwn("driveway")
  else outside.driveway = driveway
}
export function addPaving(ring: Point[]) {
  if (crosses(ring)) return void (ui.notice = t("yard.cross"))
  const before = fence()
  const all = (doc.house!.outside.paving ??= [])
  const id = freeItemId(all, "paving")
  all.push({ id, ring })
  dropCovered()
  ui.shape = id
  ui.selected = { type: "paving", id }
  commitRoads(before)
  return id
}
/** Strefa niczego nie buduje, więc ogrodzenie i drogi zostają, a jej `id` nie może powtórzyć pokoju: czujniki obu są w `entities.presence`. */
export function addZone(ring: Point[]) {
  if (crosses(ring)) return void (ui.notice = t("yard.cross"))
  const all = (doc.house!.outside.zones ??= [])
  const taken = [...all, ...doc.house!.levels.flatMap(({ rooms }) => rooms)]
  const id = freeItemId(taken, "zone")
  all.push({ id, name: `${t("yard.zone")} ${all.length + 1}`, ring })
  ui.shape = id
  ui.selected = { type: "zone", id }
  commit()
  return id
}
export function dropZone(id: string) {
  const { outside, entities } = doc.house!
  outside.zones = outside.zones?.filter((one) => one.id !== id)
  if (!outside.zones?.length) delete outside.zones
  if (entities?.presence?.[id] !== undefined) delete entities.presence[id]
  if (entities?.presence && !Object.keys(entities.presence).length) delete entities.presence
  ui.selected = null
  ui.shape = ""
  commit()
}
export const movedRing = ({ ring }: Pick<PavingSpec, "ring">, dx: number, dz: number): Point[] => ring.map(([x, z]) => [x + dx, z + dz])
export const garageFits = (one: Pick<GarageSpec, "at" | "size" | "turn">, onPlot: (x: number, z: number) => boolean) => cornersOf(one).every(([x, z]) => onPlot(x, z))
export function addGarage(at: Point, onPlot: (x: number, z: number) => boolean) {
  const house = doc.house!
  const one: GarageSpec = { id: freeItemId(house.outside.garages ?? [], "garage"), at, size: [400, 620], roof: "flat" }
  if (!garageFits(one, onPlot)) return void (ui.notice = t("yard.garageHere"))
  ;(house.outside.garages ??= []).push(one)
  if (house.garage === "none") house.garage = "free"
  if (house.garage === "built") house.garage = "both"
  ui.selected = { type: "garage", id: one.id }
  commit()
}
export function paveTo(one: GarageSpec) {
  const last = doorsOf(one).at(-1)!
  const [half, front, turn] = [last.x + last.wide / 2 + 30, one.size[1] / 2 + 8, ((one.turn ?? 0) * Math.PI) / 180]
  let far = 500
  if (Math.cos(turn) > 0.25) for (far = 50; far < 8000; far += 10) {
    const [x, z] = fromGarage(one, 0, front + far)
    const edge = frontOf(x)
    if (edge === null || z >= edge + WALL / CM) break
  }
  const end = (side: number): Point => {
    const at = fromGarage(one, side * half, front + far)
    const edge = Math.cos(turn) > 0.25 ? frontOf(at[0]) : null
    return edge === null ? at : [at[0], edge + WALL / CM]
  }
  addPaving(([fromGarage(one, -half, front), fromGarage(one, half, front), end(1), end(-1)] as Point[]).map(([x, z]): Point => [Math.round(x), Math.round(z)]))
}
type Moved = { button?: string }
export function setMover(one: Moved, spot: Point, entity: string | undefined) {
  const house = doc.house!
  const all = (house.buttons ??= [])
  const old = all.find(({ id }) => id === one.button)
  if (!entity) {
    house.buttons = all.filter(({ id }) => id !== one.button)
    delete one.button
  } else if (old) old.entity = entity
  else {
    const id = freeItemId(all, "button")
    all.push({ id, level: "ground", at: [Math.round(spot[0]), 150, Math.round(spot[1])], entity, kind: "other" })
    one.button = id
  }
  commit()
}
export function moveMover({ button }: Moved, dx: number, dz: number) {
  const one = doc.house!.buttons?.find(({ id }) => id === button)
  if (one) one.at = [one.at[0] + dx, one.at[1], one.at[2] + dz]
}
export function dropMovers(all: Moved[]) {
  const gone = all.flatMap(({ button }) => button ?? [])
  if (gone.length) doc.house!.buttons = doc.house!.buttons?.filter(({ id }) => !gone.includes(id))
}
export const garageMovers = (one: GarageSpec): Moved[] => [one, ...one.more ?? []]
export function setDoors(one: GarageSpec, count: number) {
  const more = one.more ?? []
  dropMovers(more.slice(count - 1))
  const next = Array.from({ length: count - 1 }, (_, i) => more[i] ?? {})
  if (next.length) one.more = next
  else delete one.more
  commit()
}
export function dropYard(type: "paving" | "gate" | "garage", id: string) {
  const { outside } = doc.house!
  const before = fence()
  if (type === "paving") {
    outside.paving = outside.paving?.filter((one) => one.id !== id)
    if (!outside.paving?.length) delete outside.paving
  } else {
    const all: (GateSpec | GarageSpec)[] = type === "gate" ? ownGates() : outside.garages ?? []
    const gone = all.find((one) => one.id === id)
    if (gone) dropMovers("size" in gone ? garageMovers(gone) : [gone])
    if (type === "gate") outside.gates = ownGates().filter((one) => one.id !== id)
    else outside.garages = outside.garages?.filter((one) => one.id !== id)
    if (!outside.garages?.length) delete outside.garages
  }
  ui.selected = null
  commitRoads(before)
}
export function addGateButton() {
  const [x, z] = fence().gate
  const { terrain } = doc.house!.heights
  const all = (doc.house!.buttons ??= [])
  all.push({ id: freeItemId(all, "button"), level: "ground", at: [Math.round(x), Math.round(0.88 / CM + terrain), Math.round(z)], does: "gate" })
  commit()
}
export function turnCar(id: "suv" | "sedan", turn: number) {
  const { outside } = doc.house!
  const turns = { ...outside.turns, [id]: ((Math.round(turn) % 360) + 360) % 360 }
  if (!turns[id]) delete turns[id]
  if (Object.keys(turns).length) outside.turns = turns
  else delete outside.turns
}

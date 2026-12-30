import type { GarageSpec, GateSpec, PavingSpec, Point } from "../src/utils/house-scene/house/format"
import { cornersOf, doorWide, fromGarage } from "../src/utils/house-scene/house/garages"
import { crosses } from "../src/utils/house-scene/house/land"
import { CM, plotOf } from "../src/utils/house-scene/house/plot"
import { freeItemId } from "../src/utils/house-scene/house/upgrade"
import { t } from "./i18n"
import { commit, commitRoads, doc, fence, gatesNow, ownGates, ui } from "./store"

export const MOVERS = ["cover", "switch", "input_boolean"]
const WALL = 0.24
export function frontOf(x: number) {
  const { land, wx, toPlan, size } = plotOf(doc.house!)
  const at = wx(x)
  if (land) { const front = land.frontAt(at); return front ? toPlan(at, front.z - WALL)[1] : null }
  return Math.abs(at) < size.radius - 1 ? toPlan(at, size.middle + Math.sqrt((size.radius - WALL) ** 2 - at ** 2))[1] : null
}
export function gateLine({ at, width }: GateSpec): [Point, Point] | null {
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
  if (!plotOf(doc.house!).replaced) outside.driveway = driveway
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
export const movedRing = ({ ring }: PavingSpec, dx: number, dz: number): Point[] => ring.map(([x, z]) => [x + dx, z + dz])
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
  const [half, front, turn] = [doorWide(one) / 2 + 30, one.size[1] / 2 + 8, ((one.turn ?? 0) * Math.PI) / 180]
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
export function setMover(one: GateSpec | GarageSpec, spot: Point, entity: string | undefined) {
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
export function moveMover({ button }: GateSpec | GarageSpec, dx: number, dz: number) {
  const one = doc.house!.buttons?.find(({ id }) => id === button)
  if (one) one.at = [one.at[0] + dx, one.at[1], one.at[2] + dz]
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
    if (gone?.button) doc.house!.buttons = doc.house!.buttons?.filter((one) => one.id !== gone.button)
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

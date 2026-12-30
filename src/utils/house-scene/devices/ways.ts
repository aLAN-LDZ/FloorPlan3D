import { LIBRARY } from "../building/items"
import { CM, FOOTPRINT, GROUNDS, HOUSE, ITEMS, LAND, PATIO, placed, planAt, wx, wz } from "../building/plan"
import { CAR_SIZE, CAR_TURN, CAR_X, CAR_Z, DRIVE_START, DRIVEWAY, GATE_RADIUS, gateZ, HOUSE_X, ISLAND_RADIUS, ISLAND_Z, MOVED_BOX, onDriveway, SEDAN_TURN, SEDAN_X, SEDAN_Z, TREES } from "../constants"
import { doorsOf, fromGarage, inGarage } from "../house/garages"
import { pathTo, wayOut, type Way } from "../house/drive"
import { onShapes } from "../house/paving"
import { GATE_IN } from "../world/spread"

type Spot = readonly [x: number, z: number]
export type CarKey = "sedan" | "suv"
export const CARS: Record<CarKey, { at: Spot; turn: number }> = { suv: { at: [CAR_X, CAR_Z], turn: CAR_TURN }, sedan: { at: [SEDAN_X, SEDAN_Z], turn: SEDAN_TURN } }
const OWN_WAYS = GROUNDS.surfaces.length > 0 || !!HOUSE.outside.turns || !!HOUSE.outside.gates || GROUNDS.garages.length > 0
export const straight = (key: CarKey) => onDriveway(...CARS[key].at) && !CARS[key].turn
export const REARRANGED = GROUNDS.surfaces.length > 0 || GROUNDS.garages.length > 0 || !!CAR_TURN || !!SEDAN_TURN
export const freeRoute = (key: CarKey) => OWN_WAYS && !straight(key)
export const ROUND_ABOUT = MOVED_BOX || (freeRoute("suv") && REARRANGED)

const HOME = FOOTPRINT.map(([x0, x1, z0, z1]) => [wx(x0), wx(x1), wz(z0), wz(z1)] as const)
const TERRACE = PATIO.map(([x0, x1, z0, z1]) => [wx(x0), wx(x1), wz(z0), wz(z1)] as const)
const inAny = (all: typeof HOME, x: number, z: number, more: number) => all.some(([x0, x1, z0, z1]) => x > x0 - more && x < x1 + more && z > z0 - more && z < z1 + more)
const ROUND: readonly (readonly [number, number, number])[] = [...[...TREES, ...GROUNDS.far.trees].map(([x, z]) => [x, z, 0.25] as const), ...ITEMS.filter(({ room }) => !room).map(({ item, at: [x, z] }) => [wx(x), wz(z), (Math.max(...(LIBRARY[item]?.size.slice(0, 2) ?? [60])) / 2) * CM] as const)]
const GARAGES = GROUNDS.garages.length ? HOUSE.outside.garages! : []
export const garageOf = (key: CarKey) => {
  const at = planAt(...CARS[key].at) as [number, number]
  const one = GARAGES.find((garage) => inGarage(garage, at))
  if (!one) return
  const away = ({ x }: { x: number }) => { const [a, b] = fromGarage(one, x, 0); return Math.hypot(a - at[0], b - at[1]) }
  return doorsOf(one).reduce((best, door) => (away(door) < away(best) ? door : best)).key
}
function byGarage(x: number, z: number, more: number) {
  const at = planAt(x, z) as [number, number]
  return GARAGES.some((one) => {
    if (!inGarage(one, at, more / CM)) return false
    const [w, d] = one.size
    return !inFront(one, at, -d / 2 + 40, w) || !doorsOf(one).some(({ x: middle, wide }) => {
      const half = Math.max(wide / 2 - (more * 0.72) / CM, 12)
      return inGarage({ at: fromGarage(one, middle, 0), turn: one.turn, size: [half * 2, d + (4 * more) / CM] }, at)
    })
  })
}
export const localTo = (key: CarKey, x: number, z: number): Spot => {
  const { at, turn } = CARS[key]
  const [dx, dz] = [x - at[0], z - at[1]]
  return [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)]
}
export const fromCar = (key: CarKey, x: number, z: number): Spot => {
  const { at, turn } = CARS[key]
  return [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] - x * Math.sin(turn) + z * Math.cos(turn)]
}
const inFront = ({ at, turn = 0 }: { at: readonly [number, number]; turn?: number }, [x, z]: readonly [number, number], from: number, wide: number) => {
  const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
  const [dx, dz] = [x - at[0], z - at[1]]
  return dx * sin + dz * cos > from && Math.abs(dx * cos - dz * sin) < wide
}
const byCar = (key: CarKey, x: number, z: number, more: number) => { const [a, b] = localTo(key, x, z); return placed(key) && Math.abs(a) < CAR_SIZE[0] / 2 + more && Math.abs(b) < CAR_SIZE[1] / 2 + more }
const onPaved = (x: number, z: number) => (GROUNDS.paved && x > DRIVEWAY[0] && x < DRIVEWAY[1] && z > DRIVE_START) || onShapes(GROUNDS.surfaces, x, z)

export interface Leaving extends Way { gate: number; exit: { x: number; z: number; angle: number } }
const known = new Map<string, Leaving | null>()
export function leaving(key: CarKey, wide: boolean): Leaving | null {
  const name = `${key} ${wide}`
  if (!known.has(name)) known.set(name, find(key, wide && !!LAND))
  return known.get(name)!
}
function find(key: CarKey, wide: boolean): Leaving | null {
  const other = key === "suv" ? "sedan" : "suv"
  const { at, turn } = CARS[key]
  const costs = new Map<number, number>()
  const costOf = (x: number, z: number) => {
    if (wide ? !LAND!.within(x, z, 0.45) : Math.hypot(x, z - ISLAND_Z) > ISLAND_RADIUS - 0.5) return Infinity
    if (inAny(HOME, x, z, 0.52) || byGarage(x, z, 0.52)) return Infinity
    let cost = onPaved(x, z) ? ([[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]] as const).every(([a, b]) => onPaved(x + a, z + b)) ? 1 : 2 : 6
    if (inAny(TERRACE, x, z, 0.4)) cost += 25
    if (byCar(other, x, z, 0.5)) cost += 15
    if (ROUND.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 0.5)) cost += 25
    return cost
  }
  const costAt = (x: number, z: number) => {
    const spot = Math.round(x * 20) * 100_000 + Math.round(z * 20)
    let cost = costs.get(spot)
    if (cost === undefined) costs.set(spot, cost = costOf(x, z))
    return cost
  }
  const found = GROUNDS.exits.flatMap((one): Leaving[] => {
    const { gate, disc } = one
    const slot = wide ? one : disc
    if (!slot) return []
    const x = wide || !disc ? (one.from + one.to) / 2 : disc.at
    const front = wide ? LAND!.frontAt(x) : { z: gateZ(x) + GATE_IN, angle: Math.asin(x / GATE_RADIUS) }
    if (!front) return []
    const exit = { x, z: front.z - GATE_IN, angle: front.angle }
    const way = wayOut(at, turn, exit, costAt)
    return way ? [{ ...way, gate, exit }] : []
  })
  return found.sort((a, b) => a.cost - b.cost)[0] ?? null
}

const START: Spot = [HOUSE_X, 2.45]
export function walkTo(to: Spot, from: Spot = START): Spot[] {
  const cost = (x: number, z: number) => {
    if (inAny(HOME, x, z, 0.12) || byGarage(x, z, 0.12)) return Infinity
    if (byCar("suv", x, z, 0.09) || byCar("sedan", x, z, 0.09)) return Infinity
    return ROUND.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 0.15) ? 8 : onPaved(x, z) ? 1 : 1.3
  }
  return pathTo(from, to, cost) ?? [from, to]
}
export function besidePort([x, z]: Spot, far: number): Spot {
  const side = localTo("suv", x, z)[0] < 0 ? -1 : 1
  return [x + Math.cos(CAR_TURN) * side * far, z - Math.sin(CAR_TURN) * side * far]
}
export function doorOf(key: CarKey): Spot {
  const [left, right] = [fromCar(key, 0.635, 0.1), fromCar(key, -0.635, 0.1)]
  const away = ([x, z]: Spot) => Math.hypot(x - START[0], z - START[1]) + (inAny(HOME, x, z, 0.1) ? 100 : 0)
  return away(left) < away(right) ? left : right
}

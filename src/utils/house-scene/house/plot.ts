import type { DeviceId, House, Point } from "./format"
import { landOf, landProblem } from "./land"

export const CM = 0.005715
export const DOOR_X = -0.68
const FRONT = 0.74
const SMALLEST = 9.4
const STREET = 7.2
const MARGIN = 1.6
export const DRIVEWAY = [-4.57, -1.63] as const
export const CAR_SIZE = [0.98, 2.44] as const

export const OUTDOOR: readonly DeviceId[] = ["suv", "sedan", "wallbox", "septic", "station", "heatPump", "powerBox", "water"]
export type Placed = "suv" | "sedan" | "septic" | "station"
export const PLACES: Record<Placed, readonly [x: number, z: number]> = { suv: [-2.255, 2.16], sedan: [-3.45, 2.16], septic: [4.75, 4.8], station: [5.2, -7.2] }

export function originOf(house: House): Point {
  const ground = house.levels.find(({ id }) => id === "ground")
  if (!ground?.walls.length) return [600, 1000]
  const spot = (kind: string) => {
    const one = ground.openings.find((opening) => opening.kind === kind)
    const wall = one && ground.walls.find(({ id }) => id === one.wall)
    if (!one || !wall) return
    const k = wall.from[1] === wall.to[1] ? 0 : 1
    return { from: wall.to[k] < wall.from[k] ? wall.from[k] - one.at - one.width : wall.from[k] + one.at, front: wall.from[1 - k]! + wall.thick / 2, one }
  }
  const [entry, garage] = house.kind === "apartment" ? [] : [spot("entry"), spot("garage")]
  const edges = (k: 0 | 1) => ground.walls.flatMap(({ from, to, thick }) => [Math.min(from[k], to[k]) - thick / 2, Math.max(from[k], to[k]) + thick / 2])
  const xs = edges(0)
  return [
    entry ? entry.from + Math.min(entry.one.width, entry.one.leaf ?? 100) / 2 : (Math.min(...xs) + Math.max(...xs)) / 2,
    (entry ?? garage)?.front ?? Math.max(...edges(1)),
  ]
}
export function sizeOf(house: House) {
  const [ox, oz] = originOf(house)
  const corners = house.levels.flatMap(({ walls }) => walls.flatMap(({ from, to, thick }) => [from, to].flatMap(([x, z]) => [-1, 1].map((side) => [DOOR_X + (x + (side * thick) / 2 - ox) * CM, FRONT + (z - thick / 2 - oz) * CM] as const))))
  const most = (values: number[]) => Math.max(0, ...values)
  const right = most(corners.map(([x]) => x - 4))
  const left = most(corners.map(([x]) => -x - 5.8))
  const back = most(corners.map(([, z]) => -z - 8.6))
  let radius = Math.max(SMALLEST, SMALLEST + right, SMALLEST + left, SMALLEST + back / 2)
  while (radius < 60 && corners.some(([x, z]) => Math.hypot(x, z - STREET + radius) > radius - MARGIN)) radius += 0.1
  return { radius, middle: STREET - radius, right, left, back, grown: radius > SMALLEST }
}
export function drivewayOf(house: House) {
  const own = house.outside.driveway
  if (!own) return { drive: DRIVEWAY as readonly [number, number], from: FRONT }
  const [ox, oz] = originOf(house)
  const edge = sizeOf(house).radius - 2
  const [x0, x1] = [own[0], own[1]].map((x) => Math.min(Math.max(DOOR_X + (x - ox) * CM, -edge), edge)) as [number, number]
  const lack = Math.max(1.1 - (x1 - x0), 0) / 2
  return { drive: [x0 - lack, x1 + lack] as const, from: Math.min(FRONT + (own[2] - oz) * CM, 4) }
}
function carsOf(house: House): Record<"suv" | "sedan", readonly [number, number]> {
  if (!house.outside.driveway) return PLACES
  const { drive: [x0, x1], from } = drivewayOf(house)
  const z = from + 1.42
  if (x1 - x0 >= 2.15) return { suv: [x1 - 0.625, z], sedan: [Math.max(x1 - 1.82, x0 + 0.52), z] }
  return { suv: [(x0 + x1) / 2, z], sedan: [(x0 + x1) / 2, z + 2.7] }
}
type Spot = readonly [x: number, z: number]
function spotsOf(house: House) {
  const [ox, oz] = originOf(house)
  const at = ([x, z]: Point): Point => [DOOR_X + (x - ox) * CM, FRONT + (z - oz) * CM]
  const corners = house.levels.flatMap(({ walls }) => walls.flatMap(({ from, to, thick }) => [from, to].flatMap(([x, z]) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => at([x + (a! * thick) / 2, z + (b! * thick) / 2])))))
  return { corners, ring: house.kind === "apartment" ? undefined : house.outside.plot?.ring.map(at) }
}
export function plotProblem(house: House) {
  const { corners, ring } = spotsOf(house)
  return ring ? landProblem(ring, corners) : null
}
export function plotOf(house: House) {
  const [ox, oz] = originOf(house)
  const wx = (x: number) => DOOR_X + (x - ox) * CM
  const wz = (z: number) => FRONT + (z - oz) * CM
  const toPlan = (x: number, z: number): Point => [ox + (x - DOOR_X) / CM, oz + (z - FRONT) / CM]
  const cars = carsOf(house)
  const size = sizeOf(house)
  const { corners, ring } = spotsOf(house)
  const land = landOf(ring, corners, size)
  const usual = (key: Placed): Spot => key === "suv" || key === "sedan" ? cars[key] : key === "station" ? [PLACES.station[0] + size.right, PLACES.station[1]] : PLACES[key]
  function spotOf(key: Placed): Spot {
    const spot = usual(key)
    if (!land || key === "suv" || key === "sedan" || land.within(...spot, 0.5)) return spot
    const [xs, zs] = [0, 1].map((k) => corners.map((one) => one[k]!)) as [number[], number[]]
    const home = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] as const
    const { drive: [x0, x1] } = drivewayOf(house)
    const free = ([x, z]: Spot) => land.within(x, z, 0.5) && land.inDisc(x, z, 0.7) && Math.hypot(Math.max(home[0] - x, 0, x - home[1]), Math.max(home[2] - z, 0, z - home[3])) > 0.6
      && !(z > 0 && ((x > x0 - 0.5 && x < x1 + 0.5) || Math.abs(x - DOOR_X) < 1.2))
    let best: Spot | null = null
    const away = ([x, z]: Spot) => Math.hypot(x - spot[0], z - spot[1])
    for (let x = -size.radius; x <= size.radius; x += 0.4) for (let z = size.middle - size.radius; z <= STREET; z += 0.4) if ((!best || away([x, z]) < away(best)) && free([x, z])) best = [x, z]
    return best ?? spot
  }
  return { land, wx, wz, toPlan, size, middle: toPlan(0, size.middle), radius: size.radius / CM, placeOf: (key: Placed): Point => house.outside.places?.[key] ?? toPlan(...spotOf(key)) }
}

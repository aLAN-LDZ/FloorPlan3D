import type { DeviceId, House, Point, Rect, OpeningSpec } from "./format"
import { landOf, landProblem } from "./land"
import { cornersOf } from "./garages"
import { clearOf, covers, onShapes, toStreet } from "./paving"

export const CM = 0.005715
export const DOOR_X = -0.68
const FRONT = 0.74
const SMALLEST = 9.4
const STREET = 7.2
const MARGIN = 1.6
const RECESS = 400
const ASIDE = 75
export const DRIVEWAY = [-4.57, -1.63] as const
export const CAR_SIZE = [0.98, 2.44] as const

export const OUTDOOR: readonly DeviceId[] = ["suv", "sedan", "wallbox", "septic", "station", "heatPump", "powerBox", "water"]
export type Placed = "suv" | "sedan" | "septic" | "station"
export const PLACES: Record<Placed, readonly [x: number, z: number]> = { suv: [-2.255, 2.16], sedan: [-3.45, 2.16], septic: [4.75, 4.8], station: [5.2, -7.2] }

export function originOf(house: House): Point {
  const ground = house.levels.find(({ id }) => id === "ground")
  if (!ground?.walls.length) return [600, 1000]
  const edges = (k: 0 | 1) => ground.walls.flatMap(({ from, to, thick }) => [Math.min(from[k], to[k]) - thick / 2, Math.max(from[k], to[k]) + thick / 2])
  const [xs, face] = [edges(0), Math.max(...edges(1))]
  const [left, right] = [Math.min(...xs), Math.max(...xs)]
  const spot = (kind: string) => {
    const one = ground.openings.find((opening) => opening.kind === kind)
    const wall = one && ground.walls.find(({ id }) => id === one.wall)
    if (!one || !wall) return
    const half = Math.min(one.width, kind === "entry" ? one.leaf ?? 100 : one.width) / 2
    if (wall.from[1] !== wall.to[1]) return { x: wall.from[0] > (left + right) / 2 ? right + ASIDE : left - ASIDE, front: face }
    const from = wall.to[0] < wall.from[0] ? wall.from[0] - one.at - one.width : wall.from[0] + one.at
    const inward = ground.rooms.some(({ inside }) => inside.some(([x0, x1, z0]) => z0 > wall.from[1] && x0 < from + one.width && x1 > from))
    return { x: from + half, front: inward ? face : Math.max(wall.from[1] + wall.thick / 2, face - RECESS) }
  }
  const [entry, garage] = house.kind === "apartment" ? [] : [spot("entry"), spot("garage")]
  return [entry?.x ?? (left + right) / 2, (entry ?? garage)?.front ?? face]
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
export function garageOf(house: House): Rect | null {
  const ground = house.levels.find(({ id }) => id === "ground")
  const spanOf = (door: OpeningSpec): Rect | null => {
    const wall = ground!.walls.find(({ id }) => id === door.wall)
    if (!wall || wall.from[1] !== wall.to[1]) return null
    const way = Math.sign(wall.to[0] - wall.from[0]) || 1
    const [a, b] = [wall.from[0] + way * door.at, wall.from[0] + way * (door.at + door.width)]
    const z = wall.from[1] + wall.thick / 2
    return [Math.min(a, b), Math.max(a, b), z, z]
  }
  const [main, ...others] = (ground?.openings ?? []).filter(({ kind }) => kind === "garage").map(spanOf)
  if (!main) return null
  const entries = ground!.openings.filter(({ kind }) => kind === "entry").map(spanOf)
  let [from, to] = main
  for (let left = others.length; left--;) for (const one of others) {
    if (!one || Math.abs(one[2] - main[2]) > 60 || one[0] - to > 250 || from - one[1] > 250) continue
    const [low, high] = [Math.min(from, one[0]), Math.max(to, one[1])]
    if (!entries.some((entry) => entry && entry[1] > low && entry[0] < high)) [from, to] = [low, high]
  }
  return [from, to, main[2], main[3]]
}
export function frontOfGarage(house: House): Rect | null {
  const garage = garageOf(house)
  return garage && covers((house.outside.paving ?? []).map(({ ring }) => ring), [garage[0], garage[1], garage[2], garage[2] + 300]) > 0.25 ? [garage[0] - 35, garage[1] + 35, garage[2], garage[2] + 800] : null
}
export function drivewayOf(house: House) {
  const own = house.outside.driveway ?? frontOfGarage(house)
  if (!own) return { drive: DRIVEWAY as readonly [number, number], from: FRONT }
  const [ox, oz] = originOf(house)
  const edge = sizeOf(house).radius - 2
  const [x0, x1] = [own[0], own[1]].map((x) => Math.min(Math.max(DOOR_X + (x - ox) * CM, -edge), edge)) as [number, number]
  const lack = Math.max(1.1 - (x1 - x0), 0) / 2
  return { drive: [x0 - lack, x1 + lack] as const, from: Math.min(FRONT + (own[2] - oz) * CM, 4) }
}
function carsOf(house: House): Record<"suv" | "sedan", readonly [number, number]> {
  if (!house.outside.driveway && !frontOfGarage(house)) return PLACES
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
  const street = (x: number) => (land ? land.frontAt(x) : Math.abs(x) < size.radius ? { z: size.middle + Math.sqrt(size.radius ** 2 - x ** 2), angle: 0 } : null)
  const paving = house.kind === "apartment" ? [] : (house.outside.paving ?? []).filter(({ ring }) => ring.length > 2).map(({ ring }) => toStreet(ring.map(([x, z]) => [wx(x), wz(z)] as const), street))
  const surfaces = paving.map(({ shape }) => shape)
  const garages = house.kind === "apartment" ? [] : (house.outside.garages ?? []).map((one) => cornersOf(one).map(([x, z]) => [wx(x), wz(z)] as const))
  const { drive, from } = drivewayOf(house)
  const replaced = !house.outside.driveway && (!!frontOfGarage(house) || (!garageOf(house) && paving.some(({ span }) => span && span[1] - span[0] > 0.9)) || covers(surfaces, [drive[0], drive[1], from, from + 3.5]) > 0.2)
  const halfOf = (key: "suv" | "sedan"): Spot => {
    const turn = ((house.outside.turns?.[key] ?? 0) * Math.PI) / 180
    const [sin, cos] = [Math.abs(Math.sin(turn)), Math.abs(Math.cos(turn))]
    return [(CAR_SIZE[0] * cos + CAR_SIZE[1] * sin) / 2, (CAR_SIZE[0] * sin + CAR_SIZE[1] * cos) / 2]
  }
  function parkedOn(key: "suv" | "sedan", taken?: Spot): Spot {
    const [w, d] = halfOf(key)
    const [ox, oz] = cars[key]
    const rooms = house.levels.flatMap(({ id, rooms }) => (id === "ground" ? rooms.flatMap(({ inside }) => inside) : [])).map(([x0, x1, z0, z1]) => [wx(x0) - w - 0.2, wx(x1) + w + 0.2, wz(z0) - d - 0.2, wz(z1) + d + 0.2] as const)
    const fits = (x: number, z: number) => [[-w, -d], [w, -d], [-w, d], [w, d], [0, 0]].every(([a, b]) => onShapes(surfaces, x + a!, z + b!) && (land?.within(x + a!, z + b!) ?? true) && Math.hypot(x + a!, z + b! - size.middle) < size.radius - 0.3)
      && clearOf(garages, x, z, Math.min(w, d) + 0.2) && [[-w, -d], [w, -d], [-w, d], [w, d]].every(([a, b]) => clearOf(garages, x + a!, z + b!, 0.15)) && rooms.every(([x0, x1, z0, z1]) => x < x0 || x > x1 || z < z0 || z > z1) && (!taken || Math.abs(taken[0] - x) > w + halfOf("suv")[0] + 0.15 || Math.abs(taken[1] - z) > d + halfOf("suv")[1] + 0.15)
    let best: Spot | null = null
    for (let x = -size.radius; x <= size.radius; x += 0.2) for (let z = size.middle - size.radius; z <= STREET; z += 0.2) if ((!best || Math.hypot(x - ox, z - oz) < Math.hypot(best[0] - ox, best[1] - oz)) && fits(x, z)) best = [x, z]
    return best ?? cars[key]
  }
  const own = (key: Placed): Spot | undefined => { const at = house.outside.places?.[key]; return at && [wx(at[0]), wz(at[1])] }
  const parked = replaced ? (() => { const suv = own("suv") ?? parkedOn("suv"); return { suv, sedan: own("sedan") ?? parkedOn("sedan", suv) } })() : cars
  const usual = (key: Placed): Spot => key === "suv" || key === "sedan" ? parked[key] : key === "station" ? [PLACES.station[0] + size.right, PLACES.station[1]] : PLACES[key]
  function spotOf(key: Placed): Spot {
    const spot = usual(key)
    if (key === "suv" || key === "sedan" || ((!land || land.within(...spot, 0.5)) && clearOf(garages, ...spot, 0.5))) return spot
    const [xs, zs] = [0, 1].map((k) => corners.map((one) => one[k]!)) as [number[], number[]]
    const home = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] as const
    const { drive: [x0, x1] } = drivewayOf(house)
    const free = ([x, z]: Spot) => (land?.within(x, z, 0.5) ?? true) && clearOf(garages, x, z, 0.6) && Math.hypot(x, z - size.middle) < size.radius - 0.7 && Math.hypot(Math.max(home[0] - x, 0, x - home[1]), Math.max(home[2] - z, 0, z - home[3])) > 0.6
      && !(z > 0 && ((x > x0 - 0.5 && x < x1 + 0.5) || Math.abs(x - DOOR_X) < 1.2))
    let best: Spot | null = null
    const away = ([x, z]: Spot) => Math.hypot(x - spot[0], z - spot[1])
    for (let x = -size.radius; x <= size.radius; x += 0.4) for (let z = size.middle - size.radius; z <= STREET; z += 0.4) if ((!best || away([x, z]) < away(best)) && free([x, z])) best = [x, z]
    return best ?? spot
  }
  return { garages, surfaces, spans: paving.map(({ span }) => span), replaced, halfOf, land, wx, wz, toPlan, size, middle: toPlan(0, size.middle), radius: size.radius / CM, placeOf: (key: Placed): Point => house.outside.places?.[key] ?? toPlan(...spotOf(key)) }
}

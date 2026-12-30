import type { House } from "./format"
import { copiesOf } from "./parts"
import { CAR_SIZE, DOOR_X, drivewayOf, plotOf } from "./plot"

type Spot = readonly [x: number, z: number]
type Area = readonly [x0: number, x1: number, z0: number, z1: number]
const WICKET = [-1.1, -0.24] as const
const TREES = [[-7, -4.6], [1.7, -10.5], [-2.9, -10.6]] as const
const BUSHES = [[-5.8, 1.9, 0.28], [-6, 0.9, 0.24], [0.7, 5.8, 0.26], [-1.42, 3.6, 0.2], [4.7, -5.6, 0.34], [5.2, 3.8, 0.28]] as const
const LEAF = 0.43
const POST = 0.05
const PANEL = 0.48
const JOIN = 0.17

const near = (a: Area, b: Area, by: number) => a[0] < b[1] + by && b[0] < a[1] + by && a[2] < b[3] + by && b[2] < a[3] + by
const middle = (a: Area, b: Area): Spot => [(Math.max(a[0], b[0]) + Math.min(a[1], b[1])) / 2, (Math.max(a[2], b[2]) + Math.min(a[3], b[3])) / 2]
const away = ([x0, x1, z0, z1]: Area, x: number, z: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))
function dice(seed: number) {
  let at = seed >>> 0
  return () => {
    at = (at + 0x6d2b79f5) >>> 0
    let t = Math.imul(at ^ (at >>> 15), 1 | at)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Grounds = ReturnType<typeof groundsOf>
export function groundsOf(house: House) {
  const { wx, wz, placeOf, size, land } = plotOf(house)
  const { radius: ISLAND_RADIUS, middle: ISLAND_Z, right: wider } = size
  const edgeZ = (x: number) => ISLAND_Z + Math.sqrt(Math.max((ISLAND_RADIUS - 0.1) ** 2 - x ** 2, 0))
  const [TREE_COUNT, BUSH_COUNT] = [4, 8].map((count) => Math.round(count * (ISLAND_RADIUS / 9.4) ** 2)) as [number, number]
  const PLAY: Area[] = [[-0.3, 4.9 + wider, 2.4, 5.1], [4.2 + wider, 5.1 + wider, -0.6, 3.5]]
  const SPOTS = [[5.25 + wider, -0.05, 0.75], [7 + wider, 0.8, 0.7], [8 + wider, -3.1, 0.7]] as const
  const { outside } = house
  const areaOf = ([x0, x1, z0, z1]: readonly [number, number, number, number]): Area => [wx(x0), wx(x1), wz(z0), wz(z1)]
  const { drive, from } = drivewayOf(house)
  const path = (outside.path ?? []).map(areaOf).filter(([x0, x1]) => x1 > 1.4 - ISLAND_RADIUS && x0 < ISLAND_RADIUS - 1.4)
  const last = path.length ? path.reduce((best, one) => (one[3] > best[3] ? one : best)) : null
  const own = { drive: !!outside.driveway, path: !!last }
  const ground = house.levels.find(({ id }) => id === "ground")
  const paved = house.kind !== "apartment" && (own.drive || !house.devices || house.devices.some((id) => id === "suv" || id === "sedan") || !!ground?.openings.some(({ kind }) => kind === "garage")
    || !!house.entities?.driveway_gate || !!house.entities?.driveway_gate_control || !!house.buttons?.some(({ does }) => does === "gate"))

  const gate = [drive[0] - POST, drive[1] + POST] as const
  let wicket: readonly [number, number] = last ? [(last[0] + last[1]) / 2 - LEAF, (last[0] + last[1]) / 2 + LEAF] : WICKET
  if (paved && (own.drive || own.path) && wicket[0] < gate[1] + 0.2 && wicket[1] > gate[0] - 0.2) {
    const [left, right] = [gate[0] - PANEL - LEAF, gate[1] + PANEL + LEAF]
    const at = (wicket[0] + wicket[1]) / 2
    const x = Math.abs(at - left) < Math.abs(at - right) && left > 1.9 - ISLAND_RADIUS ? left : right
    wicket = [x - LEAF, x + LEAF]
  }
  const moved = wicket !== WICKET
  const exit = moved ? (wicket[0] + wicket[1]) / 2 : DOOR_X
  const toLeft = !paved || wicket[0] > gate[1]
  const post = toLeft ? Math.max(paved ? gate[1] : -Infinity, wicket[0] - PANEL) : Math.min(gate[0], wicket[1] + PANEL)
  const intercom = (post + (toLeft ? wicket[0] : wicket[1])) / 2
  const panel: readonly [number, number] = toLeft ? [post + 0.05, wicket[0] - 0.04] : [wicket[1] + 0.04, post - 0.05]

  const route: Spot[] = [[DOOR_X, 0.2]]
  if (last) {
    const first = path.reduce((best, one) => (away(one, DOOR_X, 1.5) < away(best, DOOR_X, 1.5) ? one : best))
    const came = new Map<Area, Area | null>([[first, null]])
    for (const one of came.keys()) for (const next of path) if (!came.has(next) && near(one, next, JOIN)) came.set(next, one)
    const chain: Area[] = []
    for (let one: Area | null | undefined = came.has(last) ? last : first; one; one = came.get(one)) chain.unshift(one)
    const [x0, x1, z0, z1] = chain[0]!
    route.push(x1 - x0 > z1 - z0 ? [Math.min(Math.max(DOOR_X, x0 + 0.2), x1 - 0.2), (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + 0.15])
    for (let i = 1; i < chain.length; i++) route.push(middle(chain[i - 1]!, chain[i]!))
  }
  const front = land?.frontAt(exit)
  const farRoute = [...route.filter(([, z], i) => !front || !i || z < front.z - 0.5)]
  if (moved) route.push([exit, edgeZ(exit) - 1])
  route.push([exit, edgeZ(exit) - 0.15])
  if (front) farRoute.push(...(moved && front.z > 2.5 ? [[exit, front.z - 1] as Spot] : []), [exit, front.z - 0.25])

  const lampAt = last ? [last[0] - 0.25, last[1] + 0.25] : [DOOR_X - 0.75, DOOR_X + 0.75]
  const lampZ = last ? [edgeZ(exit) - 3.6, edgeZ(exit) - 2.3].map((z) => Math.max(z, last[2] + 0.3)) : [3, 4.3]
  const lamps = lampZ.flatMap((z) => lampAt.map((x): Spot => [x, z])).filter(([x, z]) => !own.drive || x < drive[0] - 0.1 || x > drive[1] + 0.1 || z < from)

  const strips: Area[] = [...(paved ? [[drive[0], drive[1], from, 99] as Area] : []), ...(last ? [...path, [last[0], last[1], last[2], 99] as Area] : [[DOOR_X - 0.53, DOOR_X + 0.53, 2.5, 99] as Area])]
  function sites() {
    const home = (ground?.rooms ?? []).flatMap(({ inside }) => inside.map(([x0, x1, z0, z1]) => areaOf([x0 - 44, x1 + 44, z0 - 44, z1 + 44])))
    const hard = [...strips, ...[...outside.patio, ...(outside.step ? [outside.step] : []), ...(house.parts ?? []).flatMap(copiesOf)].map(areaOf), ...(["suv", "sedan"] as const).map((key): Area => { const [x, z] = placeOf(key); return [wx(x) - CAR_SIZE[0] / 2, wx(x) + CAR_SIZE[0] / 2, wz(z) - CAR_SIZE[1] / 2, wz(z) + CAR_SIZE[1] / 2] })]
    const round = [...SPOTS, ...(["septic", "station"] as const).map((key) => { const [x, z] = placeOf(key); return [wx(x), wz(z), 0.45] as const }), ...(house.items ?? []).filter(({ room }) => !room).map(({ at }) => [wx(at[0]), wz(at[1]), 0.8] as const), ...lamps.map(([x, z]) => [x, z, 0.1] as const)]
    return (x: number, z: number, r: number, fromHome: number) => home.every((one) => away(one, x, z) > fromHome)
      && [...hard, ...PLAY].every((one) => away(one, x, z) > r) && round.every(([px, pz, wide]) => Math.hypot(px - x, pz - z) > wide + r)
  }
  function plant() {
    const random = dice(outside.seed ?? 1)
    const free = sites()
    const fits = (x: number, z: number, r: number, fromHome: number, edge: number) => Math.hypot(x, z - ISLAND_Z) < ISLAND_RADIUS - edge && free(x, z, r, fromHome)
    const spot = (): Spot => { const [angle, far] = [random() * Math.PI * 2, Math.sqrt(random()) * ISLAND_RADIUS]; return [Math.cos(angle) * far, ISLAND_Z + Math.sin(angle) * far] }
    const old = outside.seed === undefined
    const trees: Spot[] = []
    const treeSpots: Spot[] = [...(old ? TREES : []), ...Array.from({ length: 1000 }, spot)]
    for (const [x, z] of treeSpots) {
      if (trees.length >= TREE_COUNT) break
      if ((z < ISLAND_Z - 1 || (Math.abs(x) > 6 && z < 1)) && fits(x, z, 0.6, 1.3, 0.8) && trees.every((one) => Math.hypot(one[0] - x, one[1] - z) > 2.8)) trees.push([x, z])
    }
    const bushes: (readonly [number, number, number])[] = []
    const bushSpots = [...(old ? BUSHES : []), ...Array.from({ length: 1400 }, () => [...spot(), 0.2 + random() * 0.15] as const)]
    for (const [x, z, r] of bushSpots) {
      if (bushes.length >= BUSH_COUNT) break
      if (fits(x, z, r + 0.15, r + 0.2, 0.75) && trees.every((one) => Math.hypot(one[0] - x, one[1] - z) > 1) && bushes.every((one) => Math.hypot(one[0] - x, one[1] - z) > 1.3)) bushes.push([x, z, r])
    }
    return { trees, bushes }
  }
  const { trees, bushes } = own.drive || own.path || size.grown || outside.seed !== undefined ? plant() : { trees: TREES as readonly Spot[], bushes: BUSHES as readonly (readonly [number, number, number])[] }
  function plantFar() {
    const far: { trees: Spot[]; bushes: (readonly [number, number, number])[] } = { trees: [], bushes: [] }
    if (!land) return far
    const random = dice((outside.seed ?? 1) + 7)
    const free = sites()
    const extra = Math.max(land.area - Math.PI * ISLAND_RADIUS ** 2 * 0.7, 0)
    const [treeCount, bushCount] = [Math.min(Math.round(extra / 45), 9), Math.min(Math.round(extra / 28), 14)]
    const { centre: [cx, cz], radius } = land
    for (let i = 0; i < 2500 && (far.trees.length < treeCount || far.bushes.length < bushCount); i++) {
      const [angle, away, r] = [random() * Math.PI * 2, Math.sqrt(random()) * radius, 0.22 + random() * 0.16]
      const [x, z] = [cx + Math.cos(angle) * away, cz + Math.sin(angle) * away]
      if (Math.hypot(x, z - ISLAND_Z) < ISLAND_RADIUS + 0.3) continue
      const clear = (from: number) => [...trees, ...far.trees].every((one) => Math.hypot(one[0] - x, one[1] - z) > from)
      if (far.trees.length < treeCount && i % 2) {
        if ((z < -1 || Math.abs(x) > 13) && land.within(x, z, 1.1) && free(x, z, 0.7, 1.4) && clear(3)) far.trees.push([x, z])
      } else if (far.bushes.length < bushCount && land.within(x, z, 0.6) && free(x, z, r + 0.2, r + 0.3) && clear(1.1) && [...bushes, ...far.bushes].every((one) => Math.hypot(one[0] - x, one[1] - z) > 1.3)) far.bushes.push([x, z, r])
    }
    return far
  }
  return { farRoute, far: plantFar(), own, paved, drive, from, gate, wicket, exit, intercom, panel, path, last, route, lamps, trees, bushes }
}

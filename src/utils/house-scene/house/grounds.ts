import type { House } from "./format"
import { copiesOf } from "./parts"
import { clearOf, onShapes } from "./paving"
import { DOOR_X, drivewayOf, plotOf } from "./plot"

type Spot = readonly [x: number, z: number]
type Area = readonly [x0: number, x1: number, z0: number, z1: number]
const WICKET = [-1.1, -0.24] as const
const TREES = [[-7, -4.6], [1.7, -10.5], [-2.9, -10.6]] as const
const BUSHES = [[-5.8, 1.9, 0.28], [-6, 0.9, 0.24], [0.7, 5.8, 0.26], [-1.42, 3.6, 0.2], [4.7, -5.6, 0.34], [5.2, 3.8, 0.28]] as const
const LEAF = 0.43
const POST = 0.05
const PANEL = 0.48
const REACH = 0.8
const JOIN = 0.17
const NARROWEST = 0.9
const WIDEST = 3.4
const SIDE = 1.35
const STEP = 0.005

export interface Slot { from: number; to: number }
export interface DiscSlot extends Slot { at: number }
export interface Gate extends Slot { id?: string; button?: string }
export interface PlacedGate extends Gate { disc: DiscSlot }
export interface Exit extends Slot { gate: number; disc: DiscSlot | null }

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
  const { wx, wz, placeOf, size, land, garages, surfaces, spans, replaced, halfOf } = plotOf(house)
  const { radius: ISLAND_RADIUS, middle: ISLAND_Z, right: wider } = size
  const edgeZ = (x: number) => ISLAND_Z + Math.sqrt(Math.max((ISLAND_RADIUS - 0.1) ** 2 - x ** 2, 0))
  const [TREE_COUNT, BUSH_COUNT] = [4, 8].map((count) => Math.round(count * (ISLAND_RADIUS / 9.4) ** 2)) as [number, number]
  const PLAY: Area[] = [[-0.3, 4.9 + wider, 2.4, 5.1], [4.2 + wider, 5.1 + wider, -0.6, 3.5]]
  const SPOTS = [[5.25 + wider, -0.05, 0.75], [7 + wider, 0.8, 0.7], [8 + wider, -3.1, 0.7]] as const
  const { outside } = house
  const areaOf = ([x0, x1, z0, z1]: readonly [number, number, number, number]): Area => [wx(x0), wx(x1), wz(z0), wz(z1)]
  const { drive: usual, from } = drivewayOf(house)
  const path = (outside.path ?? []).map(areaOf).filter(([x0, x1]) => x1 > 1.4 - ISLAND_RADIUS && x0 < ISLAND_RADIUS - 1.4)
  const last = path.length ? path.reduce((best, one) => (one[3] > best[3] ? one : best)) : null
  const lane = replaced ? laneOf() : null
  const drive = lane ?? usual
  const own = { drive: !!outside.driveway || replaced, path: !!last }
  const ground = house.levels.find(({ id }) => id === "ground")
  const auto = (one: "driveway" | "path") => !outside.drawn?.includes(one)
  const trail = !last && auto("path")
  const paved = house.kind !== "apartment" && !replaced && (own.drive || (auto("driveway") && (!house.devices || house.devices.some((id) => id === "suv" || id === "sedan") || !!ground?.openings.some(({ kind }) => kind === "garage")
    || !!house.entities?.driveway_gate || !!house.entities?.driveway_gate_control || !!house.buttons?.some(({ does }) => does === "gate"))))

  function laneOf(): readonly [number, number] | null {
    const cars = (["suv", "sedan"] as const).filter((key) => !house.devices || house.devices.includes(key)).map((key) => { const [[x, z], [w, d]] = [placeOf(key), halfOf(key)]; return [wx(x) - w, wx(x) + w, wz(z) + d] as const })
    const clear = (x: number) => {
      const end = Math.min(edgeZ(x), land?.frontAt(x)?.z ?? Infinity) - 0.4
      for (let z = from + 0.15; z < end; z += 0.15) if (!onShapes(surfaces, x, z) || onShapes(garages, x, z)) return false
      return cars.every(([x0, x1, z]) => x < x0 || x > x1 || z < from + 2.76)
    }
    const middle = (usual[0] + usual[1]) / 2
    if (!clear(middle)) return null
    let [x0, x1] = [middle, middle]
    while (x1 - x0 < WIDEST) {
      const [left, right] = [clear(x0 - 0.05), clear(x1 + 0.05)]
      if (!left && !right) break
      if (left) x0 -= 0.05
      if (right) x1 += 0.05
    }
    return x1 - x0 > 2.7 ? [x0, x1] : null
  }

  const crossing = (span: (typeof spans)[number]): Gate[] => {
    if (!span || span[1] - span[0] < NARROWEST) return []
    const [at, half] = [(span[0] + span[1]) / 2, Math.min(span[1] - span[0], WIDEST) / 2]
    return [{ from: at - half - POST, to: at + half + POST }]
  }
  const edge = ISLAND_RADIUS - 1
  const reachable = ({ from, to }: Gate) => (land ? !!land.frontAt((from + to) / 2) : from > -edge && to < edge)
  function entries(): Gate[] {
    const first = paved ? [{ from: drive[0] - POST, to: drive[1] + POST }] : []
    return spans.flatMap(crossing).reduce<Gate[]>((all, one) => (all.some(({ from, to }) => one.from < to + 0.2 && one.to > from - 0.2) ? all : [...all, one]), first)
  }
  const fenced = (one: Gate): Gate => { const [from, to] = land?.between(one.from, one.to) ?? [one.from, one.to]; return { ...one, from, to } }
  const real: Gate[] = (house.kind === "apartment" ? [] : outside.gates?.map(({ id, at, width, button }) => ({ id, button, from: wx(at - width / 2) - POST, to: wx(at + width / 2) + POST }))
    ?? entries()).filter(reachable).map(fenced)
  const gate = real[0] ? [real[0].from, real[0].to] as const : [drive[0] - POST, drive[1] + POST] as const
  const lined = (drive[0] + drive[1]) / 2
  const wished = house.kind === "apartment" ? undefined : outside.wicket
  const spot = wished === undefined || typeof wished === "number" ? null : [wx(wished[0]), wz(wished[1])] as const
  const nearest = spot && land ? land.sideAt(...spot) : null
  const ahead = nearest && land!.frontAt(nearest.at[0])
  const skew = nearest && !(ahead && Math.abs(ahead.z - nearest.at[1]) < 0.01 && Math.abs(ahead.angle) < 1) ? nearest : null
  const mine = wished === undefined ? null : typeof wished === "number" ? wx(wished) : skew ? land!.discAt(...skew.at)[0] : (nearest?.at ?? spot!)[0]
  const inDisc = (x: number) => x > 1.9 - ISLAND_RADIUS && x < ISLAND_RADIUS - 1
  const middleOf = ([from, to]: readonly [number, number]) => (from + to) / 2
  const meets = ([x0, x1]: readonly [number, number], all: readonly Slot[]) => all.some(({ from, to }) => x0 < to + 0.2 && x1 > from - 0.2)
  const asideFrom = (all: readonly Slot[], span: readonly [number, number], fits: (x: number) => boolean): readonly [number, number] => {
    if (!meets(span, all)) return span
    const at = middleOf(span)
    const free = all.flatMap(({ from, to }) => [to + PANEL + LEAF, from - PANEL - LEAF]).filter((x) => fits(x) && !meets([x - LEAF, x + LEAF], all)).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))
    const x = free[0] ?? gate[1] + PANEL + LEAF
    return [x - LEAF, x + LEAF]
  }
  const placed: readonly [number, number] = skew ? [mine! - LEAF, mine! + LEAF] : mine !== null ? land?.between(mine - LEAF, mine + LEAF) ?? [mine - LEAF, mine + LEAF] : last ? [(last[0] + last[1]) / 2 - LEAF, (last[0] + last[1]) / 2 + LEAF] : WICKET
  const wicket = skew ? placed : own.drive || own.path || surfaces.length || outside.gates || mine !== null ? asideFrom(real, placed, (x) => (mine !== null && land ? !!land.frontAt(x - LEAF) && !!land.frontAt(x + LEAF) : inDisc(x))) : placed
  const apart = mine !== null && !!land
  const main = real.filter(({ from, to }) => (paved || !!lane) && lined > from && lined < to).map(({ from, to }): Slot => ({ from: lined - (to - from) / 2, to: lined + (to - from) / 2 }))
  const held = Math.min(Math.max(middleOf(wicket), 2 - ISLAND_RADIUS), ISLAND_RADIUS - 1.4)
  const discWicket = apart ? asideFrom(main, [held - LEAF, held + LEAF], inDisc) : wicket
  const moved = wicket !== WICKET
  const [exit, farExit] = moved ? [middleOf(discWicket), middleOf(skew ? discWicket : wicket)] : [DOOR_X, DOOR_X]
  const beside = (all: readonly Slot[], leaf: readonly [number, number]) => [Math.max(-Infinity, ...all.map(({ to }) => to).filter((to) => to < leaf[0])), Math.min(Infinity, ...all.map(({ from }) => from).filter((from) => from >= leaf[0]))] as const
  const [among, leafAt] = skew ? [main, discWicket] as const : [real, wicket] as const
  const toLeft = beside(among, leafAt)[1] === Infinity || beside(among, leafAt)[0] > -Infinity
  const postOf = (all: readonly Slot[], leaf: readonly [number, number]) => {
    const [before, behind] = beside(all, leaf)
    return toLeft ? (before > leaf[0] - REACH ? before : leaf[0] - PANEL) : behind < leaf[1] + REACH ? behind : leaf[1] + PANEL
  }
  const panelOf = (post: number, leaf: readonly [number, number]): readonly [number, number] => (toLeft ? [post + 0.05, leaf[0] - 0.04] : [leaf[1] + 0.04, post - 0.05])
  const bellOf = (post: number, leaf: readonly [number, number]) => (post + leaf[toLeft ? 0 : 1]) / 2
  const panel = panelOf(postOf(among, leafAt), leafAt)
  const intercom = bellOf(postOf(among, leafAt), leafAt)

  const [slots, passage] = onDisc()
  const discPanel = panelOf(postOf(slots, discWicket), discWicket)
  const discIntercom = bellOf(postOf(slots, discWicket), discWicket)
  const aslant = skew && land ? aslantOn(land.sides[skew.index]!, skew) : null
  function aslantOn({ from, to, out }: { from: Spot; to: Spot; out: Spot }, { index, at }: { index: number; at: Spot }) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1])
    const along: Spot = [(from[0] - to[0]) / (long || 1), (from[1] - to[1]) / (long || 1)]
    const whole = Math.max(discWicket[1], discPanel[1]) - Math.min(discWicket[0], discPanel[0])
    const wide = Math.max(Math.min(whole, long - 0.1), 0.2)
    const share = wide / whole
    const begin = (at[0] - to[0]) * along[0] + (at[1] - to[1]) * along[1] - (toLeft ? wide - LEAF * share : LEAF * share)
    const start = Math.min(Math.max(begin, 0.05), Math.max(long - 0.05 - wide, 0.05))
    const on = (s: number): Spot => [to[0] + along[0] * s, to[1] + along[1] * s]
    const free = wide - 2 * LEAF * share
    return {
      side: index, out, along, wide, share, angle: Math.atan2(out[0], out[1]), at: on(start + wide / 2), hole: [1 - (start + wide) / long, 1 - start / long] as [number, number],
      leaf: on(start + (toLeft ? wide - LEAF * share : LEAF * share)), bell: on(start + (toLeft ? free / 2 : wide - free / 2)),
    }
  }
  const gates = real.map((one, i): PlacedGate => ({ ...one, disc: slots[i]! }))
  const exits: Exit[] = [...gates.map(({ from, to, disc }, gate) => ({ from, to, disc, gate })), ...entries().filter(reachable).filter((one) => !gates.some((gate) => one.from < gate.to && one.to > gate.from)).map((one) => ({ ...one, disc: passage(one), gate: -1 }))]

  function onDisc(): [DiscSlot[], (one: Gate) => DiscSlot | null] {
    const round = ISLAND_RADIUS - 0.24
    const straight = ({ from, to }: Slot): DiscSlot => ({ from, to, at: (from + to) / 2 })
    if (!land) return [real.map(straight), straight]
    const bent = (middle: number, half: number): DiscSlot => {
      const at = Math.min(Math.max(middle, half - SIDE), SIDE - half)
      return { from: Math.sin(at - half) * round, to: Math.sin(at + half) * round, at: Math.sin(at) * round }
    }
    const angleOf = (x: number) => Math.asin(Math.min(Math.max(x / round, -1), 1))
    const crossings = surfaces.map((shape) => {
      const found: [number, number][] = []
      for (let angle = -SIDE; angle <= SIDE; angle += STEP) {
        if (!onShapes([shape], Math.sin(angle) * round, ISLAND_Z + Math.cos(angle) * round)) continue
        const last = found.at(-1)
        if (last && angle - last[1] < STEP * 1.5) last[1] = angle
        else found.push([angle, angle])
      }
      return found
    })
    const wish = (one: Gate): DiscSlot => {
      const [at, wide] = [(one.from + one.to) / 2, one.to - one.from]
      if ((paved || lane) && lined > one.from && lined < one.to && Math.abs(lined) + wide / 2 < edge) return straight({ from: lined - wide / 2, to: lined + wide / 2 })
      const half = wide / 2 / round
      const z = (land.frontAt(at)?.z ?? 0) - 0.3
      const own = crossings.filter((_, i) => onShapes([surfaces[i]!], at, z)).flat()
      const spans = (own.length ? own : onShapes(surfaces, at, z) ? crossings.flat() : []).filter(([a, b]) => (b - a) * round > 0.5)
      if (!spans.length) return bent(angleOf(at), half)
      const [a, b] = spans.reduce((best, span) => (Math.abs(span[0] + span[1] - 2 * angleOf(at)) < Math.abs(best[0] + best[1] - 2 * angleOf(at)) ? span : best))
      return bent((a + b) / 2, Math.min(Math.max((b - a) / 2 + POST / round, half * 0.6), half * 1.8))
    }
    const near = apart ? panelOf(postOf(main, discWicket), discWicket) : panel
    const taken: Slot[] = [{ from: Math.min(discWicket[0], near[0]), to: Math.max(discWicket[1], near[1]) }]
    const isFree = (slot: Slot) => taken.every(({ from, to }) => slot.to < from + 1e-6 || slot.from > to - 1e-6)
    const slots: DiscSlot[] = []
    const order = real.map((one, i) => ({ one, i, slot: wish(one) })).sort((a, b) => Math.abs(a.slot.at - (a.one.from + a.one.to) / 2) - Math.abs(b.slot.at - (b.one.from + b.one.to) / 2))
    for (const { i, slot } of order) {
      const [whole, middle] = [(angleOf(slot.to) - angleOf(slot.from)) / 2, angleOf(slot.at)]
      let best = slot
      for (const share of isFree(slot) ? [] : [1, 0.75, 0.55, 0.4]) {
        const half = whole * share
        const spots = [middle, ...taken.flatMap(({ from, to }) => [PANEL / round, 0.002].flatMap((gap) => [angleOf(from) - gap - half, angleOf(to) + gap + half]))].map((at) => bent(at, half)).filter(isFree)
        if (!spots.length) continue
        best = spots.reduce((near, one) => (Math.abs(one.at - slot.at) < Math.abs(near.at - slot.at) - 1e-6 ? one : near))
        break
      }
      taken.push(best)
      slots[i] = best
    }
    return [slots, (one) => { const slot = wish(one); return isFree(slot) ? slot : null }]
  }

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
  const front = aslant ? null : land?.frontAt(farExit)
  const farRoute = [...route.filter(([x, z], i) => !i || (aslant ? land!.within(x, z, 0.5) : !front || z < front.z - 0.5))]
  if (aslant) farRoute.push(...[0.9, 0].map((back): Spot => [aslant.leaf[0] - aslant.out[0] * back, aslant.leaf[1] - aslant.out[1] * back]))
  if (moved) route.push([exit, edgeZ(exit) - 1])
  route.push([exit, edgeZ(exit) - 0.15])
  if (front) farRoute.push(...(moved && front.z > 2.5 ? [[farExit, front.z - 1] as Spot] : []), [farExit, front.z - 0.25])

  const lampAt = last ? [last[0] - 0.25, last[1] + 0.25] : [DOOR_X - 0.75, DOOR_X + 0.75]
  const lampZ = last ? [edgeZ(exit) - 3.6, edgeZ(exit) - 2.3].map((z) => Math.max(z, last[2] + 0.3)) : [3, 4.3]
  const lamps = lampZ.flatMap((z) => lampAt.map((x): Spot => [x, z])).filter(([x, z]) => !own.drive || x < drive[0] - 0.1 || x > drive[1] + 0.1 || z < from).filter(([x, z]) => !onShapes(surfaces, x, z) && clearOf(garages, x, z, 0.15))

  const strips: Area[] = [...(paved ? [[drive[0], drive[1], from, 99] as Area] : []), ...(last ? [...path, [last[0], last[1], last[2], 99] as Area] : trail ? [[DOOR_X - 0.53, DOOR_X + 0.53, 2.5, 99] as Area] : [])]
  function sites() {
    const home = (ground?.rooms ?? []).flatMap(({ inside }) => inside.map(([x0, x1, z0, z1]) => areaOf([x0 - 44, x1 + 44, z0 - 44, z1 + 44])))
    const hard = [...strips, ...[...outside.patio, ...(outside.step ? [outside.step] : []), ...(house.parts ?? []).flatMap(copiesOf)].map(areaOf), ...(["suv", "sedan"] as const).map((key): Area => { const [[x, z], [w, d]] = [placeOf(key), halfOf(key)]; return [wx(x) - w, wx(x) + w, wz(z) - d, wz(z) + d] })]
    const round = [...SPOTS, ...(["septic", "station"] as const).map((key) => { const [x, z] = placeOf(key); return [wx(x), wz(z), 0.45] as const }), ...(house.items ?? []).filter(({ room }) => !room).map(({ at }) => [wx(at[0]), wz(at[1]), 0.8] as const), ...lamps.map(([x, z]) => [x, z, 0.1] as const)]
    return (x: number, z: number, r: number, fromHome: number) => home.every((one) => away(one, x, z) > fromHome)
      && clearOf(surfaces, x, z, r) && clearOf(garages, x, z, r + 0.15) && [...hard, ...PLAY].every((one) => away(one, x, z) > r) && round.every(([px, pz, wide]) => Math.hypot(px - x, pz - z) > wide + r)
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
  const { trees, bushes } = own.drive || own.path || surfaces.length || garages.length || size.grown || outside.seed !== undefined ? plant() : { trees: TREES as readonly Spot[], bushes: BUSHES as readonly (readonly [number, number, number])[] }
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
  const far = plantFar()
  function outposts() {
    const free = sites()
    const front: Slot[] = [...gates.map(({ disc }) => disc), { from: Math.min(discWicket[0], discPanel[0]), to: Math.max(discWicket[1], discPanel[1]) }]
    const taken: Spot[] = []
    const all = (["septic", "station"] as const).map((key) => { const [x, z] = placeOf(key); return { key, at: [wx(x), wz(z)] as Spot } })
    const inside = ([x, z]: Spot) => Math.hypot(x, z - ISLAND_Z) < ISLAND_RADIUS - 0.45
    taken.push(...all.filter(({ at }) => inside(at)).map(({ at }) => at))
    const spotFor = (at: Spot): Spot => {
      if (inside(at)) return at
      const towards = Math.atan2(at[0], at[1] - ISLAND_Z)
      const fits = ([x, z]: Spot) => free(x, z, 0.45, 0.5) && [...trees, ...bushes].every(([a, b]) => Math.hypot(a - x, b - z) > 0.8) && taken.every(([a, b]) => Math.hypot(a - x, b - z) > 1.2)
        && (z < ISLAND_Z || front.every(({ from, to }) => x < from - 0.6 || x > to + 0.6))
      const on = (angle: number, away: number): Spot => [Math.sin(angle) * (ISLAND_RADIUS - away), ISLAND_Z + Math.cos(angle) * (ISLAND_RADIUS - away)]
      for (let turn = 0; turn <= Math.PI; turn += 0.05) for (const away of [0.85, 1.5]) for (const side of [1, -1]) { const spot = on(towards + side * turn, away); if (fits(spot)) return spot }
      return on(towards, 0.85)
    }
    return Object.fromEntries(all.map(({ key, at }) => { const disc = spotFor(at); taken.push(disc); return [key, { disc, land: at }] })) as Record<"septic" | "station", { disc: Spot; land: Spot }>
  }
  return { aslant, garages, surfaces, gates, exits, lane, farRoute, far, own, paved, trail, drive, from, gate, wicket, discWicket, exit, farExit, intercom, discIntercom, panel, discPanel, outposts: outposts(), path, last, route, lamps, trees, bushes }
}

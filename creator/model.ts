import type { House, KitchenSpec, LevelSpec, OpeningSpec, PlacedItem, Point, Rect, RoofArea, WallSpec } from "../src/utils/house-scene/house/format"
import type { Item } from "../src/utils/house-scene/house/item"
import { has, rectOf } from "../src/utils/house-scene/house/outline"

export { closed, has, rectOf } from "../src/utils/house-scene/house/outline"
export type LevelId = LevelSpec["id"]
export type Turn = 0 | 90 | 180 | 270
export const axisOf = (wall: Pick<WallSpec, "from" | "to">) => (wall.from[1] === wall.to[1] ? "x" : "z")
export const longOf = (wall: Pick<WallSpec, "from" | "to">) => Math.abs(wall.from[0] - wall.to[0]) + Math.abs(wall.from[1] - wall.to[1])
export const overlap = (a: Rect, b: Rect) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2]
export const areaOf = ([x0, x1, z0, z1]: Rect) => (x1 - x0) * (z1 - z0)
export const around = (rects: readonly Rect[]): Rect => [Math.min(...rects.map((r) => r[0])), Math.max(...rects.map((r) => r[1])), Math.min(...rects.map((r) => r[2])), Math.max(...rects.map((r) => r[3]))]
export const metres = (inside: readonly Rect[]) => Math.round(inside.reduce((sum, one) => sum + areaOf(one), 0) / 100) / 100
const wayOf = (wall: WallSpec) => (axisOf(wall) === "x" ? Math.sign(wall.to[0] - wall.from[0]) : Math.sign(wall.to[1] - wall.from[1])) || 1
export function openingRect({ at, width }: Pick<OpeningSpec, "at" | "width">, wall: WallSpec): Rect {
  const k = axisOf(wall) === "x" ? 0 : 1
  const start = wayOf(wall) > 0 ? wall.from[k] + at : wall.from[k] - at - width
  const [a, b] = [wall.from[1 - k]! - wall.thick / 2, wall.from[1 - k]! + wall.thick / 2]
  return k === 0 ? [start, start + width, a, b] : [a, b, start, start + width]
}
export const alongWall = (wall: WallSpec, [x, z]: Point) => (axisOf(wall) === "x" ? x - wall.from[0] : z - wall.from[1]) * wayOf(wall)
export function nearestWall(level: LevelSpec, [x, z]: Point, reach: number) {
  let best: { wall: WallSpec; away: number } | undefined
  for (const wall of level.walls) {
    const [x0, x1, z0, z1] = rectOf(wall)
    const away = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))
    if (away <= reach && away < (best?.away ?? Infinity)) best = { wall, away }
  }
  return best?.wall
}
export const mainEntryOf = (house: House) => house.levels.flatMap(({ openings }) => openings).find(({ kind }) => kind === "entry")
export const roomAt = (level: LevelSpec, x: number, z: number) => level.rooms.find(({ inside }) => inside.some((rect) => has(rect, x, z)))
export function besides(level: LevelSpec, one: OpeningSpec) {
  const wall = level.walls.find(({ id }) => id === one.wall)
  if (!wall) return [undefined, undefined] as const
  const [x0, x1, z0, z1] = openingRect(one, wall)
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  return axisOf(wall) === "x" ? [roomAt(level, cx, z0 - 8), roomAt(level, cx, z1 + 8)] as const : [roomAt(level, x0 - 8, cz), roomAt(level, x1 + 8, cz)] as const
}

export type End = "from" | "to"
export const GLAZED: readonly OpeningSpec["kind"][] = ["window", "sliding", "glass"]
const glazed = (one: OpeningSpec) => GLAZED.includes(one.kind) && !one.gable
const wallOf = (level: LevelSpec, one: OpeningSpec) => level.walls.find(({ id }) => id === one.wall)
export function cornerOf(level: LevelSpec, wall: WallSpec, end: End): { wall: WallSpec; end: End } | undefined {
  const [x, z] = wall[end]
  const touching = level.walls.filter((one) => one !== wall && has(rectOf(one), x, z))
  const [other] = touching
  if (touching.length !== 1 || !other || axisOf(other) === axisOf(wall)) return
  const mine = (["from", "to"] as const).find((one) => Math.hypot(other[one][0] - x, other[one][1] - z) < 2)
  return mine && { wall: other, end: mine }
}
const spanFrom = (one: OpeningSpec, wall: WallSpec, end: End): [number, number] => (end === "from" ? [one.at, one.at + one.width] : [longOf(wall) - one.at - one.width, longOf(wall) - one.at])
function setSpan(one: OpeningSpec, wall: WallSpec, end: End, near: number, far: number) {
  one.width = far - near
  one.at = end === "from" ? near : longOf(wall) - far
}
export function partnerOf(level: LevelSpec, one: OpeningSpec, end: End): OpeningSpec | undefined {
  const wall = wallOf(level, one)
  if (!wall || !glazed(one) || spanFrom(one, wall, end)[0] > 1) return
  const corner = cornerOf(level, wall, end)
  return corner && level.openings.find((other) => other.wall === corner.wall.id && glazed(other) && spanFrom(other, corner.wall, corner.end)[0] <= 1)
}
export function cornered(level: LevelSpec, one: OpeningSpec): OpeningSpec[] {
  const all = new Set([one])
  for (const next of all) for (const end of ["from", "to"] as const) { const other = partnerOf(level, next, end); if (other) all.add(other) }
  return [...all]
}
export function settleCorners(level: LevelSpec) {
  for (const one of [...level.openings]) for (const end of ["from", "to"] as const) {
    const wall = wallOf(level, one)
    if (!wall) continue
    const [near, far] = spanFrom(one, wall, end)
    const corner = near <= 1 && cornerOf(level, wall, end)
    if (!corner || partnerOf(level, one, end)) continue
    const inner = corner.wall.thick / 2
    if (far - inner < 20) level.openings = level.openings.filter((other) => other !== one)
    else setSpan(one, wall, end, inner, far)
  }
}
const HEIGHTS: Partial<Record<OpeningSpec["kind"], [low: number, high: number]>> = { window: [90, 235], sliding: [0, 235], glass: [0, 240] }
export function wrap(level: LevelSpec, one: OpeningSpec, end: End, long: number, newId: () => string): boolean {
  const wall = wallOf(level, one)
  const corner = wall && glazed(one) && cornerOf(level, wall, end)
  if (!wall || !corner) return false
  if (partnerOf(level, one, end)) return true
  const [near, far] = spanFrom(one, wall, end)
  if (level.openings.some((other) => other !== one && other.wall === wall.id && spanFrom(other, wall, end)[0] < near)) return false
  const [low, high] = [one.low ?? HEIGHTS[one.kind]![0], one.high ?? HEIGHTS[one.kind]![1]]
  const inner = wall.thick / 2
  const beside = level.openings.filter((other) => other.wall === corner.wall.id).sort((a, b) => spanFrom(a, corner.wall, corner.end)[0] - spanFrom(b, corner.wall, corner.end)[0])[0]
  const [start, stop] = beside ? spanFrom(beside, corner.wall, corner.end) : [Infinity, Infinity]
  if (beside && glazed(beside) && start < inner + 60) {
    setSpan(beside, corner.wall, corner.end, 0, stop)
    Object.assign(beside, { low, high })
  } else {
    const k = axisOf(corner.wall) === "x" ? 0 : 1
    const line = corner.wall.from[1 - k]!
    const limits = level.walls.filter((other) => other !== wall && other !== corner.wall && axisOf(other) !== axisOf(corner.wall) && rectOf(other)[k ? 0 : 2]! < line + corner.wall.thick / 2 && rectOf(other)[k ? 1 : 3]! > line - corner.wall.thick / 2)
      .map((other) => Math.abs(other.from[k]! - corner.wall[corner.end][k]!) - other.thick / 2)
    const wide = Math.min(Math.max(long, inner + 30), start, longOf(corner.wall), ...limits)
    if (wide < inner + 30) return false
    const next: OpeningSpec = { id: newId(), wall: corner.wall.id, kind: one.kind === "sliding" ? "glass" : one.kind, at: 0, width: wide, low, high }
    setSpan(next, corner.wall, corner.end, 0, wide)
    level.openings.push(next)
  }
  Object.assign(one, { low, high })
  setSpan(one, wall, end, 0, far)
  return true
}

export function regionAt(solid: readonly Rect[], [x, z]: Point): Rect[] {
  if (!solid.length || solid.some((rect) => has(rect, x, z))) return []
  const [bx0, bx1, bz0, bz1] = around(solid)
  const xs = lines([bx0 - 50, bx1 + 50, ...solid.flatMap((r) => [r[0], r[1]])])
  const zs = lines([bz0 - 50, bz1 + 50, ...solid.flatMap((r) => [r[2], r[3]])])
  const [w, h] = [xs.length - 1, zs.length - 1]
  const full = (i: number, k: number) => solid.some((rect) => has(rect, (xs[i]! + xs[i + 1]!) / 2, (zs[k]! + zs[k + 1]!) / 2))
  const start = [xs.findIndex((one, i) => x >= one && x < (xs[i + 1] ?? -Infinity)), zs.findIndex((one, i) => z >= one && z < (zs[i + 1] ?? -Infinity))] as [number, number]
  if (start[0] < 0 || start[1] < 0) return []
  const mine = new Set<number>()
  const queue = [start]
  while (queue.length) {
    const [i, k] = queue.pop()!
    if (i < 0 || k < 0 || i >= w || k >= h) return []
    if (mine.has(k * w + i) || full(i, k)) continue
    mine.add(k * w + i)
    queue.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1])
  }
  const out: Rect[] = []
  while (mine.size) {
    let best: { cells: number[]; rect: Rect } | undefined
    for (const cell of mine) {
      const [i, k] = [cell % w, Math.floor(cell / w)]
      let right = Infinity
      for (let b = k; b < h && mine.has(b * w + i); b++) {
        let a = i
        while (a < w && a < right && mine.has(b * w + a)) a++
        right = Math.min(right, a)
        const rect: Rect = [xs[i]!, xs[right]!, zs[k]!, zs[b + 1]!]
        if (!best || areaOf(rect) > areaOf(best.rect)) best = { rect, cells: Array.from({ length: (b - k + 1) * (right - i) }, (_, n) => (k + Math.floor(n / (right - i))) * w + i + (n % (right - i))) }
      }
    }
    for (const cell of best!.cells) mine.delete(cell)
    out.push(best!.rect)
  }
  return out
}

const lines = (at: number[]) => [...new Set(at)].sort((a, b) => a - b)
const coverOf = (rects: readonly Rect[], one: Rect) => {
  const cells = (from: number, to: number, at: number[]) => lines([from, to, ...at.filter((value) => value > from && value < to)])
  const near = rects.filter((rect) => overlap(rect, one))
  const [xs, zs] = [cells(one[0], one[1], near.flatMap((r) => [r[0], r[1]])), cells(one[2], one[3], near.flatMap((r) => [r[2], r[3]]))]
  let sum = 0
  for (let i = 1; i < xs.length; i++) for (let k = 1; k < zs.length; k++) if (near.some((r) => has(r, (xs[i]! + xs[i - 1]!) / 2, (zs[k]! + zs[k - 1]!) / 2))) sum += (xs[i]! - xs[i - 1]!) * (zs[k]! - zs[k - 1]!)
  return sum / areaOf(one)
}
export function filled(solid: readonly Rect[]): Rect[] {
  if (!solid.length) return []
  const [xs, zs] = [lines([Math.min(...solid.map((r) => r[0])) - 50, ...solid.flatMap((r) => [r[0], r[1]]), Math.max(...solid.map((r) => r[1])) + 50]), lines([Math.min(...solid.map((r) => r[2])) - 50, ...solid.flatMap((r) => [r[2], r[3]]), Math.max(...solid.map((r) => r[3])) + 50])]
  const [w, h] = [xs.length - 1, zs.length - 1]
  const mine = Array.from({ length: w * h }, () => true)
  const queue = [0]
  while (queue.length) {
    const n = queue.pop()!
    const [i, k] = [n % w, Math.floor(n / w)]
    if (!mine[n] || solid.some((rect) => has(rect, (xs[i]! + xs[i + 1]!) / 2, (zs[k]! + zs[k + 1]!) / 2))) continue
    mine[n] = false
    if (i) queue.push(n - 1)
    if (i < w - 1) queue.push(n + 1)
    queue.push(...[n - w, n + w].filter((next) => next >= 0 && next < w * h))
  }
  const out: Rect[] = []
  for (let k = 0; k < h; k++) for (let i = 0; i < w; i++) {
    if (!mine[k * w + i]) continue
    const first = i
    while (i + 1 < w && mine[k * w + i + 1]) i++
    out.push([xs[first]!, xs[i + 1]!, zs[k]!, zs[k + 1]!])
  }
  return out
}
const partOf = (apart: readonly Rect[], one: Rect) => apart.reduce((sum, r) => sum + Math.max(0, Math.min(r[1], one[1]) - Math.max(r[0], one[0])) * Math.max(0, Math.min(r[3], one[3]) - Math.max(r[2], one[2])), 0) / areaOf(one)
export const roofable = (house: House, id: LevelId): Rect[] => filled(house.levels.filter((one) => one.id === id).flatMap(({ walls, rooms }) => [...walls.map(rectOf), ...rooms.flatMap(({ inside }) => inside)]))
export function roofSpotAt(house: House, id: LevelId, [x, z]: Point): Rect | undefined {
  const all = roofable(house, id)
  const above = id === "ground" ? roofable(house, "upper") : []
  if (!all.some((rect) => has(rect, x, z)) || above.some((rect) => has(rect, x, z))) return
  const walls = house.levels.find((one) => one.id === id)!.walls.map(rectOf)
  const outer = walls.filter((_, i) => house.levels.find((one) => one.id === id)!.walls[i]!.outside)
  const merged = (at: number[]) => lines(at).reduce<number[][]>((groups, one) => { const last = groups.at(-1); if (last && one - last[0]! < 15) last.push(one); else groups.push([one]); return groups }, [])
  const sides = [...(outer.length ? outer : walls), ...above]
  const [xs, zs] = [merged(sides.flatMap((r) => [r[0], r[1]])), merged(sides.flatMap((r) => [r[2], r[3]]))]
  const low = (groups: number[][], at: number) => groups.filter((one) => one[0]! <= at).map((one) => one[0]!)
  const high = (groups: number[][], at: number) => groups.filter((one) => one.at(-1)! >= at).map((one) => one.at(-1)!)
  const taken = (house.roofs ?? []).filter((one) => one.level === id).map(({ over }) => over)
  let best: { rect: Rect; score: number } | undefined
  for (const x0 of low(xs, x)) for (const x1 of high(xs, x)) for (const z0 of low(zs, z)) for (const z1 of high(zs, z)) {
    const rect: Rect = [x0, x1, z0, z1]
    if (x1 - x0 < 60 || z1 - z0 < 60 || areaOf(rect) < (best?.score ?? 0)) continue
    if (partOf(all, rect) < 0.97 || partOf(above, rect) > 0.03) continue
    const edges: Rect[] = [[x0, x0 + 25, z0, z1], [x1 - 25, x1, z0, z1], [x0, x1, z0, z0 + 25], [x0, x1, z1 - 25, z1]]
    const long = [z1 - z0, z1 - z0, x1 - x0, x1 - x0]
    const held = edges.reduce((sum, edge, i) => sum + coverOf(sides, edge) * long[i]!, 0) / (2 * (long[0]! + long[2]!))
    const score = areaOf(rect) * held ** 2 * (taken.length ? 1 - coverOf(taken, rect) : 1)
    if (score > (best?.score ?? 0)) best = { rect, score }
  }
  return best?.rect.map(Math.round) as unknown as Rect | undefined
}
export function faceNear(house: House, k: 0 | 1, value: number, reach: number): number | undefined {
  const at = [...house.levels.flatMap(({ walls }) => walls.map(rectOf)), ...(house.roofs ?? []).map(({ over }) => over), ...(house.parts ?? []).map(({ over }) => over), ...(house.kitchen ?? []).map(({ over }) => over)].flatMap((rect) => [rect[2 * k]!, rect[2 * k + 1]!])
  return at.filter((one) => Math.abs(one - value) < reach).sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0]
}

const near = (a: number, b: number) => Math.abs(a - b) < 1.5
export function moveWall(level: LevelSpec, id: string, by: number, items: PlacedItem[] = [], roofs: RoofArea[] = [], kitchen: KitchenSpec[] = []) {
  const wall = level.walls.find((one) => one.id === id)
  if (!wall || !by) return
  const k = axisOf(wall) === "x" ? 1 : 0
  const [line, half] = [wall.from[k], wall.thick / 2]
  const rect = rectOf(wall)
  const [a, b] = k ? [rect[0], rect[1]] : [rect[2], rect[3]]
  for (const one of level.walls) {
    if (one === wall || axisOf(one) === axisOf(wall)) continue
    if (one.from[1 - k]! < a - 1 || one.from[1 - k]! > b + 1) continue
    for (const end of ["from", "to"] as const) if (Math.abs(one[end][k] - line) <= half + 1) moveEnd(level, one, end, one[end][k] + by)
  }
  for (const room of level.rooms) {
    room.inside = room.inside.map((old) => {
      const next = [...old] as [number, number, number, number]
      const [low, high] = k ? [2, 3] : [0, 1]
      const [c, d] = k ? [old[0], old[1]] : [old[2], old[3]]
      if (d <= a || c >= b) return old
      if (near(old[low]!, line + half)) next[low] = old[low]! + by
      if (near(old[high]!, line - half)) next[high] = old[high]! + by
      return next[1] > next[0] && next[3] > next[2] ? next : old
    })
  }
  for (const one of roofs) {
    if (one.level !== level.id) continue
    const [c, d] = k ? [one.over[0], one.over[1]] : [one.over[2], one.over[3]]
    if (d <= a || c >= b) continue
    const next = [...one.over] as [number, number, number, number]
    for (const at of k ? [2, 3] : [0, 1]) if (Math.abs(next[at]! - (at % 2 ? line + half : line - half)) < 15) next[at] = next[at]! + by
    if (next[1] - next[0] > 60 && next[3] - next[2] > 60) one.over = next
  }
  for (const one of kitchen) {
    const [low, high, c, d] = k ? [one.over[2], one.over[3], one.over[0], one.over[1]] : [one.over[0], one.over[1], one.over[2], one.over[3]]
    if (one.level !== level.id || d <= a || c >= b || !(near(low, line + half) || near(high, line - half))) continue
    one.over = one.over.map((side, i) => side + ((i < 2) === (k === 0) ? by : 0)) as unknown as Rect
  }
  const shift = ([x, z]: Point): Point => (k ? [x, z + by] : [x + by, z])
  const mine = new Set(level.rooms.map((room) => room.id))
  for (const one of items) if (mine.has(one.room) && (near(one.at[k], line + half) || near(one.at[k], line - half)) && one.at[1 - k]! > a && one.at[1 - k]! < b) one.at = shift(one.at)
  wall.from = shift(wall.from)
  wall.to = shift(wall.to)
}
export function moveEnd(level: LevelSpec, wall: WallSpec, end: "from" | "to", value: number) {
  const k = axisOf(wall) === "x" ? 0 : 1
  const other = wall[end === "from" ? "to" : "from"][k]
  if (Math.abs(value - other) < 20 || Math.sign(value - other) !== Math.sign(wall[end][k] - other)) return
  const longer = (end === "from" ? wall.from[k] - value : value - wall.to[k]) * wayOf(wall)
  const turning = level.openings.filter((one) => one.wall === wall.id && partnerOf(level, one, end))
  if (turning.some((one) => one.width + longer < 30)) return
  for (const one of level.openings) {
    if (turning.includes(one)) one.width += longer
    else if (end === "from" && one.wall === wall.id) one.at += longer
  }
  wall[end] = k ? [wall[end][0], value] : [value, wall[end][1]]
}
export function setThick(level: LevelSpec, wall: WallSpec, thick: number) {
  const k = axisOf(wall) === "x" ? 1 : 0
  const [line, half, rect] = [wall.from[k], wall.thick / 2, rectOf(wall)]
  for (const room of level.rooms) {
    room.inside = room.inside.map((old) => {
      const next = [...old] as [number, number, number, number]
      const [low, high] = k ? [2, 3] : [0, 1]
      const [c, d, a, b] = k ? [old[0], old[1], rect[0], rect[1]] : [old[2], old[3], rect[2], rect[3]]
      if (d <= a || c >= b) return old
      if (near(old[low]!, line + half)) next[low] = line + thick / 2
      if (near(old[high]!, line - half)) next[high] = line - thick / 2
      return next
    })
  }
  wall.thick = thick
}
type Span = [number, number]
export function splitAt(inside: readonly Rect[], axis: "x" | "z", at: number, along: number): { low: Rect[]; high: Rect[]; lines: Span[] } | null {
  const [k, m] = axis === "x" ? [0, 2] as const : [2, 0] as const
  const spans = inside.flatMap((a): Span[] => {
    if (a[k] < at && a[k + 1]! > at) return [[a[m], a[m + 1]!]]
    return a[k + 1] === at ? inside.filter((b) => b[k] === at).map((b): Span => [Math.max(a[m], b[m]), Math.min(a[m + 1]!, b[m + 1]!)]).filter(([from, to]) => to > from) : []
  }).sort((a, b) => a[0] - b[0])
  const all: Span[] = []
  for (const [from, to] of spans) {
    const last = all.at(-1)
    if (last && from <= last[1]) last[1] = Math.max(last[1], to)
    else all.push([from, to])
  }
  const first = all.find(([from, to]) => along >= from && along <= to)
  if (!first) return null
  const far = ([from, to]: Span) => Math.max(from - along, along - to, 0)
  const lines: Span[] = []
  for (const next of all.sort((a, b) => far(a) - far(b))) {
    lines.push(next)
    const on = (from: number, to: number) => lines.some(([a, b]) => a < to && b > from)
    const pieces = inside.flatMap((one): Rect[] => {
      if (one[k] >= at || one[k + 1]! <= at || !on(one[m], one[m + 1]!)) return [one]
      return axis === "x" ? [[one[0], at, one[2], one[3]], [at, one[1], one[2], one[3]]] : [[one[0], one[1], one[2], at], [one[0], one[1], at, one[3]]]
    })
    const joined = (a: Rect, b: Rect) => ([0, 2] as const).some((side) => {
      const across = side ? 0 : 2
      const [from, to] = [Math.max(a[across], b[across]), Math.min(a[across + 1]!, b[across + 1]!)]
      const edge = a[side + 1] === b[side] ? b[side] : b[side + 1] === a[side] ? a[side] : null
      return edge !== null && to > from && !(side === k && edge === at && on(from, to))
    })
    const reach = (start: Rect[]) => {
      const seen = new Set(start)
      for (const one of seen) for (const other of pieces) if (!seen.has(other) && joined(one, other)) seen.add(other)
      return seen
    }
    const touching = (end: number) => pieces.filter((one) => one[end] === at && one[m] < first[1] && one[m + 1]! > first[0])
    const low = reach(touching(k + 1).slice(0, 1))
    const high = reach(touching(k).slice(0, 1))
    if (![...high].some((one) => low.has(one))) return { low: [...low], high: [...high], lines }
  }
  return null
}
export function minus([x0, x1, z0, z1]: Rect, [a, b, c, d]: Rect): Rect[] {
  if (!overlap([x0, x1, z0, z1], [a, b, c, d])) return [[x0, x1, z0, z1]]
  const [l, r, t, s] = [Math.max(a, x0), Math.min(b, x1), Math.max(c, z0), Math.min(d, z1)]
  return ([[x0, l, z0, z1], [r, x1, z0, z1], [l, r, z0, t], [l, r, s, z1]] as Rect[]).filter((rect) => rect[1] - rect[0] > 1 && rect[3] - rect[2] > 1)
}

export function placeAt(level: LevelSpec, item: Item, [x, z]: Point, turn: Turn, snap: (value: number) => number, onPlot: (x: number, z: number) => boolean = () => false): Omit<PlacedItem, "id" | "item"> | null {
  const room = roomAt(level, x, z)
  if (!room) return level.id === "ground" && onPlot(x, z) && !level.walls.some((wall) => has(rectOf(wall), x, z)) ? { room: "", at: [snap(x), snap(z)], turn } : null
  const free = { room: room.id, at: [snap(x), snap(z)] as Point, turn }
  if (item.mount !== "wall") return free
  const [w, d] = item.size
  let best: { away: number; at: Point; turn: Turn } | undefined
  for (const [x0, x1, z0, z1] of room.inside) {
    if (!has([x0, x1, z0, z1], x, z)) continue
    const fit = (value: number, a: number, b: number) => (b - a <= w ? (a + b) / 2 : Math.min(b - w / 2, Math.max(a + w / 2, snap(value))))
    for (const [away, at, way] of [[z - z0, [fit(x, x0, x1), z0], 0], [x - x0, [x0, fit(z, z0, z1)], 90], [z1 - z, [fit(x, x0, x1), z1], 180], [x1 - x, [x1, fit(z, z0, z1)], 270]] as const) {
      const [px, pz] = [at[0] + { 0: 0, 90: -4, 180: 0, 270: 4 }[way], at[1] + { 0: -4, 90: 0, 180: 4, 270: 0 }[way]]
      if (!level.walls.some((wall) => has(rectOf(wall), px, pz))) continue
      if (away < (best?.away ?? Infinity)) best = { away, at, turn: way }
    }
  }
  return best && best.away < d + 70 ? { room: room.id, at: best.at, turn: best.turn } : free
}

export const slug = (text: string) => text.toLowerCase().replaceAll("ł", "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "pokoj"
export function freeId(house: House, wanted: string) {
  const used = new Set(house.levels.flatMap(({ walls, openings, rooms }) => [...walls, ...openings, ...rooms].map(({ id }) => id)))
  if (!used.has(wanted)) return wanted
  let i = 2
  while (used.has(`${wanted}_${i}`)) i++
  return `${wanted}_${i}`
}

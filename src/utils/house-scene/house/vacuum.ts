import type { MapFit, Point, Rect, VacuumSpec } from "./format"

type Level = "ground" | "upper"
type Attributes = Record<string, any>
export interface Laid { x: number; z: number; width: number; height: number; turn: number }

const MM = 0.1
const round = (value: number, by: number) => Math.round(value * by) / by
export const through = ([a, b, c, d, x, z]: MapFit, [px, py]: Point): Point => [a * px + b * py + x, c * px + d * py + z]
export function after(outer: MapFit, inner: MapFit): MapFit {
  const [a, b, c, d] = outer
  const [e, f, g, h] = inner
  const [x, z] = through(outer, [inner[4], inner[5]])
  return [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h, x, z]
}
export function back([a, b, c, d, x, z]: MapFit): MapFit {
  const size = a * d - b * c
  const [e, f, g, h] = [d / size, -b / size, -c / size, a / size]
  return [e, f, g, h, -(e * x + f * z), -(g * x + h * z)]
}
export const tidy = ([a, b, c, d, x, z]: MapFit): MapFit => [round(a, 1e6), round(b, 1e6), round(c, 1e6), round(d, 1e6), round(x, 10), round(z, 10)]

const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null)
export function spotOf(value: any): { at: Point; angle: number } | null {
  const [x, y] = [number(value?.x), number(value?.y)]
  return x === null || y === null ? null : { at: [x, y], angle: number(value.a) ?? 0 }
}
export const hasMap = (attributes: Attributes | undefined) => Array.isArray(attributes?.calibration_points) && attributes.calibration_points.length >= 3

export function sightOf(points: unknown, width: number, height: number): MapFit | null {
  if (!Array.isArray(points) || points.length < 3) return null
  const all = points.map((one) => ({ from: spotOf(one?.vacuum)?.at, to: spotOf(one?.map)?.at }))
  const [p, q, r] = all
  if (!p?.from || !q?.from || !r?.from || !p.to || !q.to || !r.to) return null
  const frame = (a: Point, b: Point, c: Point): MapFit => [b[0] - a[0], c[0] - a[0], b[1] - a[1], c[1] - a[1], a[0], a[1]]
  const [from, to] = [frame(p.from, q.from, r.from), frame(p.to, q.to, r.to)]
  if (Math.abs(from[0] * from[3] - from[1] * from[2]) < 1e-9 || Math.abs(to[0] * to[3] - to[1] * to[2]) < 1e-9) return null
  return after([1 / width, 0, 0, 1 / height, 0, 0], after(to, back(from)))
}
export function fitOf(sight: MapFit, { x, z, width, height, turn }: Laid): MapFit {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  return after(after([cos, -sin, sin, cos, x, z], [width, 0, 0, height, -width / 2, -height / 2]), sight)
}
export function layOf(sight: MapFit, aspect: number, fit: MapFit): Laid {
  const [a, , c] = after(fit, back(sight))
  const [x, z] = through(after(fit, back(sight)), [0.5, 0.5])
  const width = Math.hypot(a, c)
  return { x, z, width, height: width / aspect, turn: round((Math.atan2(c, a) * 180) / Math.PI, 10) }
}

export const roomsOf = (attributes: Attributes | undefined): Rect[] => Object.values(attributes?.rooms ?? {}).flatMap((one: any): Rect[] => {
  const [x0, x1, y0, y1] = [one?.x0, one?.x1, one?.y0, one?.y1].map(number)
  return x0 == null || x1 == null || y0 == null || y1 == null || x0 === x1 || y0 === y1 ? [] : [[Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)]]
})
const areaOf = ([x0, x1, z0, z1]: Rect) => (x1 - x0) * (z1 - z0)
const middleOf = ([x0, x1, z0, z1]: Rect): Point => [(x0 + x1) / 2, (z0 + z1) / 2]
function likeness(a: Rect, b: Rect) {
  const shared = Math.max(Math.min(a[1], b[1]) - Math.max(a[0], b[0]), 0) * Math.max(Math.min(a[3], b[3]) - Math.max(a[2], b[2]), 0)
  return shared / (areaOf(a) + areaOf(b) - shared)
}
const boxIn = (fit: MapFit, [x0, x1, y0, y1]: Rect): Rect => {
  const all = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map((one) => through(fit, one as unknown as Point))
  const [xs, zs] = [all.map(([x]) => x), all.map(([, z]) => z)]
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
}
export function scoreOf(fit: MapFit, rooms: readonly Rect[], home: readonly Rect[]) {
  if (!rooms.length || !home.length) return 0
  const boxes = rooms.map((one) => boxIn(fit, one))
  const whole = boxes.reduce((sum, one) => sum + areaOf(one), 0)
  return boxes.reduce((sum, box) => sum + areaOf(box) * Math.max(...home.map((one) => likeness(box, one))), 0) / whole
}
const QUARTERS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
export function guessFit(rooms: readonly Rect[], home: readonly Rect[]): MapFit | null {
  if (!rooms.length || !home.length) return null
  let best: { score: number; fit: MapFit } | null = null
  for (const [cos, sin] of QUARTERS) {
    const turned: MapFit = [cos * MM, sin * MM, sin * MM, -cos * MM, 0, 0]
    const boxes = rooms.map((one) => boxIn(turned, one))
    const score = (x: number, z: number): number => boxes.reduce((sum, [x0, x1, z0, z1]) => {
      const box: Rect = [x0 + x, x1 + x, z0 + z, z1 + z]
      return sum + areaOf(box) * Math.max(...home.map((one) => likeness(box, one)))
    }, 0)
    for (const box of boxes) for (const one of home) {
      const [[ax, az], [bx, bz]] = [middleOf(box), middleOf(one)]
      const now = score(bx - ax, bz - az)
      if (now > (best?.score ?? 0)) best = { score: now, fit: [turned[0], turned[1], turned[2], turned[3], bx - ax, bz - az] }
    }
    if (!best || best.fit[0] !== turned[0] || best.fit[1] !== turned[1]) continue
    for (const step of [30, 10, 3, 1]) for (let moved = true; moved;) {
      moved = false
      for (const [dx, dz] of QUARTERS) {
        const x: number = best!.fit[4] + dx * step
        const z: number = best!.fit[5] + dz * step
        const now = score(x, z)
        if (now <= best!.score + 1e-9) continue
        best = { score: now, fit: [turned[0], turned[1], turned[2], turned[3], x, z] }
        moved = true
      }
    }
  }
  return best?.fit ?? null
}

export const mapIdOf = (attributes: Attributes | undefined) => {
  const id = attributes?.saved_map_id ?? attributes?.map_id
  return id === undefined || id === null ? undefined : String(id)
}
export function levelIn(spec: VacuumSpec, attributes: Attributes | undefined): Level | null {
  const known = Object.entries(spec.maps ?? {}) as [Level, NonNullable<NonNullable<VacuumSpec["maps"]>[Level]>][]
  const id = mapIdOf(attributes)
  const same = id === undefined ? undefined : known.find(([, one]) => one.map === id)
  if (same) return same[0]
  return known.length === 1 && (id === undefined || known[0]![1].map === undefined) ? known[0]![0] : null
}
export function turnIn(fit: MapFit, angle: number) {
  const a = (angle * Math.PI) / 180
  const [dx, dz] = [fit[0] * Math.cos(a) + fit[1] * Math.sin(a), fit[2] * Math.cos(a) + fit[3] * Math.sin(a)]
  return (round((Math.atan2(dx, dz) * 180) / Math.PI, 10) + 360) % 360
}
export function placeIn(fit: MapFit, value: unknown) {
  const spot = spotOf(value)
  if (!spot) return null
  const [x, z] = through(fit, spot.at)
  return { at: [round(x, 10), round(z, 10)] as Point, turn: turnIn(fit, spot.angle) }
}
export const chargerOf = (attributes: Attributes | undefined) => attributes?.charger_position ?? attributes?.charger

const MODES = { sweeping: "vacuum", mopping: "mop", sweeping_and_mopping: "both" } as const
const wordOf = (value: unknown) => String(value ?? "").trim().toLowerCase().replaceAll(" ", "_")
export function modeOf(attributes: Attributes | undefined): "vacuum" | "mop" | "both" | undefined {
  const [now, set] = [wordOf(attributes?.vacuum_state), wordOf(attributes?.cleaning_mode)]
  return MODES[now as keyof typeof MODES] ?? MODES[set as keyof typeof MODES]
}
export function careOf(attributes: Attributes | undefined): "washing" | "drying" | undefined {
  const now = wordOf(attributes?.vacuum_state)
  return attributes?.washing === true || now === "washing" ? "washing" : attributes?.drying === true || now === "drying" ? "drying" : undefined
}

export type Swept = "vacuum" | "mop" | "both"
export interface Track { kind: Swept; points: Point[] }
const KINDS: Record<number, Swept> = { 1: "vacuum", 2: "both", 3: "mop" }
export function tracksOf(fit: MapFit, path: unknown): Track[] {
  if (!Array.isArray(path)) return []
  return path.flatMap((one): Track[] => {
    if (!Array.isArray(one) || one.length < 5) return []
    const points: Point[] = []
    for (let i = 1; i + 1 < one.length; i += 2) {
      const [x, y] = [number(one[i]), number(one[i + 1])]
      if (x === null || y === null) continue
      const [px, pz] = through(fit, [x, y])
      points.push([round(px, 1), round(pz, 1)])
    }
    return points.length > 1 ? [{ kind: KINDS[one[0]] ?? "vacuum", points }] : []
  })
}
export function shareIn(tracks: readonly Track[], rooms: readonly Rect[]) {
  const points = tracks.flatMap((one) => one.points)
  return points.length ? points.filter(([x, z]) => rooms.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)).length / points.length : 0
}

export interface Segment { id: number; name: string; box?: Rect }
export interface SweepRoom { key: string; ids: number[]; name: string; room?: string; rooms: string[] }
export function segmentsOf(attributes: Attributes | undefined, fit?: MapFit | null): Segment[] {
  return Object.entries<any>(attributes?.rooms ?? {}).flatMap(([key, one]): Segment[] => {
    const id = Number(one?.room_id ?? key)
    if (!Number.isInteger(id) || id <= 0 || wordOf(one?.visibility) === "hidden") return []
    const [box] = fit ? roomsOf({ rooms: { one } }) : []
    return [{ id, name: String(one?.custom_name ?? one?.name ?? id), ...(box && fit ? { box: boxIn(fit, box) } : {}) }]
  })
}
const SAME_ROOM = 0.15
const INSIDE = 0.6
const COVERED = 0.7
const shareOf = (a: Rect, b: Rect) => (Math.max(Math.min(a[1], b[1]) - Math.max(a[0], b[0]), 0) * Math.max(Math.min(a[3], b[3]) - Math.max(a[2], b[2]), 0)) / areaOf(a)
export function sweepRooms(segments: readonly Segment[], rooms: readonly { id: string; name: string; box: Rect; space?: number }[]): SweepRoom[] {
  const pairs = segments.flatMap((segment) => rooms.flatMap((room) => (segment.box ? [{ segment, room, score: likeness(segment.box, room.box) }] : []))).filter(({ score }) => score >= SAME_ROOM).sort((a, b) => b.score - a.score)
  const owners = new Map<number, string>()
  const taken = new Set<string>()
  for (const { segment, room } of pairs) {
    if (owners.has(segment.id) || taken.has(room.id)) continue
    owners.set(segment.id, room.id)
    taken.add(room.id)
  }
  const parts = new Map<string, number[]>()
  for (const { id, box } of segments) {
    const whole = owners.has(id) || !box ? undefined : rooms.find((room) => taken.has(room.id) && shareOf(box, room.box) >= INSIDE)
    if (whole) parts.set(whole.id, [...parts.get(whole.id) ?? [], id])
  }
  const joined = new Set([...parts.values()].flat())
  return segments.filter(({ id }) => !joined.has(id)).map(({ id, name, box }) => {
    const own = rooms.find((room) => room.id === owners.get(id))
    if (!own) return { key: String(id), ids: [id], name, rooms: [] }
    const more = rooms.filter((room) => !taken.has(room.id) && room.space !== undefined && room.space === own.space && shareOf(room.box, box!) >= COVERED)
    return { key: String(id), ids: [id, ...parts.get(own.id) ?? []], name: [own, ...more].map((one) => one.name).join(", "), room: own.id, rooms: [own, ...more].map((one) => one.id) }
  })
}
export function sequenceFor(ids: readonly number[], saved: unknown): number[] | null {
  if (!Array.isArray(saved) || !saved.length || ids.length < 2) return null
  const now = saved.map(Number)
  return now.filter((id) => ids.includes(id)).join() === ids.join() ? null : [...ids, ...now.filter((id) => !ids.includes(id))]
}

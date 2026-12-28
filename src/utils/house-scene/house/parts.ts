import type { DetailSpec, House, PartSpec, Point, Rect } from "./format"
import { has, minus } from "./outline"
import { cornersOf, inRing, rectsOfRing } from "./ring"

export const PLATE = 4
const RAIL = { inset: 5, high: 100, bar: 12 }
export const lengthwise = ({ over: [x0, x1, z0, z1], along }: Pick<PartSpec, "over" | "along">): "x" | "z" => along ?? (x1 - x0 >= z1 - z0 ? "x" : "z")
export const narrowOf = ({ over: [x0, x1, z0, z1] }: Pick<PartSpec, "over">) => Math.min(x1 - x0, z1 - z0)
export const lookOf = ({ look, kind }: Pick<PartSpec, "look" | "kind">) => look ?? (kind === "beam" || kind === "post" ? "graphite" : "plaster")
export const ringOf = ({ shape, over }: Pick<PartSpec, "shape" | "over">): Point[] => shape ?? cornersOf(over)
export function copiesOf(part: PartSpec): Rect[] {
  if (part.kind === "deck") return rectsOfRing(ringOf(part))
  const { over: [x0, x1, z0, z1], kind, count = 1, step = 60 } = part
  const inX = (lengthwise(part) === "x") === (kind === "post")
  return Array.from({ length: count }, (_, i): Rect => (inX ? [x0 + i * step, x1 + i * step, z0, z1] : [x0, x1, z0 + i * step, z1 + i * step]))
}
export function spanOf(house: Pick<House, "heights" | "levels" | "parts">, part: PartSpec): { low: number; high: number } {
  const { terrain, ceiling } = house.heights
  const upper = house.heights.upper ?? ceiling + 34
  const top = part.level === "upper" ? house.heights.upperCeiling ?? upper + 265 : ceiling
  const between = part.level === "ground" && house.levels.some(({ id }) => id === "upper") ? upper : top
  if (part.kind === "deck" && part.level === "ground") return { low: terrain, high: -2 }
  if (part.kind === "deck") return { low: part.low ?? ceiling, high: part.high ?? upper - 2 }
  if (part.kind === "girder") return { low: part.low ?? top - 30, high: part.high ?? between }
  if (part.kind === "beam") return { low: part.low ?? top - 18, high: part.high ?? between - 10 }
  const low = part.low ?? (part.level === "upper" ? upper : terrain)
  const [x, z] = [(part.over[0] + part.over[1]) / 2, (part.over[2] + part.over[3]) / 2]
  const held = (house.parts ?? []).filter((one) => one.kind !== "post" && copiesOf(one).some((over) => has(over, x, z))).map((one) => spanOf(house, one).low).filter((one) => one > low + 60)
  return { low, high: part.high ?? Math.min(top, ...held) }
}
export function terracesOf({ parts = [] }: Pick<House, "parts">, home: readonly Rect[]): { over: Rect; floor: "paving" | "deck" }[] {
  const laid: Rect[] = []
  return parts.filter(({ kind, level }) => kind === "deck" && level === "ground").flatMap((part) => {
    const own = copiesOf(part)
    const free = own.flatMap((over) => minus(over, [...home, ...laid]))
    laid.push(...own)
    return free.map((over) => ({ over, floor: part.floor ?? "paving" }))
  })
}
export interface Piece extends DetailSpec { color?: string }
export function piecesOf(house: Pick<House, "heights" | "levels" | "parts">, home: readonly Rect[]): Piece[] {
  const parts = (house.parts ?? []).filter(({ kind, level }) => kind !== "deck" || level === "upper")
  const spans = new Map(parts.map((one) => [one, spanOf(house, one)]))
  const girders = parts.filter(({ kind }) => kind === "girder")
  const decks = parts.filter(({ kind }) => kind === "deck")
  const laid: Rect[] = []
  return parts.flatMap((part): Piece[] => {
    const { low, high } = spans.get(part)!
    if (high <= low) return []
    const { color } = part
    if (part.kind !== "deck") return copiesOf(part).map((over) => ({ over, low, high, look: lookOf(part), color }))
    const edging = girders.filter((one) => spans.get(one)!.low <= low && spans.get(one)!.high >= high).flatMap(copiesOf)
    const own = copiesOf(part)
    const free = own.flatMap((over) => minus(over, [...home, ...laid, ...edging]))
    laid.push(...own)
    const top = Math.max(low, high - PLATE)
    const plates = free.flatMap((over): Piece[] => [{ over, low, high: top, look: "plaster", color }, { over, low: top, high, look: part.floor ?? "paving" }])
    if (part.rail === "none") return plates
    const others = decks.filter((one) => one !== part && Math.abs(spans.get(one)!.high - high) < 30).flatMap(copiesOf)
    return [...plates, ...railing(ringOf(part), [...home, ...others], high, part.rail ?? "glass")]
  })
}
function railing(ring: readonly Point[], walls: readonly Rect[], floor: number, rail: "glass" | "bars"): Piece[] {
  const { inset, high, bar } = RAIL
  const sides = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!
    const k = a[0] === b[0] ? 0 : 1
    const middle = (a[1 - k]! + b[1 - k]!) / 2
    const inward = (k ? inRing(ring, middle, a[1] + 0.5) : inRing(ring, a[0] + 0.5, middle)) ? 1 : -1
    return { k, at: a[k], ends: [a[1 - k]!, b[1 - k]!] as const, line: a[k] + inward * inset, inward }
  })
  return sides.flatMap(({ k, at, ends, line, inward }, i) => {
    const along = k ? "x" : "z"
    const [first, second] = [Math.min(...ends), Math.max(...ends)]
    const [p, q] = inward > 0 ? [at - 2, at - 1] : [at + 1, at + 2]
    const near = [sides[(i + ring.length - 1) % ring.length]!.line, sides[(i + 1) % ring.length]!.line]
    const [start, end] = ends[0] < ends[1] ? near : [near[1], near[0]]
    const runs = minus(k ? [first, second, p, q] : [p, q, first, second], walls).map(([a, b, c, d]): [number, number] => (k ? [a, b] : [c, d])).sort((a, b) => a[0] - b[0])
      .reduce<[number, number][]>((all, one) => { const last = all.at(-1); if (last && last[1] === one[0]) last[1] = one[1]; else all.push([...one]); return all }, [])
    return runs.filter(([from, to]) => to - from > 15).flatMap(([a, b]): Piece[] => {
      const [from, to] = [a === first ? start! : a, b === second ? end! : b]
      const flat = (f: number, t: number, half: number): Rect => (along === "x" ? [f, t, line - half, line + half] : [line - half, line + half, f, t])
      const top: Piece = { over: flat(from - 2, to + 2, 2), low: floor + high, high: floor + high + 4, look: "metal" }
      if (rail === "glass") return [{ over: flat(from, to, 0.8), low: floor, high: floor + high, look: "glass" }, top]
      const many = Math.max(1, Math.round((to - from) / bar))
      return [top, { over: flat(from, to, 1), low: floor + 8, high: floor + 11, look: "metal" }, ...Array.from({ length: many + 1 }, (_, i): Piece => {
        const at = from + ((to - from) * i) / many
        const post = i % 10 === 0 || i === many
        return { over: flat(at - (post ? 1.5 : 0.7), at + (post ? 1.5 : 0.7), post ? 1.5 : 0.7), low: post ? floor : floor + 11, high: floor + high, look: "metal" }
      })]
    })
  })
}

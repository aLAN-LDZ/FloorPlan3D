import type { House, KitchenSpec, PlacedItem, Rect, RoofSide } from "./format"
import type { Item, LookSpec, PartSpec, LiveSpec } from "./item"
import { has, minus, rectOf } from "./outline"

export const TURN = { "z+": 0, "x+": 90, "z-": 180, "x-": 270 } as const satisfies Record<RoofSide, number>
const FACING: Record<RoofSide, RoofSide> = { "x-": "x+", "x+": "x-", "z-": "z+", "z+": "z-" }
export const KITCHEN = "kitchen."
export const LOOKS: Record<NonNullable<KitchenSpec["look"]>, LookSpec> = {
  wood: { color: "#ffffff", map: "veneer", bump: "veneer", relief: 0.5, tile: 130, rough: 0.5 }, white: { color: "#ecebe6", rough: 0.35 }, sand: { color: "#b9ae9d", rough: 0.5 }, green: { color: "#4d5b4c", rough: 0.5 }, graphite: { color: "#2b2f35", rough: 0.45 },
}
export const TOPS: Record<NonNullable<KitchenSpec["top"]>, LookSpec> = {
  quartz: { color: "#ffffff", map: "quartz", tile: 170, rough: 0.32 }, white: { color: "#f1f0ec", rough: 0.3 }, black: { color: "#1a1c1f", rough: 0.35 }, wood: { color: "#ffffff", map: "planks", tile: 120, rough: 0.6 },
}
const REST: Record<string, LookSpec> = {
  black: { color: "#17191c", rough: 0.45 }, gloss: { color: "#07090c", rough: 0.06, gloss: 1 }, steel: { color: "#a3a8ad", rough: 0.25, metal: 0.8 }, body: { color: "#2c2016" },
  basin: { color: "#8b9095", rough: 0.35, metal: 0.6 }, mark: { color: "#b9ae9d", rough: 0.6 }, lamp: { color: "#fff0d8", light: true },
}
export const COUNTER = 92
const WALL_CABINET = { low: 147, deep: 36 }
const SINK = { wide: 54, deep: 38 }
const HOB = { wide: 60, deep: 52 }

type Span = readonly [number, number]
const walls = (house: House, level: string) => house.levels.find(({ id }) => id === level)?.walls ?? []
function gaps(house: House, { level, over }: KitchenSpec): Record<RoofSide, number> {
  const all = { "x-": Infinity, "x+": Infinity, "z-": Infinity, "z+": Infinity }
  for (const [x0, x1, z0, z1] of walls(house, level).map(rectOf)) {
    const [mx, mz] = [(over[0] + over[1]) / 2, (over[2] + over[3]) / 2]
    if (z0 < mz && z1 > mz) {
      if (x1 <= mx) all["x-"] = Math.min(all["x-"], Math.max(0, over[0] - x1))
      if (x0 >= mx) all["x+"] = Math.min(all["x+"], Math.max(0, x0 - over[1]))
    }
    if (x0 < mx && x1 > mx) {
      if (z1 <= mz) all["z-"] = Math.min(all["z-"], Math.max(0, over[2] - z1))
      if (z0 >= mz) all["z+"] = Math.min(all["z+"], Math.max(0, z0 - over[3]))
    }
  }
  return all
}
export function frontOf(house: House, one: KitchenSpec): RoofSide {
  if (one.front) return one.front
  const [wide, deep] = [one.over[1] - one.over[0], one.over[3] - one.over[2]]
  const sides: RoofSide[] = wide > deep * 1.2 ? ["z-", "z+"] : deep > wide * 1.2 ? ["x-", "x+"] : ["z-", "z+", "x-", "x+"]
  const away = gaps(house, one)
  return FACING[sides.reduce((best, side) => (away[side] < away[best] ? side : best))]
}
export function freeOf(all: readonly KitchenSpec[], one: KitchenSpec): Rect {
  const size = ([a, b, c, d]: Rect) => (b - a) * (d - c)
  return minus(one.over, all.slice(0, all.indexOf(one)).filter(({ level }) => level === one.level).map(({ over }) => over)).sort((a, b) => size(b) - size(a))[0] ?? one.over
}
export const wideOf = (house: House, one: KitchenSpec) => { const [x0, x1, z0, z1] = freeOf(house.kitchen ?? [], one); return frontOf(house, one)[0] === "z" ? x1 - x0 : z1 - z0 }
export const roomHigh = ({ heights: { ceiling, upper = ceiling + 34, upperCeiling = upper + 265 } }: House, level: string) => (level === "upper" ? upperCeiling - upper : ceiling)
export function spotOn(over: Rect, front: RoofSide, at: number, out: number): readonly [number, number] {
  const [x0, x1, z0, z1] = over
  return { "z+": [x0 + at, z0 + out], "z-": [x1 - at, z1 - out], "x+": [x0 + out, z1 - at], "x-": [x1 - out, z0 + at] }[front] as [number, number]
}
export const alongOf = ([x0, x1, z0, z1]: Rect, front: RoofSide, [x, z]: readonly [number, number]) => ({ "z+": x - x0, "z-": x1 - x, "x+": z1 - z, "x-": z - z0 })[front]
const clear = (whole: Span, taken: readonly Span[]): Span[] => taken.reduce<Span[]>((left, [a, b]) => left.flatMap(([from, to]) => (b <= from || a >= to ? [[from, to] as Span] : [[from, Math.min(a, to)] as Span, [Math.max(b, from), to] as Span]).filter(([c, d]) => d - c > 1)), [whole])

export function kitchenItem(house: House, one: KitchenSpec): { item: Item; placed: PlacedItem } | null {
  const over = freeOf(house.kitchen ?? [], one)
  const front = frontOf(house, one)
  const [middleX, middleZ] = [(over[0] + over[1]) / 2, (over[2] + over[3]) / 2]
  const room = house.levels.find(({ id }) => id === one.level)?.rooms.find(({ inside }) => inside.some((rect) => has(rect, middleX, middleZ)))
  if (!room) return null
  const sideways = front[0] === "x"
  const [w, d] = sideways ? [over[3] - over[2], over[1] - over[0]] : [over[1] - over[0], over[3] - over[2]]
  const parts: (PartSpec | LiveSpec)[] = []
  const box = (look: string, [x0, x1]: Span, [h0, h1]: Span, [z0, z1]: Span, more: Partial<PartSpec> = {}) => {
    if (x1 - x0 > 0.2 && h1 - h0 > 0.1 && z1 - z0 > 0.1) parts.push({ shape: "box", look, at: [(x0 + x1) / 2 - w / 2, (h0 + h1) / 2, (z0 + z1) / 2], size: [x1 - x0, h1 - h0, z1 - z0], ...more } as PartSpec)
  }
  const local = (rect: Rect): Span => { const ends = [alongOf(over, front, [rect[0], rect[2]]), alongOf(over, front, [rect[1], rect[3]])]; return [Math.min(...ends), Math.max(...ends)] }
  const others = (house.kitchen ?? []).filter((other) => other !== one && other.level === one.level).map((other) => freeOf(house.kitchen!, other))
  const [ox, oz] = { "z+": [0, 1], "z-": [0, -1], "x+": [1, 0], "x-": [-1, 0] }[front] as [number, number]
  const faced = over.map((side, i) => side + (i < 2 ? ox : oz) * 6) as unknown as Rect
  const blocked = others.filter(([a, b, c, e]) => a < faced[1] && b > faced[0] && c < faced[3] && e > faced[2] && (sideways ? Math.min(e, over[3]) - Math.max(c, over[2]) : Math.min(b, over[1]) - Math.max(a, over[0])) > 5).map(local)
  const height = roomHigh(house, one.level)
  const doors = (look: string, [from, to]: Span, rows: readonly Span[], z: number, unit = 60) => {
    const count = Math.max(1, Math.round((to - from) / unit))
    const each = (to - from) / count
    for (let i = 0; i < count; i++) for (const [low, high] of rows) box(look, [from + i * each + 0.25, from + (i + 1) * each - 0.25], [low + 0.25, high - 0.25], [z, z + 2])
  }
  const oven = (middle: number, low: number, z: number) => {
    box("gloss", [middle - 29.7, middle + 29.7], [low, low + 59], [z, z + 2.4])
    box("steel", [middle - 24, middle + 24], [low + 45, low + 46.6], [z + 4.6, z + 6])
    for (const side of [-1, 1]) box("steel", [middle + side * 22 - 0.7, middle + side * 22 + 0.7], [low + 45, low + 46.6], [z + 2.4, z + 4.6])
    for (const side of [-1, 1]) parts.push({ shape: "cylinder", look: "steel", at: [middle + side * 18 - w / 2, low + 53, z + 3.2], radius: 2, height: 1.8, axis: "z", sides: 18 })
  }
  if (one.kind === "tall") {
    const top = Math.min(one.high ?? height - 4, height - 4)
    const face = d - 2
    box("black", [1, w - 1], [0, 9], [0, Math.max(1, d - 6)])
    box("front", [0, 2], [0, top], [0, face])
    box("front", [w - 2, w], [0, top], [0, face])
    box("front", [2, w - 2], [top - 2, top], [0, face])
    box("body", [2, w - 2], [9, top - 2], [0, face - 0.5])
    for (const [from, to] of clear([1.5, w - 1.5], blocked)) {
      if (one.fill === "fridge") {
        const split = Math.min(78, top / 2)
        const head = Math.min(200, top)
        doors("steel", [from, to], [[9, split], [split, head]], face, 75)
        if (top - head > 8) doors("front", [from, to], [[head, top]], face, 75)
        const count = Math.max(1, Math.round((to - from) / 75))
        for (let i = 0; i < count; i++) {
          const x = from + ((i + 1) * (to - from)) / count - 6
          box("black", [x - 0.8, x + 0.8], [split - 32, split - 6], [face + 3.6, face + 5])
          box("black", [x - 0.8, x + 0.8], [split + 6, split + 58], [face + 3.6, face + 5])
          for (const h of [split - 30, split - 8, split + 8, split + 56]) box("black", [x - 0.7, x + 0.7], [h - 0.7, h + 0.7], [face + 2, face + 3.6])
        }
      } else if (one.fill === "oven" && to - from >= 58 && top > 150) {
        const middle = Math.min(from + 30, (from + to) / 2)
        const [left, right] = [Math.max(from, middle - 30), Math.min(to, middle + 30)]
        doors("front", [left, right], [[9, 70], ...(top > 180 ? [[130, 130 + (top - 130) / 2], [130 + (top - 130) / 2, top]] as Span[] : [[130, top]] as Span[])], face, 60)
        oven((left + right) / 2, 70.5, face)
        if (to - right > 10) doors("front", [right, to], [[9, 130], [130, top]], face)
      } else doors("front", [from, to], top > 160 ? [[9, 130], [130, top]] : [[9, top]], face)
    }
    return pack(top)
  }

  const top = one.high ?? COUNTER
  const face = d - 4
  const island = one.kind === "island"
  const skirt = island ? "top" : "front"
  const [first, last] = [island ? 4 : 2, w - (island ? 4 : 2)]
  box("black", [first, last], [0, 9], [island ? 6 : 0, Math.max(1, d - 9)])
  box(skirt, [0, first], [0, top - 4], [0, d - (island ? 0 : 2)])
  box(skirt, [last, w], [0, top - 4], [0, d - (island ? 0 : 2)])
  box("body", [first, last], [9, top - 4], [island ? 2.5 : 0, face])
  if (island) box("front", [first, last], [9, top - 4], [0.5, 2.5])
  box("top", [0, w], [top - 4, top], [0, d])
  const hob = one.hob === undefined ? undefined : Math.max(HOB.wide / 2 + 2, Math.min(w - HOB.wide / 2 - 2, one.hob))
  const ovenAt: Span | null = one.oven && hob !== undefined && w > 66 ? [hob - 30, hob + 30] : null
  const rows: Span[] = top > 60 ? [[9, 9 + (top - 14) / 2], [9 + (top - 14) / 2, top - 5]] : [[9, top - 5]]
  const base = ovenAt ? [...blocked, ovenAt] : blocked
  for (const span of clear([first - 0.5, last + 0.5], base)) doors("front", span, rows, face)
  if (ovenAt && !blocked.some(([a, b]) => a < ovenAt[1] && b > ovenAt[0])) {
    oven((ovenAt[0] + ovenAt[1]) / 2, Math.max(10, top - 65), face)
    if (top - 65 > 14) box("front", [ovenAt[0] + 0.25, ovenAt[1] - 0.25], [9.25, top - 65.5], [face, face + 2])
  }
  const reach = (deep: number) => Math.max(deep / 2 + 3, d - (island ? 32 : 28))
  if (one.sink !== undefined) {
    const x = Math.max(SINK.wide / 2 + 2, Math.min(w - SINK.wide / 2 - 2, one.sink))
    const z = reach(SINK.deep)
    const back = Math.max(4, z - SINK.deep / 2 - 6)
    box("steel", [x - SINK.wide / 2, x + SINK.wide / 2], [top - 0.1, top + 0.5], [z - SINK.deep / 2, z + SINK.deep / 2])
    box("basin", [x - SINK.wide / 2 + 2, x + SINK.wide / 2 - 2], [top + 0.4, top + 0.7], [z - SINK.deep / 2 + 2, z + SINK.deep / 2 - 2])
    parts.push(
      { shape: "cylinder", look: "black", at: [x - w / 2, top + 0.75, z], radius: 2.4, height: 0.5, sides: 18 },
      { shape: "cylinder", look: "black", at: [x - w / 2, top + 1, back], radius: 2.5, height: 2 },
      { shape: "pipe", look: "black", at: [x - w / 2, top + 1, back], radius: 1.3, points: [[0, 0, 0], [0, 26, 0], [0, 28.5, 1.5], [0, 28.5, 19], [0, 27, 20], [0, 24, 20]], steps: 30, sides: 8, tight: true },
      { shape: "pipe", look: "black", at: [x + 1.5 - w / 2, top + 8, back], radius: 0.7, points: [[0, 0, 0], [4, 0.6, 0], [8, 2.5, 0]], sides: 6 },
    )
  }
  if (hob !== undefined) {
    const deep = Math.min(HOB.deep, d - 4)
    const z = Math.max(deep / 2 + 2, d - deep / 2 - 4)
    box("gloss", [hob - HOB.wide / 2, hob + HOB.wide / 2], [top - 0.1, top + 0.7], [z - deep / 2, z + deep / 2])
    for (const dx of [-15, 15]) for (const dz of [-deep / 4, deep / 4]) parts.push({ shape: "lathe", look: "mark", at: [hob + dx - w / 2, top + 0.7, z + dz], profile: [[8.2, 0], [8.7, 0], [8.7, 0.1], [8.2, 0.1]], sides: 28 })
  }
  let tallest = top
  const backed = gaps(house, { ...one, over })[FACING[front]] < 4
  if (!island && backed) {
    const line = sideways ? (front === "x+" ? over[0] : over[1]) : front === "z+" ? over[2] : over[3]
    const level = house.levels.find(({ id }) => id === one.level)!
    const holes = level.openings.flatMap((opening) => {
      const wall = level.walls.find(({ id }) => id === opening.wall)
      if (!wall || (wall.from[0] === wall.to[0]) !== sideways || Math.abs(wall.from[sideways ? 0 : 1] - line) > wall.thick / 2 + 6) return []
      const from = Math.min(wall.from[sideways ? 1 : 0], wall.to[sideways ? 1 : 0])
      const back = wall.from[sideways ? 1 : 0] > wall.to[sideways ? 1 : 0]
      const start = back ? wall.from[sideways ? 1 : 0] - opening.at - opening.width : from + opening.at
      return [{ span: local(sideways ? [over[0], over[1], start, start + opening.width] : [start, start + opening.width, over[2], over[3]]), low: opening.low ?? 0 }]
    })
    const tiled = one.hanging ? WALL_CABINET.low : top + 10
    for (const [from, to] of clear([0, w], holes.filter(({ low }) => low < tiled).map(({ span }) => span))) box("top", [from, to], [top, tiled], [0, 1.6], { built: true })
    if (one.hanging) {
      const roof = height - 4
      for (const [from, to] of clear([0, w], holes.map(({ span: [a, b] }): Span => [a - 4, b + 4])).filter(([a, b]) => b - a >= 28)) {
        const deep = Math.min(WALL_CABINET.deep, d)
        box("body", [from + 2, to - 2], [WALL_CABINET.low + 1, roof - 1], [0, deep])
        box("front", [from, to], [WALL_CABINET.low, WALL_CABINET.low + 1.5], [0, deep])
        box("front", [from, from + 2], [WALL_CABINET.low, roof], [0, deep])
        box("front", [to - 2, to], [WALL_CABINET.low, roof], [0, deep])
        box("front", [from + 2, to - 2], [roof - 1, roof], [0, deep])
        box("lamp", [from + 5, to - 5], [WALL_CABINET.low - 0.8, WALL_CABINET.low], [deep - 6, deep - 3])
        const half = WALL_CABINET.low + Math.min(72, roof - WALL_CABINET.low)
        doors("front", [from, to], roof - half > 15 ? [[WALL_CABINET.low, half], [half, roof]] : [[WALL_CABINET.low, roof]], deep)
        tallest = roof
      }
    }
  }
  return pack(tallest)

  function pack(high: number): { item: Item; placed: PlacedItem } {
    const [x, z] = spotOn(over, front, w / 2, 0)
    const looks = { front: LOOKS[one.look ?? "wood"], top: TOPS[one.top ?? "quartz"], ...REST }
    return {
      item: { name: { pl: "Kuchnia", en: "Kitchen" }, category: "kitchen", mount: "wall", size: [w, d, high], author: "FloorPlan3D", license: "CC0-1.0", looks, parts },
      placed: { id: KITCHEN + one.id, item: KITCHEN + one.id, room: room!.id, at: [x, z], turn: TURN[front] },
    }
  }
}
export const kitchenOf = (house: House) => (house.kitchen ?? []).flatMap((one) => kitchenItem(house, one) ?? [])

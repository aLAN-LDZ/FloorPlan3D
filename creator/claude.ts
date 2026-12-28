import type { House, LevelSpec, OpeningSpec, PlacedItem, Point, Rect, RoomSpec } from "../src/utils/house-scene/house/format"
import type { Item, Triple } from "../src/utils/house-scene/house/item"
import { CATEGORIES, GROUPS, ICONS, itemProblems, MAX_PARTS, type Problem, TEXTURES } from "../src/utils/house-scene/house/item-check"
import { minus } from "../src/utils/house-scene/house/outline"
import { freeItemId } from "../src/utils/house-scene/house/upgrade"
import { areaOf, axisOf, has, openingRect, overlap, rectOf, type Turn } from "./model"

export const OWN = "my-"
export const REPO = "https://github.com/aLAN-LDZ/FloorPlan3D"
type Library = Record<string, Item>
type Spot = Omit<PlacedItem, "id">
export interface Edge { turn: Turn; line: number; from: number; to: number }
export interface Answer { items: unknown[]; made: Record<string, any>; broken: number }
export interface Plan { made: Library; placed: Spot[]; left: { name: string; why: Problem; ref?: string }[] }

const DOORS: OpeningSpec["kind"][] = ["sliding", "door", "gap", "entry", "passage", "garage"]
const DOOR_ROOM = 70
const SPARE = 3
const grown = ([x0, x1, z0, z1]: Rect, by: number): Rect => [x0 - by, x1 + by, z0 - by, z1 + by]
const shared = (a: Rect, b: Rect) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[2], b[2]))

export function footOf(item: Item, [x, z]: Point, turn = 0): Rect {
  const [w, d] = item.size
  const [near, far] = item.mount === "wall" ? [0, d] : [-d / 2, d / 2]
  if (turn === 90) return [x + near, x + far, z - w / 2, z + w / 2]
  if (turn === 180) return [x - w / 2, x + w / 2, z - far, z - near]
  if (turn === 270) return [x - far, x - near, z - w / 2, z + w / 2]
  return [x - w / 2, x + w / 2, z + near, z + far]
}
export function edgesOf(level: LevelSpec, room: RoomSpec): Edge[] {
  const doors = openingsOf(level, room).filter(({ door }) => door).map(({ rect }) => rect)
  const out: Edge[] = []
  for (const [x0, x1, z0, z1] of room.inside) for (const [turn, line, from, to] of [[0, z0, x0, x1], [90, x0, z0, z1], [180, z1, x0, x1], [270, x1, z0, z1]] as const) {
    const flat = turn % 180 === 0
    const behind = line + (turn === 0 || turn === 90 ? -4 : 4)
    const cuts = [...level.walls.map(rectOf), ...doors].flatMap((one) => (flat ? [one[0], one[1]] : [one[2], one[3]]))
    const stops = [...new Set([from, ...cuts.filter((one) => one > from && one < to), to])].sort((a, b) => a - b)
    for (let i = 1; i < stops.length; i++) {
      const middle = (stops[i - 1]! + stops[i]!) / 2
      const [x, z] = flat ? [middle, behind] : [behind, middle]
      if (!level.walls.some((wall) => has(rectOf(wall), x, z)) || doors.some((door) => has(door, x, z))) continue
      const last = out.at(-1)
      if (last && last.turn === turn && last.line === line && last.to === stops[i - 1]) last.to = stops[i]!
      else out.push({ turn, line, from: stops[i - 1]!, to: stops[i]! })
    }
  }
  return out.filter(({ from, to }) => to - from >= 20)
}
function openingsOf(level: LevelSpec, room: RoomSpec) {
  return level.openings.flatMap((one) => {
    const wall = level.walls.find(({ id }) => id === one.wall)
    if (!wall) return []
    const rect = openingRect(one, wall)
    const zone: Rect = axisOf(wall) === "x" ? [rect[0], rect[1], rect[2] - 8, rect[3] + 8] : [rect[0] - 8, rect[1] + 8, rect[2], rect[3]]
    return room.inside.some((part) => overlap(zone, part)) ? [{ zone, rect, axis: axisOf(wall) as "x" | "z", door: DOORS.includes(one.kind), low: one.low ?? 0 }] : []
  })
}
function busyOf(house: House, level: LevelSpec): Rect[] {
  const stairs = house.stairs ? (level.id === "upper" ? [house.stairs.void] : house.stairs.flights.map(({ over }) => over)) : []
  return [...stairs, ...(house.kitchen ?? []).filter((one) => one.level === level.id).map(({ over }) => over)]
}
const levelOf = (house: House, room: RoomSpec) => house.levels.find(({ rooms }) => rooms.some(({ id }) => id === room.id))!
export const replaceable = (house: House, library: Library, room: string) => (house.items ?? []).filter((one) => one.room === room && !one.entities?.length && !library[one.item]?.device)

const FORMAT = `ITEM FORMAT
An item is a list of simple solids, never code. Centimetres. x = to the right, h = up from the floor, z = to the front. The front of the item faces +z.
mount "wall": the origin is in the middle of the BACK edge on the floor, so every part has z >= 0. mount "floor": the origin is in the middle of the item on the floor.
{
  "name": {"pl": "…", "en": "…"},
  "category": one of ${CATEGORIES.join(" | ")},
  "mount": "wall" | "floor",
  "size": [width, depth, height] of the whole item, exactly what the parts occupy, each up to 800. Height is the highest point above the floor, also for things that hang,
  "icon": optional, one of ${ICONS.join(" | ")},
  "device": only for a device or a car, one of ${GROUPS.join(" | ")},
  "looks": { "<look>": {"color": "#rrggbb", "rough": 0-1, "metal": 0-1, "gloss": 0-1, "map": texture, "bump": texture, "relief": 0-3, "tile": cm per repeat, "thin": true for leaves and cloth} },
  "parts": [ … at most ${MAX_PARTS} ]
}
Only color is required in a look. With "map" use color "#ffffff". Textures: ${TEXTURES.join(", ")}.
Every part has "shape", "look", "at": [x, h, z] and optionally "turn": [degrees around x, h, z] and "detail": true for trinkets. Shapes:
box {size:[w,h,d]}, at = centre
soft {size:[w,h,d], round, puff, pinch}, a cushion or mattress, at = centre
cylinder {radius, foot?: bottom radius, height, axis?: "x"|"z", sides?}, at = centre
sphere {radius}
ring {radius, thick}, stands upright and faces +z
lathe {profile: [[radius, height], …] from the bottom}, at = middle of the base
plate {outline: [[x, z], …], height, edge?}, at = the outline's zero on the underside
pipe {points: [[x, h, z], …] counted from at, radius}
drape {size:[w,h], seed}, a curtain, at = middle of the bottom
plant {kind:"fronds"|"bush", stem:"<look>", tall, spread, count (up to 200), long, wide, seed}, at = where it grows from
picture {size:[w,h]}, a flat image with a texture, faces +z
glass {at, size:[w,h,d]}, mirror {at, size:[w,h,0]} and screen {at, size} have no look.
Make it look real: legs, gaps between fronts, handles, cushions, rounded shapes. 10-60 parts are usually enough. Parts must not share the same surface, move one by 0.3 cm.
EXAMPLE
{"name":{"pl":"Szafka nocna","en":"Nightstand"},"category":"bedroom","mount":"wall","size":[44,40,45],"looks":{"oak":{"color":"#ffffff","map":"veneer","tile":130,"rough":0.5},"front":{"color":"#b9ae9d","rough":0.6},"black":{"color":"#17191c","rough":0.45}},"parts":[{"shape":"box","look":"oak","at":[0,27.5,19],"size":[44,35,38]},{"shape":"box","look":"front","at":[0,19.5,38.9],"size":[42,15,1.8]},{"shape":"box","look":"front","at":[0,36.5,38.9],"size":[42,15,1.8]},{"shape":"cylinder","look":"black","at":[-19,5,4],"radius":1.4,"height":10},{"shape":"cylinder","look":"black","at":[19,5,4],"radius":1.4,"height":10},{"shape":"cylinder","look":"black","at":[-19,5,34],"radius":1.4,"height":10},{"shape":"cylinder","look":"black","at":[19,5,34],"radius":1.4,"height":10}]}`

const speak = (language: string) => (language === "pl" ? "Polish" : "English")
const round = (rect: readonly number[]) => rect.map(Math.round)

export function itemPrompt({ wish, group, language }: { wish: string; group: "item" | "device" | "car"; language: string }) {
  const what = { item: "a piece of furniture or a decoration", device: "a household device, so set \"device\" to the right group", car: "a car or another vehicle seen from outside, so set \"device\": \"cars\", \"category\": \"garage\", \"mount\": \"floor\". Its front faces +z" }[group]
  return `Design one new object for a 3D model of my house: ${what}.
What I want: ${wish.trim() || "see the attached photos"}
If I attached photos, match the shape, the proportions and the colors. Use real dimensions.

${FORMAT}

ANSWER
One JSON code block and nothing after it:
{"new": {"<id-in-lowercase-letters-and-hyphens>": { …the item… }}}
Before the block write one sentence in ${speak(language)} about what you made.`
}
const heightOf = ({ heights }: House, level: LevelSpec) => Math.round(level.id === "upper" ? (heights.upperCeiling ?? 0) - (heights.upper ?? 0) || 250 : heights.ceiling)
export function furnishPrompt({ house, library, rooms, wish, clear, language }: { house: House; library: Library; rooms: RoomSpec[]; wish: string; clear: boolean; language: string }) {
  const described = rooms.map((room) => {
    const level = levelOf(house, room)
    const gone = new Set(clear ? replaceable(house, library, room.id).map(({ id }) => id) : [])
    const stays = (house.items ?? []).filter((one) => one.room === room.id && !gone.has(one.id) && library[one.item])
    const busy = busyOf(house, level).filter((one) => room.inside.some((part) => overlap(one, part)))
    const openings = openingsOf(level, room)
    const others = level.rooms.filter(({ id }) => id !== room.id)
    const open = others.filter((other) => other.inside.some((one) => room.inside.some((part) => overlap(grown(one, 1), part)))).map((other) => aliasOf(house, other))
    return {
      room: aliasOf(house, room), name: room.name, kind: room.kind, level: level.id, height: heightOf(house, level), flooring: room.floor, inside: room.inside.map(round),
      walls: edgesOf(level, room).map(({ turn, line, from, to }) => ({ turn, [turn % 180 ? "x" : "z"]: Math.round(line), from: Math.ceil(from), to: Math.floor(to) })),
      doors: openings.filter(({ door }) => door).map(({ rect, zone }) => {
        const other = others.find(({ inside }) => inside.some((part) => overlap(zone, part)))
        return { at: round(rect), to: other ? aliasOf(house, other) : "outside" }
      }),
      windows: openings.filter(({ door }) => !door).map(({ rect, low }) => ({ at: round(rect), sill: low })),
      ...(open.length ? { openTo: open } : {}),
      ...(busy.length ? { occupied: busy.map(round) } : {}),
      ...(stays.length ? { stays: stays.map((one) => ({ what: library[one.item]!.name.en, covers: round(footOf(library[one.item]!, one.at, one.turn)), height: Math.round(library[one.item]!.size[2]) })) } : {}),
    }
  })
  return `Furnish ${rooms.length > 1 ? "my whole house" : "this room"} in a 3D model, so that it looks like the real one.
My description and wishes: ${wish.trim() || "see the attached photos"}

HOW TO WORK
1. I drew the house, it is described in PLAN. A drawing of the plan may be attached too, with the same room numbers.
2. Match every photo to a room by my description, the windows, the doors and the proportions.
3. Recreate what is in the photos: the same furniture in the same places relative to windows and doors, with the same shapes, proportions, materials and colors. Include lamps, rugs, curtains, pictures, plants and shelves. Judge sizes against doors (about 205 cm high) and against the plan.
4. Rooms without a photo: furnish them completely, in the same style, for what the room is.
5. Design every item yourself in the ITEM FORMAT. There is no catalog. The same item can stand in many places.
Do not ask questions, do all ${rooms.length} room${rooms.length > 1 ? "s" : ""}.

PLAN
Centimetres. x grows to the right, z grows towards the street. A rectangle is [x from, x to, z from, z to]. "inside" is the free floor between the walls, "height" is the ceiling. "walls" are the pieces of wall you can put furniture against: "turn" is the turn of an item standing with its back to that wall, x or z is the line of the wall, from-to is the free length. "openTo" are rooms without a wall in between. "occupied" are stairs and the built-in kitchen.
${JSON.stringify(described)}

RULES
- mount "wall": "at" is the middle of the item's back edge, so it lies on the wall line and "turn" is that wall's turn. The item's width must fit in from-to. Living, dining, bedroom and office items up to 125 cm high, like a sofa, may also stand away from walls.
- mount "floor": "at" is the middle of the item. "turn" is 0, 90, 180 or 270. At 0 the front faces the street (+z), at 90 it faces +x, at 180 -z, at 270 -x. At 90 and 270 width and depth swap.
- Things that hang, like lamps, wall cabinets and pictures, have parts high above the floor and may be over other furniture.
- Everything stays inside its room and does not overlap. Leave ${DOOR_ROOM} cm free in front of doors. Only curtains (with a "drape" part) and items under 125 cm stand in front of windows.
- Do not cover "stays" and "occupied" and do not draw them again.
- Check every item: compute the rectangle it covers and compare it with the room and with the others.

${FORMAT}

ANSWER
Start with one sentence in ${speak(language)} for each photo: which room it shows. Then one JSON code block for each room:
{"new": {"<id>": { …item… }}, "items": [{"room": "${described[0]?.room ?? "r1"}", "item": "<id>", "at": [x, z], "turn": 0}]}
Ids are unique in the whole house. An item from an earlier block can be used again without repeating it. If you run out of space, stop after a finished block and tell me in ${speak(language)} to write "next", then continue with the next rooms.`
}
export const aliasOf = (house: House, room: RoomSpec) => `r${house.levels.flatMap(({ rooms }) => rooms).findIndex(({ id }) => id === room.id) + 1}`

const escaped = (text: string) => text.replace(/[&<>"]/g, (one) => `&#${one.charCodeAt(0)};`)
export function planDrawing(house: House, rooms: RoomSpec[]) {
  let top = 0
  let wide = 0
  const box = ([x0, x1, z0, z1]: Rect, fill: string) => `<rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}" fill="${fill}"/>`
  const text = (x: number, y: number, size: number, words: string) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" font-family="sans-serif" fill="#111">${escaped(words)}</text>`
  const levels = house.levels.flatMap((level) => {
    if (!level.rooms.some(({ id }) => rooms.some((room) => room.id === id))) return []
    const all = [...level.walls.map(rectOf), ...level.rooms.flatMap(({ inside }) => inside)]
    const [x0, x1, z0, z1] = [Math.min(...all.map((one) => one[0])), Math.max(...all.map((one) => one[1])), Math.min(...all.map((one) => one[2])), Math.max(...all.map((one) => one[3]))]
    const doors = level.openings.flatMap((one) => {
      const wall = level.walls.find(({ id }) => id === one.wall)
      return wall ? [box(openingRect(one, wall), DOORS.includes(one.kind) ? "#e8903a" : "#4aa8e0")] : []
    })
    const names = level.rooms.map((room) => {
      const [a, b, c, d] = [...room.inside].sort((one, two) => areaOf(two) - areaOf(one))[0]!
      const size = Math.min(34, (b - a) / Math.max(4, room.name.length * 0.65))
      return text((a + b) / 2, (c + d) / 2, size * 1.3, aliasOf(house, room)) + text((a + b) / 2, (c + d) / 2 + size * 1.2, size, room.name) + text((a + b) / 2, (c + d) / 2 + size * 2.2, size * 0.75, `${Math.round(b - a)} × ${Math.round(d - c)} cm`)
    })
    const drawn = `<g transform="translate(${60 - x0} ${top + 110 - z0})">${text((x0 + x1) / 2, z0 - 50, 40, level.id)}${level.rooms.flatMap(({ inside }) => inside.map((one) => box(one, "#f3ead8"))).join("")}${busyOf(house, level).map((one) => box(one, "#c9c9c9")).join("")}${level.walls.map((wall) => box(rectOf(wall), "#444")).join("")}${doors.join("")}${names.join("")}${text((x0 + x1) / 2, z1 + 45, 28, "street")}</g>`
    top += z1 - z0 + 190
    wide = Math.max(wide, x1 - x0 + 120)
    return [drawn]
  })
  return { width: Math.ceil(wide), height: Math.ceil(top), svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(wide)}" height="${Math.ceil(top)}" viewBox="0 0 ${Math.ceil(wide)} ${Math.ceil(top)}"><rect width="100%" height="100%" fill="#fff"/>${levels.join("")}</svg>` }
}
function endOf(text: string, start: number) {
  let depth = 0
  let quoted = false
  for (let i = start; i < text.length; i++) {
    const one = text[i]
    if (quoted) { if (one === "\\") i++; else if (one === '"') quoted = false }
    else if (one === '"') quoted = true
    else if (one === "{") depth++
    else if (one === "}" && !--depth) return i + 1
  }
  return -1
}
const parsed = (text: string) => { try { return JSON.parse(text) } catch { return null } }
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item"
export function readAnswer(text: string): Answer | null {
  const made: Record<string, any> = {}
  let items: any[] = []
  let broken = 0
  const start = /\{\s*"(?:new|items|fix)"\s*:/g
  for (let at = start.exec(text); at; at = start.exec(text)) {
    const end = endOf(text, at.index)
    const found = end < 0 ? null : parsed(text.slice(at.index, end))
    if (!found) { broken++; continue }
    start.lastIndex = end
    if (found.new && typeof found.new === "object" && !Array.isArray(found.new)) Object.assign(made, found.new)
    const more: any[] = Array.isArray(found.items) ? found.items.filter((one: unknown) => one && typeof one === "object") : []
    if (found.fix) items = items.filter((old) => !more.some((one) => one.room === old.room && one.item === old.item))
    items.push(...more)
  }
  if (!items.length && !Object.keys(made).length) {
    const alone = parsed(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1))
    if (alone?.parts && alone.name) made[slug(String(alone.name.en ?? "item"))] = alone
  }
  return items.length || Object.keys(made).length ? { items: items.slice(0, 600), made: Object.fromEntries(Object.entries(made).slice(0, 200)), broken } : null
}

const freestanding = ({ size, category }: Item) => size[2] <= 125 && ["living", "bedroom", "office", "dining"].includes(category)
const why = (pl: string, en: string): Problem => ({ pl, en })
function spanOf(item: Item): Rect {
  const all: Rect = item.parts.reduce<Rect>((box, part) => {
    if (part.shape === "plant") return box
    const one = part as any
    const long = one.height ?? 0
    const [w, d]: [number, number] = Array.isArray(one.size) ? [one.size[0], one.size[2] ?? 0]
      : one.profile ? [2 * Math.max(...one.profile.map(([r]: number[]) => r)), 2 * Math.max(...one.profile.map(([r]: number[]) => r))]
        : one.radius && !one.points ? [one.axis === "x" ? long : 2 * one.radius, one.axis === "z" ? long : 2 * one.radius] : [0, 0]
    const [sin, cos] = [Math.abs(Math.sin(((one.turn?.[1] ?? 0) * Math.PI) / 180)), Math.abs(Math.cos(((one.turn?.[1] ?? 0) * Math.PI) / 180))]
    const [hx, hz] = one.turn?.[0] || one.turn?.[2] ? [0, 0] : [(w * cos + d * sin) / 2, (w * sin + d * cos) / 2]
    const [x, , z] = part.at as Triple
    return [Math.min(box[0], x - hx), Math.max(box[1], x + hx), Math.min(box[2], z - hz), Math.max(box[3], z + hz)]
  }, [Infinity, -Infinity, Infinity, -Infinity])
  return all
}
export const bottomOf = (item: Item) => Math.max(0, Math.min(...item.parts.map((part) => {
  const one = part as any
  const h = part.at[1]
  if (["lathe", "plate", "drape", "plant"].includes(part.shape)) return one.turn?.[0] || one.turn?.[2] ? 0 : h
  if (one.points) return h + Math.min(...one.points.map((point: number[]) => point[1])) - one.radius
  const [w, high, d] = Array.isArray(one.size) ? [one.size[0], one.size[1], one.size[2] ?? 0] : one.height && !one.axis ? [2 * one.radius, one.height, 2 * one.radius] : [0, 2 * ((one.radius ?? 0) + (one.thick ?? 0)), 0]
  return h - (one.turn?.[0] || one.turn?.[2] ? Math.hypot(w, high, d) : high) / 2
})))
export function adopt(library: Library, made: Record<string, any>): { items: Library; ids: Record<string, string>; left: Plan["left"] } {
  const [items, ids, left]: [Library, Record<string, string>, Plan["left"]] = [{}, {}, []]
  for (const [wanted, raw] of Object.entries(made)) {
    const base = `${OWN}${wanted.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace(new RegExp(`^${OWN}`), "") || "item"}`
    let id = base
    for (let i = 2; library[id] || items[id]; i++) id = `${base}-${i}`
    const item = raw && typeof raw === "object" ? { ...raw, author: "FloorPlan3D user", license: "CC0-1.0" } : raw
    const name = item?.name?.pl && item?.name?.en ? `${item.name.pl} / ${item.name.en}` : wanted
    const problems = itemProblems(id, item)
    if (!problems.length) {
      const [x0, x1, z0, z1] = spanOf(item)
      const [w, d] = item.size
      const [near, far] = item.mount === "wall" ? [0, d] : [-d / 2, d / 2]
      const slack = 8 + Math.max(w, d) * 0.06
      if (x0 < -w / 2 - slack || x1 > w / 2 + slack || z0 < near - slack || z1 > far + slack) problems.push(why(`części wystają poza podany rozmiar: zajmują x ${Math.round(x0)}–${Math.round(x1)}, z ${Math.round(z0)}–${Math.round(z1)}`, `the parts reach beyond the given size: they cover x ${Math.round(x0)}–${Math.round(x1)}, z ${Math.round(z0)}–${Math.round(z1)}`))
    }
    for (const one of problems.slice(0, 5)) left.push({ name, ref: `new "${wanted}"`, why: one })
    if (problems.length) continue
    items[id] = item
    ids[wanted] = id
  }
  return { items, ids, left }
}

export function planOf(house: House, library: Library, rooms: RoomSpec[], answer: Answer, clear: boolean): Plan {
  const { items: made, ids, left } = adopt(library, answer.made)
  const all = { ...library, ...made }
  const placed: Spot[] = []
  const gone = new Set(clear ? rooms.flatMap(({ id }) => replaceable(house, library, id).map((one) => one.id)) : [])
  const taken = new Map(rooms.map((room) => [room.id, (house.items ?? []).filter((one) => one.room === room.id && !gone.has(one.id) && library[one.item]).map((one) => ({ item: library[one.item]!, foot: footOf(library[one.item]!, one.at, one.turn) }))]))
  for (const one of answer.items as any[]) {
    const id = Object.hasOwn(ids, one?.item) ? ids[one.item]! : String(one?.item)
    const item = Object.hasOwn(all, id) ? all[id] : undefined
    if (!item) {
      if (!Object.hasOwn(answer.made, one?.item)) left.push({ name: id, why: why("nie ma takiego przedmiotu w katalogu", "there is no such item in the catalog") })
      continue
    }
    const skip = (pl: string, en: string) => { left.push({ name: `${item.name.pl} / ${item.name.en}`, ref: `${one.room} "${one.item}" at ${JSON.stringify(one.at)}`, why: why(pl, en) }) }
    const room = rooms.find((other) => aliasOf(house, other) === one.room) ?? (rooms.length === 1 ? rooms[0] : undefined)
    if (!room) { skip("nie wiadomo, w którym pokoju ma stać", "it is not clear which room it belongs to"); continue }
    if (!Array.isArray(one.at) || one.at.length !== 2 || !one.at.every(Number.isFinite) || ![0, 90, 180, 270].includes(one.turn ?? 0)) { skip("złe miejsce albo obrót", "wrong place or turn"); continue }
    const level = levelOf(house, room)
    const turn = (one.turn ?? 0) as Turn
    const curtain = item.parts.some(({ shape }) => shape === "drape")
    const bottom = bottomOf(item)
    let at: Point = [Math.round(one.at[0]), Math.round(one.at[1])]
    if (item.mount === "wall") {
      const flat = turn % 180 === 0
      const [along, across] = flat ? at : [at[1], at[0]]
      const half = item.size[0] / 2
      const edge = edgesOf(level, room).filter((edge) => edge.turn === turn && Math.abs(edge.line - across) <= 25 && along - half >= edge.from - 25 && along + half <= edge.to + 25 && edge.to - edge.from >= item.size[0] - SPARE).sort((a, b) => Math.abs(a.line - across) - Math.abs(b.line - across))[0]
      if (!edge && !curtain && !freestanding(item)) { skip("nie stoi tyłem do wolnej ściany", "it does not stand with its back to a free wall"); continue }
      if (edge) {
        const settled = edge.to - edge.from <= 2 * half ? (edge.from + edge.to) / 2 : Math.min(edge.to - half, Math.max(edge.from + half, along))
        at = flat ? [settled, edge.line] : [edge.line, settled]
      }
    }
    const foot = footOf(item, at, turn)
    const core = grown(foot, -SPARE)
    const [, depth, high] = item.size
    const low = high <= 5
    if (minus(core, room.inside).some((part) => areaOf(part) > 1)) { skip("wystaje poza pokój", "it reaches outside the room"); continue }
    const openings = openingsOf(level, room)
    const front = (rect: Rect, axis: "x" | "z", by: number): Rect => (axis === "x" ? [rect[0], rect[1], rect[2] - by, rect[3] + by] : [rect[0] - by, rect[1] + by, rect[2], rect[3]])
    if (high > heightOf(house, level) + 5) { skip(`jest wyższe niż pokój: ${Math.round(high)} cm`, `it is taller than the room: ${Math.round(high)} cm`); continue }
    if (!low && !curtain && bottom < 190 && openings.some(({ door, rect, axis }) => door && overlap(core, front(rect, axis, DOOR_ROOM - 10)))) { skip("zastawia drzwi", "it blocks a door"); continue }
    if (!curtain && openings.some((window) => !window.door && bottom < (window.low + 100) && high > Math.max(window.low + 25, 125) && overlap(core, front(window.rect, window.axis, 25)))) { skip("zasłania okno", "it covers a window"); continue }
    if (!low && bottom < 85 && busyOf(house, level).some((rect) => overlap(core, rect))) { skip("wchodzi na schody albo kuchnię", "it runs into the stairs or the kitchen"); continue }
    const others = taken.get(room.id)!
    const clash = low || curtain || depth <= 10 ? undefined : others.find((other) => {
      if (other.item.size[2] <= 5 || other.item.size[1] <= 10 || other.item.parts.some(({ shape }) => shape === "drape") || bottom >= other.item.size[2] - SPARE || bottomOf(other.item) >= high - SPARE) return false
      const small = Math.min(areaOf(foot), areaOf(other.foot))
      const chair = Math.min(...[item, other.item].map(({ size, mount }) => (mount === "floor" ? Math.max(size[0], size[1]) : Infinity))) <= 75
      return overlap(core, other.foot) && shared(foot, other.foot) > small * (chair ? 0.4 : 0.02)
    })
    if (clash) { skip(`wchodzi na: ${clash.item.name.pl}`, `it overlaps: ${clash.item.name.en}`); continue }
    others.push({ item, foot })
    placed.push({ item: id, room: room.id, at, ...(turn ? { turn } : {}) })
  }
  return { made, placed, left }
}
export function furnish(house: House, library: Library, rooms: RoomSpec[], plan: Plan, clear: boolean) {
  const gone = new Set(clear ? rooms.flatMap(({ id }) => replaceable(house, library, id).map((one) => one.id)) : [])
  const items = (house.items ?? []).filter(({ id }) => !gone.has(id))
  for (const one of plan.placed) items.push({ id: freeItemId(items, one.item), ...one })
  for (const room of rooms) if (room.menu) room.menu = room.menu.filter((one) => ![...gone].some((id) => one === `item.${id}`))
  house.items = items
}
export const fixPrompt = (left: Plan["left"], placing: boolean) => `Some things do not fit. Fix only these and answer with one JSON code block in the same format${placing ? ", starting with \"fix\": true, so {\"fix\": true, \"new\": {…}, \"items\": […]}. Under \"new\" give only items you redesign, with the same ids. Under \"items\" give the corrected places, and when an item stands in that room more than once, list all its places there" : ""}:\n${left.map(({ name, ref, why }) => `- ${ref ?? name}: ${why.en}`).join("\n")}`

export function fileOf(item: Item) {
  const lines = (open: string, all: string[], close: string) => `${open}\n${all.map((one) => `    ${one}`).join(",\n")}\n  ${close}`
  const { looks, parts, ...rest } = item
  const head = Object.entries(rest).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`)
  return `{\n${[...head, `  "looks": ${lines("{", Object.entries(looks).map(([key, one]) => `${JSON.stringify(key)}: ${JSON.stringify(one)}`), "}")}`, `  "parts": ${lines("[", parts.map((one) => JSON.stringify(one)), "]")}`].join(",\n")}\n}\n`
}
const LONGEST = 7500
export function offerOf(library: Library, id: string, author: string) {
  const plain = id.replace(new RegExp(`^${OWN}`), "")
  let free = plain
  for (let i = 2; library[free]; i++) free = `${plain}-${i}`
  const file = fileOf({ ...library[id]!, author })
  const page = `${REPO}/new/main?filename=${encodeURIComponent(`library/${free}/item.json`)}`
  const whole = `${page}&value=${encodeURIComponent(file)}`
  return whole.length <= LONGEST ? { file, url: whole, paste: false } : { file, url: page, paste: true }
}

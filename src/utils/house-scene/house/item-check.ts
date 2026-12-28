import { ITEM_ICONS } from "../../item-icons"

export const CATEGORIES = ["living", "dining", "kitchen", "bathroom", "bedroom", "office", "utility", "garage", "storage", "decor", "pets"]
export const TEXTURES = ["chevron", "veneer", "planks", "bricks", "bricksBump", "slab", "quartz", "weave", "knobbly", "uprights", "uprightsBump", "birds", "lemons", "desktop", "editor", "poster1", "poster2", "poster3"]
export const GROUPS = ["cameras", "gates", "sensors", "cars", "heating", "utilities", "home"]
export const ICONS = Object.keys(ITEM_ICONS)
export const MAX_PARTS = 150
const LIVE = ["glass", "mirror", "fire", "screen"]
const SHAPES: Record<string, Record<string, number | string>> = {
  box: { size: 3 }, soft: { size: 3 }, cylinder: { radius: 1, height: 1 }, sphere: { radius: 1 }, ring: { radius: 1, thick: 1 }, lathe: { profile: "2" }, plate: { outline: "2", height: 1 }, pipe: { points: "3", radius: 1 },
  plant: { tall: 1, spread: 1, count: 1, long: 1, wide: 1, seed: 1 }, glass: { size: 3 }, mirror: { size: 3 }, fire: { size: 3 }, screen: { size: 3 }, picture: { size: 2 }, drape: { size: 2, seed: 1 },
}
const LIMITS: Record<string, readonly [number, number]> = {
  round: [0, 400], puff: [-100, 100], pinch: [-100, 100], fine: [1, 24], foot: [0, 800], sides: [3, 96], wobble: [0, 1], edge: [0, 100], taper: [0, 1], steps: [1, 400], bend: [-400, 400], droop: [-10, 10], bare: [0, 10],
}
const LOOK_LIMITS: Record<string, readonly [number, number]> = { relief: [0, 20], tile: [0.1, 2000], rough: [0, 1], metal: [0, 1], gloss: [0, 1] }
const FAR = 1500
const MANY = 400

export interface Problem { pl: string; en: string }
const numbers = (value: unknown, count: number): value is number[] => Array.isArray(value) && value.length === count && value.every((one) => Number.isFinite(one) && Math.abs(one) <= FAR)
const within = (value: unknown, [low, high]: readonly [number, number]) => Number.isFinite(value) && (value as number) >= low && (value as number) <= high

export function itemProblems(id: string, item: any): Problem[] {
  const out: Problem[] = []
  const bad = (pl: string, en: string) => { out.push({ pl, en }) }
  if (!/^[a-z0-9-]+$/.test(id)) bad("nazwa folderu może mieć tylko małe litery bez polskich znaków, cyfry i myślniki", "the id may only have lowercase letters, digits and hyphens")
  if (!item || typeof item !== "object") { bad("to nie jest przedmiot", "this is not an item"); return out }
  if (typeof item.name?.pl !== "string" || typeof item.name?.en !== "string" || !item.name.pl || !item.name.en) bad("brakuje nazwy po polsku albo po angielsku", "the Polish or English name is missing")
  if (!CATEGORIES.includes(item.category)) bad(`nieznana kategoria „${item.category}”`, `unknown category “${item.category}”`)
  if (!["wall", "floor"].includes(item.mount)) bad("mount musi być „wall” albo „floor”", "mount must be “wall” or “floor”")
  if (!numbers(item.size, 3) || item.size.some((one: number) => one <= 0 || one > 800)) bad("size to trzy wymiary w centymetrach, każdy do 800", "size is three dimensions in centimetres, each up to 800")
  if (item.icon !== undefined && !ICONS.includes(item.icon)) bad(`icon to jedno z: ${ICONS.join(", ")}`, `icon is one of: ${ICONS.join(", ")}`)
  if (item.device !== undefined && !GROUPS.includes(item.device)) bad(`device to jedno z: ${GROUPS.join(", ")}`, `device is one of: ${GROUPS.join(", ")}`)
  if (!item.author || !item.license) bad("brakuje autora albo licencji", "the author or license is missing")
  if (!Array.isArray(item.parts) || !item.parts.length) { bad("przedmiot nie ma części", "the item has no parts"); return out }
  if (item.parts.length > MAX_PARTS) bad(`${item.parts.length} części, a może być najwyżej ${MAX_PARTS}`, `${item.parts.length} parts, at most ${MAX_PARTS} are allowed`)
  const looks: Record<string, any> = item.looks && typeof item.looks === "object" ? item.looks : {}
  for (const [name, look] of Object.entries(looks)) {
    if (!/^#[0-9a-f]{6}$/i.test(look?.color ?? "")) bad(`wygląd „${name}”: kolor zapisz jak #aabbcc`, `look “${name}”: write the color as #aabbcc`)
    for (const key of ["map", "bump"]) if (look?.[key] !== undefined && !TEXTURES.includes(look[key])) bad(`wygląd „${name}”: nie ma faktury „${look[key]}”`, `look “${name}”: there is no texture “${look[key]}”`)
    for (const [key, range] of Object.entries(LOOK_LIMITS)) if (look?.[key] !== undefined && !within(look[key], range)) bad(`wygląd „${name}”: ${key} to liczba od ${range.join(" do ")}`, `look “${name}”: ${key} is a number from ${range.join(" to ")}`)
  }
  item.parts.slice(0, MAX_PARTS).forEach((part: any, i: number) => {
    const say = (pl: string, en: string) => bad(`część ${i + 1} (${part?.shape}): ${pl}`, `part ${i + 1} (${part?.shape}): ${en}`)
    const needs = Object.hasOwn(SHAPES, part?.shape) && SHAPES[part.shape]
    if (!needs) return say("nieznany kształt", "unknown shape")
    if (!numbers(part.at, 3)) say("at to trzy liczby", "at is three numbers")
    for (const [key, count] of Object.entries(needs)) {
      const value = part[key]
      const good = count === 1 ? key === "seed" ? Number.isFinite(value) : within(value, [-FAR, FAR]) : typeof count === "string" ? Array.isArray(value) && value.length >= 2 && value.length <= MANY && value.every((one) => numbers(one, Number(count))) : numbers(value, count)
      if (!good) say(`złe albo brakujące pole ${key}`, `${key} is wrong or missing`)
    }
    for (const key of ["turn", "scale"]) if (part[key] !== undefined && !numbers(part[key], 3)) say(`${key} to trzy liczby`, `${key} is three numbers`)
    for (const [key, range] of Object.entries(LIMITS)) if (part[key] !== undefined && !(part.shape === "mirror" && key === "round") && !within(part[key], range)) say(`${key} to liczba od ${range.join(" do ")}`, `${key} is a number from ${range.join(" to ")}`)
    if (part.axis !== undefined && !["x", "z"].includes(part.axis)) say("axis to „x” albo „z”", "axis is “x” or “z”")
    for (const key of ["look", "stem"]) if (part[key] ? !Object.hasOwn(looks, part[key]) : key === "look" ? !LIVE.includes(part.shape) : part.shape === "plant") say(`nie ma wyglądu „${part[key]}”`, `there is no look “${part[key]}”`)
    if (part.shape === "plate" && part.outline?.length < 3) say("obrys musi mieć co najmniej trzy narożniki", "the outline needs at least three corners")
    if (part.shape === "plant" && !["fronds", "bush"].includes(part.kind)) say("kind to „fronds” albo „bush”", "kind is “fronds” or “bush”")
    if (part.shape === "plant" && part.count > 200) say("najwyżej 200 liści", "at most 200 leaves")
  })
  return out
}

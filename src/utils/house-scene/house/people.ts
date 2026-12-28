import type { House, PersonSpec } from "./format"

export const MOST_PEOPLE = 8
export const GROWN = 16
export const DEFAULT_PEOPLE: PersonSpec[] = [
  { id: "adult_1", age: 35, figure: "broad", skin: "#c98f6e", hair: "#35241a", style: "short", beard: true, backpack: true },
  { id: "adult_2", age: 35, figure: "slim", skin: "#d8a582", hair: "#4a2a1a", style: "long" },
  { id: "child", age: 6, figure: "broad", skin: "#e0b08e", hair: "#6b4a30", style: "short" },
]
export const peopleOf = ({ people }: Pick<House, "people">): PersonSpec[] =>
  people ?? DEFAULT_PEOPLE
export const isOldHousehold = (entities: House["entities"]) => ["adult_1", "adult_2"].some((id) => { const entity = entities?.household?.[id]; return !!entity && !entity.startsWith("person.demo_") })
export function rolesOf(people: readonly PersonSpec[]) {
  const grown = people.filter(({ age }) => age >= GROWN)
  const adults = grown.length ? grown : [...people]
  return { adults, kids: people.filter((one) => !adults.includes(one)) }
}

const SIZES = [
  [2, 0.5, 2.25, 0.6, 0.78], [6, 0.62, 2, 0.66, 0.8], [12, 0.8, 1.42, 0.86, 0.9], [18, 1, 1, 1, 1],
] as const
export function bodyAt(age: number) {
  const at = Math.min(Math.max(age, SIZES[0][0]), 18)
  const next = Math.max(1, SIZES.findIndex(([years]) => years >= at))
  const [low, high] = [SIZES[next - 1]!, SIZES[next]!]
  const part = (at - low[0]) / (high[0] - low[0])
  const mix = (i: 1 | 2 | 3 | 4) => low[i] + (high[i] - low[i]) * part
  return { scale: mix(1), head: mix(2), legs: mix(3), trunk: mix(4) }
}

const COLOR = /^#[0-9a-f]{6}$/i
export const isPicture = (face: unknown): face is string => typeof face === "string" && /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/.test(face)
export function peopleProblems(people: unknown): string[] {
  if (people === undefined) return []
  if (!Array.isArray(people) || people.length > MOST_PEOPLE) return [`people to lista, na której jest najwyżej ${MOST_PEOPLE} osób`]
  const taken = new Set<string>()
  return people.flatMap((one: any) => {
    const out: string[] = []
    if (typeof one?.id !== "string" || !/^[a-z][a-z0-9_]*$/.test(one.id) || taken.has(one.id)) out.push("brakuje id albo się powtarza")
    taken.add(one?.id)
    if (!Number.isFinite(one?.age) || one.age < 0 || one.age > 120) out.push("wiek to liczba od 0 do 120")
    if (!["broad", "slim"].includes(one?.figure)) out.push("figure to broad albo slim")
    if (!["short", "long", "bald"].includes(one?.style)) out.push("style to short, long albo bald")
    for (const key of ["skin", "hair"]) if (!COLOR.test(one?.[key] ?? "")) out.push(`${key}: kolor zapisz jak #aabbcc`)
    for (const key of ["top", "pants"]) if (one?.[key] !== undefined && !COLOR.test(one[key])) out.push(`${key}: kolor zapisz jak #aabbcc`)
    if (one?.face !== undefined && !isPicture(one.face)) out.push("awatar to obrazek zapisany w pliku domu")
    return out.map((text) => `osoba ${one?.id}: ${text}`)
  })
}

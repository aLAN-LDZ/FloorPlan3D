import type { House } from "./format"

export const VERSION = 2

const STEPS: Record<number, (house: any) => any> = {
  1({ furniture, equipment: { recuperator, ...equipment } = {} as any, ...house }) {
    const old = [...(Array.isArray(furniture) ? furniture : [])]
    const room = equipment.room ?? house.levels.flatMap((level: any) => level.rooms).find((one: any) => one.kind === "garage")?.id
    if (recuperator && room) old.push({ item: "recuperator", room, at: recuperator })
    const items: any[] = []
    for (const one of old) items.push({ id: freeItemId(items, one.item), ...one })
    return { ...house, version: 2, items, equipment }
  },
}

export function freeItemId(items: readonly { id: string }[], item: string) {
  const taken = new Set(items.map(({ id }) => id))
  let id = item
  for (let i = 2; taken.has(id); i++) id = `${item}_${i}`
  return id
}
export const isNewer = (house: any) => Number.isInteger(house?.version) && house.version > VERSION
function numbers(version: unknown) {
  const [, main, beta] = String(version ?? "").match(/(\d+(?:\.\d+)*)(?:-beta\.(\d+))?/) ?? []
  if (!main) return []
  const [major = 0, minor = 0, patch = 0] = main.split(".").map(Number)
  return [major, minor, patch, beta ? Number(beta) : Infinity]
}
export function isAhead(house: any, app: unknown) {
  const [saved, mine] = [numbers(house?.app), numbers(app)]
  const i = [0, 1, 2, 3].find((one) => (saved[one] ?? 0) !== (mine[one] ?? 0))
  return mine.length > 0 && i !== undefined && (saved[i] ?? 0) > (mine[i] ?? 0)
}
const isWhole = (one: any) => Array.isArray(one?.levels) && one.levels.some((level: any) => level?.id === "ground")
  && one.levels.every((level: any) => ["walls", "openings", "rooms"].every((key) => Array.isArray(level?.[key])))
  && ["heights", "outside", "equipment"].every((key) => one[key] && typeof one[key] === "object")

export function upgrade(house: unknown): House | null {
  if (!isWhole(house) || isNewer(house)) return null
  let one = house as any
  while (one.version !== VERSION) {
    const step = STEPS[one.version]
    if (!step) return null
    one = step(one)
  }
  if (one.bubbles) {
    const { bubbles, ...rest } = one
    one = { ...rest, buttons: rest.buttons ?? bubbles }
  }
  return one as House
}

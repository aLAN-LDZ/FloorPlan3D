import type { Point } from "./format"

type Readings = Record<string, number>
interface Place { id: string; middle: Point }

export function spreadTemperatures(own: Readings, spaces: Place[][], chosen: Record<string, string | undefined> = {}): Readings {
  const nearest = new Map(spaces.flatMap((space) => space.map(({ id, middle: [x, z] }) => {
    const [first] = space.filter((one) => own[one.id] !== undefined).sort((a, b) => Math.hypot(a.middle[0] - x, a.middle[1] - z) - Math.hypot(b.middle[0] - x, b.middle[1] - z))
    return [id, own[id] ?? (first && own[first.id])] as const
  })))
  const valueIn = (id: string, seen: string[] = []): number | undefined => {
    const from = chosen[id]
    return (from && from !== id && !seen.includes(from) ? valueIn(from, [...seen, id]) : undefined) ?? nearest.get(id)
  }
  return Object.fromEntries([...nearest.keys()].flatMap((id) => {
    const value = valueIn(id)
    return value === undefined ? [] : [[id, value]]
  }))
}

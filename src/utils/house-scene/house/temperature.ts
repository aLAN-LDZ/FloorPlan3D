import type { Point } from "./format"

type Readings = Record<string, number>
interface Place { id: string; middle: Point }

export function spreadTemperatures(own: Readings, spaces: Place[][], chosen: Record<string, string | undefined> = {}): { values: Readings; shown: string[] } {
  const nearest = new Map(spaces.flatMap((space) => space.map(({ id, middle: [x, z] }) => {
    const [first] = space.filter((one) => own[one.id] !== undefined).sort((a, b) => Math.hypot(a.middle[0] - x, a.middle[1] - z) - Math.hypot(b.middle[0] - x, b.middle[1] - z))
    return [id, own[id] === undefined ? first?.id : id] as const
  })))
  const sourceOf = (id: string, seen: string[] = []): string | undefined => {
    const from = chosen[id]
    return (from && from !== id && !seen.includes(from) ? sourceOf(from, [...seen, id]) : undefined) ?? nearest.get(id)
  }
  const sources = new Map([...nearest.keys()].flatMap((id) => {
    const source = sourceOf(id)
    return source === undefined ? [] : [[id, source] as const]
  }))
  return {
    values: Object.fromEntries([...sources].map(([id, source]) => [id, own[source]!])),
    shown: spaces.flatMap((space) => {
      const warm = space.map(({ id }) => id).filter((id) => sources.has(id))
      return [...new Set(warm.map((id) => sources.get(id)!))].map((source) => (sources.get(source) === source && warm.includes(source) ? source : warm.find((id) => sources.get(id) === source)!))
    }),
  }
}

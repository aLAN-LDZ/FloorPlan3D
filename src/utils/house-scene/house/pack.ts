import type { House } from "./format"
import type { Item } from "./item"

export function pack(house: House, find: (id: string) => Item | undefined): House {
  const used = new Set((house.items ?? []).map(({ item }) => item))
  const library = Object.fromEntries([...used].sort().flatMap((id) => {
    const item = find(id) ?? house.library?.[id]
    return item ? [[id, item]] : []
  }))
  return { ...house, library }
}

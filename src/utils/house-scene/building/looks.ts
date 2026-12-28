import type { createFinishes } from "./finishes"
import type { Surface } from "./interior"

export function createLooks(surface: Surface, finishes: ReturnType<typeof createFinishes>) {
  const of = (color: number, extra: Parameters<Surface>[1] = {}, tile?: number) => ({ material: surface(color, extra), cap: color, tile })
  return {
    veneer: { material: surface(0xffffff, { map: finishes.veneer, roughness: 0.5, bumpMap: finishes.veneer, bumpScale: 0.5 }), tile: 130, cap: 0x877158 },
    greige: of(0xb9ae9d, { roughness: 0.6 }), cream: of(0xe4dccf, { roughness: 0.45 }), graphite: of(0x353b42, { roughness: 0.5 }),
    black: of(0x17191c, { roughness: 0.45 }), bronze: of(0x4b3526, { roughness: 0.3, metalness: 0.6 }),
  }
}
export type Looks = ReturnType<typeof createLooks>

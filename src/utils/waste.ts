export const WASTE = {
  bio: { name: "bio", color: 0x7a4a24 },
  zmieszane: { name: "zmieszane", color: 0x202226 },
  papier: { name: "papier", color: 0x1f63c4 },
  plastik: { name: "plastik", color: 0xf2c200 },
  szklo: { name: "szkło", color: 0x2a8c3f },
} as const
export type WasteKind = keyof typeof WASTE
export const WASTE_KINDS = Object.keys(WASTE) as WasteKind[]
export interface WastePickup { kind: WasteKind; day: string }

const TURN_HOUR = 15
export const dayOf = (date: Date) => date.toLocaleDateString("sv-SE")

export function wasteOut(pickups: readonly WastePickup[], now: Date): { kinds: WasteKind[]; tomorrow: boolean } {
  const tomorrow = now.getHours() >= TURN_HOUR
  const day = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(tomorrow)))
  return { kinds: WASTE_KINDS.filter((kind) => pickups.some((one) => one.kind === kind && one.day === day)), tomorrow }
}

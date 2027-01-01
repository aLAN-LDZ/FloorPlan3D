import { buttonsOf } from "../src/utils/house-scene/building/plan"
import { SCREEN_KEYS } from "../src/utils/house-scene/house/adopt"
import { peopleOf } from "../src/utils/house-scene/house/people"
import type { House } from "../src/utils/house-scene/house/format"
import type { CardConfig, ScreenConfig } from "./types"

export function settingsOf(house: House, screen: ScreenConfig): CardConfig {
  const buttons = buttonsOf(house)
  const lights: Record<string, string[]> = {}
  for (const { entity, lamp, room } of buttons) {
    const where = typeof lamp === "string" ? lamp : lamp || entity?.startsWith("light.") ? room : undefined
    if (entity && where) (lights[where] ??= []).push(entity)
  }
  const own = Object.fromEntries(Object.entries(screen).filter(([key]) => (SCREEN_KEYS as readonly string[]).includes(key)))
  return { ...own, ...house.entities, lights, buttons, items: house.items ?? [], people: peopleOf(house), vacuum: house.vacuum }
}

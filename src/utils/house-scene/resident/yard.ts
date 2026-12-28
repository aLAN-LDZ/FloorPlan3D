import type { Stage } from "../stage"
import type { Yard } from "../types"

const DAY_MS = 86_400_000
export const LASTS = { mow: 7 * DAY_MS, rake: 3 * DAY_MS, snowman: 5 * DAY_MS }

export type YardMemory = ReturnType<typeof createYardMemory>
export function createYardMemory(stage: Stage) {
  const { options } = stage

  const doneAt: Yard["done"] = { ...options.yard?.done }
  const ageOf = (chore: keyof typeof LASTS) => (Date.now() - (doneAt[chore] ?? -Infinity)) / LASTS[chore]
  const lasts = (chore: keyof typeof LASTS) => ageOf(chore) < 1

  return { lasts, ageOf, doneAt }
}

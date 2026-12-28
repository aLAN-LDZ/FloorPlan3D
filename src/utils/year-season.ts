export type Season = "spring" | "summer" | "autumn" | "winter"

export const seasonOf = (date: Date): Season =>
  (["winter", "spring", "summer", "autumn"] as const)[Math.floor(((date.getMonth() + 1) % 12) / 3)]!

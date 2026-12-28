export interface NewYearShow { strength: number; year?: number }

export function newYearShow(date: Date): NewYearShow | null {
  const [month, day, hour] = [date.getMonth(), date.getDate(), date.getHours() + date.getMinutes() / 60]
  if (month === 11 && day === 31 && hour >= 17) return { strength: hour >= 22 ? 0.3 : 0.12 }
  if (month === 0 && day === 1 && hour < 2) return { strength: hour < 0.4 ? 1 : hour < 1 ? 0.4 : 0.12, year: date.getFullYear() }
  return null
}

export const nearestNewYear = (date: Date) => new Date(date.getTime() + 183 * 86_400_000).getFullYear()

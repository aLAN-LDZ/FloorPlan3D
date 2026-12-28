export type Hours = (number | null)[]

const MAX_GAP_S = 300

const seconds = (time: string) => {
  const [h = 0, m = 0, s = 0] = time.split(":").map(Number)
  return h * 3600 + m * 60 + s
}
const hourOf = (time: string) => Math.floor(seconds(time) / 3600)
export const emptyDay = (): Hours => Array.from({ length: 24 }, () => null)

export const lastHour = (times: string[]) => (times.length ? hourOf(times.at(-1)!) : null)

export function energyByHour(times: string[], watts: number[]) {
  const [plus, minus] = [emptyDay(), emptyDay()]
  times.forEach((time, i) => {
    const h = hourOf(time)
    if (!(h >= 0 && h < 24)) return
    plus[h] ??= 0
    minus[h] ??= 0
    const gap = i ? seconds(time) - seconds(times[i - 1]!) : 0
    if (gap <= 0 || gap > MAX_GAP_S) return
    const kwh = (watts[i] ?? 0) * gap / 3_600_000
    if (kwh > 0) plus[h]! += kwh
    else minus[h]! -= kwh
  })
  return { plus, minus }
}

export function lastByHour(times: string[], values: number[]) {
  const day = emptyDay()
  times.forEach((time, i) => {
    const h = hourOf(time)
    if (h >= 0 && h < 24 && values[i]) day[h] = values[i]!
  })
  return day
}

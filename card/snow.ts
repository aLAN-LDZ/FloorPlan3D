import type { CardConfig, Hass } from "./types"

const HOUR_MS = 3_600_000
const THAW_MS = 48 * HOUR_MS
const PAST_MS = 10 * 24 * HOUR_MS
const EVERY_MS = 30 * 60_000
const PATIENCE_MS = 6000
const SNOWY = /^snowy/

export interface Snow { lying: boolean; laidAt: number | null; snowedAt: number | null; warm: number; checkedAt: number }
interface Row { s: string; lu: number; a?: Record<string, any> }
type Step<T> = { at: number; value: T | null }

export function follow(before: Snow, conditions: Step<string>[], temperatures: Step<number>[], until: number): Snow {
  const now = { ...before }
  const from = before.checkedAt
  const moments = [...new Set([from, ...[...conditions, ...temperatures].map(({ at }) => at).filter((at) => at > from && at < until)])].sort((a, b) => a - b)
  let [c, t] = [-1, -1]
  moments.forEach((at, i) => {
    while (c + 1 < conditions.length && conditions[c + 1]!.at <= at) c++
    while (t + 1 < temperatures.length && temperatures[t + 1]!.at <= at) t++
    const end = moments[i + 1] ?? until
    if (SNOWY.test(conditions[c]?.value ?? "")) {
      if (!now.lying) now.laidAt = at
      Object.assign(now, { lying: true, snowedAt: end, warm: 0 })
    } else if ((temperatures[t]?.value ?? 0) > 0) {
      now.warm += end - at
      if (now.warm >= THAW_MS) now.lying = false
    }
  })
  return { ...now, checkedAt: until }
}

export const outdoorId = ({ temperatures }: CardConfig) => [temperatures?.na_dworze].flat()[0]

export function createSnow(hass: () => Hass, config: CardConfig, remember: boolean) {
  const key = `floorplan3d.snow.v1.${config.weather}`
  const celsius = (value: unknown, unit: string | undefined) => {
    const degrees = Number.parseFloat(String(value))
    return Number.isFinite(degrees) ? (unit?.includes("F") ? (degrees - 32) / 1.8 : degrees) : null
  }
  function recall(): Snow {
    const oldest = Date.now() - PAST_MS
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? "null") as Snow | null
      if (remember && kept?.checkedAt) return { ...kept, checkedAt: Math.min(Math.max(kept.checkedAt, oldest), Date.now()) }
    } catch {}
    return { lying: true, laidAt: null, snowedAt: null, warm: 0, checkedAt: oldest }
  }
  let snow = recall()
  let askedAt = 0
  let pending: Promise<void> | null = null

  const rowsOf = async (id: string, plain: boolean, until: number) => (await hass().callWS<Record<string, Row[]>>({
    type: "history/history_during_period", start_time: new Date(snow.checkedAt).toISOString(), end_time: new Date(until).toISOString(),
    entity_ids: [id], minimal_response: plain, no_attributes: plain, significant_changes_only: false,
  }))[id] ?? []
  async function check() {
    const until = Date.now()
    askedAt = until
    const { weather } = config
    const sensor = outdoorId(config)
    const [sky, air] = await Promise.all([rowsOf(weather!, false, until), sensor ? rowsOf(sensor, true, until) : []])
    if (!sky.length) return
    const temperatures = sensor
      ? air.map(({ s, lu }) => ({ at: lu * 1000, value: celsius(s, hass().states[sensor]?.attributes.unit_of_measurement) }))
      : sky.map(({ a, lu }) => ({ at: lu * 1000, value: celsius(a?.temperature, a?.temperature_unit) }))
    snow = follow(snow, sky.map(({ s, lu }) => ({ at: lu * 1000, value: s })), temperatures, until)
    if (remember) try { localStorage.setItem(key, JSON.stringify(snow)) } catch {}
  }
  return async (): Promise<Snow | null> => {
    if (!config.weather) return null
    if (Date.now() - askedAt > EVERY_MS) pending ??= check().catch(() => {}).finally(() => { pending = null })
    if (pending) await Promise.race([pending, new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))])
    if (!SNOWY.test(hass().states[config.weather]?.state ?? "")) return snow
    const now = Date.now()
    return { ...snow, lying: true, laidAt: snow.lying ? snow.laidAt : now, snowedAt: now, warm: 0 }
  }
}

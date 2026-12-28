import type { CardConfig, Hass, HassState } from "./types"

interface Row { s: string; lu: number }
interface Draw { at: number; litres: number }
export interface WaterNow {
  today: number | null
  flowing: boolean
  minutes: number
}
export interface WaterDay { today: (number | null)[]; yesterday: number[]; last: number | null; yesterdaySoFar: number }

const HISTORY_MS = 5 * 60_000
const RETRY_MS = 60_000
const PATIENCE_MS = 700
const FRESH_MS = 7 * 60_000
const LITRES: Record<string, number> = { "m³": 1000, m3: 1000, L: 1, l: 1, "ft³": 28.3168, gal: 3.78541 }

export function drawsOf(rows: readonly Row[], scale: number): Draw[] {
  let before: number | null = null
  return rows.flatMap(({ s, lu }) => {
    const now = Number.parseFloat(s)
    if (!Number.isFinite(now)) return []
    const grown: number = before === null ? 0 : now < before ? now : now - before
    before = now
    return grown > 0 ? [{ at: lu * 1000, litres: grown * scale }] : []
  })
}
const midnight = (ms: number, days = 0) => {
  const day = new Date(ms)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days).getTime()
}
const sum = (draws: readonly Draw[], from: number, to: number) => draws.reduce((all, one) => (one.at >= from && one.at <= to ? all + one.litres : all), 0)

export function waterAt(draws: readonly Draw[], ms: number): WaterNow {
  const i = draws.findLastIndex(({ at }) => at <= ms)
  const flowing = i >= 0 && ms - draws[i]!.at < FRESH_MS
  let first = i
  while (flowing && first > 0 && draws[first]!.at - draws[first - 1]!.at < FRESH_MS) first--
  return { today: sum(draws, midnight(ms), ms), flowing, minutes: flowing ? (ms - draws[first]!.at) / 60_000 : 0 }
}
export function waterDay(draws: readonly Draw[], now: number): WaterDay {
  const hours = (days: number) => Array.from({ length: 24 }, (_, h) => {
    const from = new Date(midnight(now, days)).setHours(h, 0, 0, 0)
    return from > now ? null : sum(draws, from, from + 3_600_000 - 1)
  })
  const yesterday = midnight(now, -1)
  return { today: hours(0), yesterday: hours(-1).map(Number), last: draws.at(-1)?.at ?? null, yesterdaySoFar: sum(draws, yesterday, yesterday + now - midnight(now)) }
}

export function createWater(hass: () => Hass, config: CardConfig) {
  let rows: Row[] = []
  let loadedAt = -Infinity
  let triedAt = -Infinity
  let day = 0
  let pending: Promise<void> | null = null
  const meter = (): HassState | undefined => hass().states[config.water_meter ?? ""]
  const known = () => Number.isFinite(Number.parseFloat(meter()?.state ?? ""))

  async function load() {
    const [now, id] = [Date.now(), config.water_meter!]
    const found = await hass().callWS<Record<string, Row[]>>({
      type: "history/history_during_period", start_time: new Date(midnight(now, -1)).toISOString(), end_time: new Date(now).toISOString(),
      entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false,
    })
    rows = found[id] ?? []
    loadedAt = now
    day = midnight(now)
  }
  async function draws(): Promise<Draw[]> {
    const stale = Date.now() - loadedAt > HISTORY_MS || day !== midnight(Date.now())
    if (stale && !pending && Date.now() - triedAt > RETRY_MS) {
      triedAt = Date.now()
      pending = load().catch(() => {}).finally(() => { pending = null })
    }
    await pending
    if (loadedAt === -Infinity) throw new Error("Nie ma historii licznika wody")
    const one = meter()
    if (one && known() && one.state !== rows.at(-1)?.s) rows.push({ s: one.state, lu: Date.parse(one.last_updated) / 1000 })
    return drawsOf(rows, LITRES[one?.attributes.unit_of_measurement] ?? 1000)
  }
  return {
    async now(): Promise<WaterNow | null> {
      if (!config.water_meter) return null
      const all = known() ? await Promise.race([draws().catch(() => null), new Promise<null>((done) => setTimeout(done, PATIENCE_MS, null))]) : null
      return all ? waterAt(all, Date.now()) : { today: null, flowing: false, minutes: 0 }
    },
    async day() { return waterDay(await draws(), Date.now()) },
    draws,
  }
}

import { PLACE_IDS, presenceIds } from "./rooms"
import type { CardConfig, Hass } from "./types"

interface Row { s: string; lu: number }
type Span = [from: number, to: number]

const SAME_VISIT_MS = 3 * 60_000

function seenBy(rows: readonly Row[], from: number, to: number): Span[] {
  return rows.flatMap(({ s, lu }, i): Span[] => {
    const span: Span = [Math.max(lu * 1000, from), Math.min((rows[i + 1]?.lu ?? Infinity) * 1000, to)]
    return s === "on" && span[1] > span[0] ? [span] : []
  })
}
export function visitsOf(sensors: readonly (readonly Row[])[], from: number, to: number): number {
  let [visits, until] = [0, -Infinity]
  for (const [start, end] of sensors.flatMap((rows) => seenBy(rows, from, to)).sort((a, b) => a[0] - b[0])) {
    if (start - until > SAME_VISIT_MS) visits++
    until = Math.max(until, end)
  }
  return visits
}

export type Visits = (from: number, until: number) => Record<string, number>
export function createTraffic(hass: () => Hass, config: CardConfig) {
  /** Historia od `from` do teraz, wczytana raz: z niej liczy się ruch w dowolnym oknie, także dla chwili z wehikułu czasu. */
  async function visits(from: number): Promise<Visits> {
    const places = PLACE_IDS.map((id) => ({ id, sensors: presenceIds(config, id) })).filter(({ sensors }) => sensors.length)
    const to = Date.now()
    const rows = await hass().callWS<Record<string, Row[]>>({
      type: "history/history_during_period", start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(),
      entity_ids: [...new Set(places.flatMap(({ sensors }) => sensors))], minimal_response: true, no_attributes: true, significant_changes_only: false,
    })
    const found = places.filter(({ sensors }) => sensors.some((id) => rows[id]?.length))
    if (!found.length) throw new Error("Home Assistant nie ma historii czujników obecności")
    return (since, until) => Object.fromEntries(found.map(({ id, sensors }) => [id, visitsOf(sensors.map((one) => rows[one] ?? []), Math.max(since, from), Math.min(until, to))]))
  }
  return { visits, traffic: async (from: number) => (await visits(from))(from, Date.now()) }
}

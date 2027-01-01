import type { Hass } from "./types"

/** Ile po zdarzeniu z encji `event` ktoś jeszcze „jest”: takie encje mówią tylko, kiedy i co wykryły, a nigdy, że już po wszystkim. */
export const HOLD_MS = 30_000
/** W wehikule czasu doba mija w niecałą minutę, więc wykrycie musi trwać dłużej, żeby było je widać. */
export const PAST_HOLD_MS = 15 * 60_000

export interface Sighting { at: number; kind?: string }
export interface EventRow { s: string; lu: number; a?: Record<string, any> }

export const isEvent = (id: string) => id.startsWith("event.")
const kindOf = (attributes: Record<string, any> | undefined) => (typeof attributes?.event_type === "string" ? { kind: attributes.event_type } : {})
export const wantedKind = (kinds: readonly string[] | undefined, { kind }: Sighting) => !kinds?.length || (!!kind && kinds.includes(kind))

/**
 * Wykrycia z historii. Liczy się godzina ze stanu, nie z wiersza: po restarcie i na początku historii wraca stare zdarzenie.
 */
export function sightingsOf(rows: readonly EventRow[]): Sighting[] {
  const found = new Map<number, Sighting>()
  for (const { s, a } of rows) {
    const at = Date.parse(s)
    if (at) found.set(at, { at, ...kindOf(a) })
  }
  return [...found.values()].sort((a, b) => a.at - b.at)
}

/** Te same wykrycia jako włączenia i wyłączenia zwykłego czujnika. */
export const asMotion = (rows: readonly EventRow[], kinds?: readonly string[]) => sightingsOf(rows).filter((one) => wantedKind(kinds, one)).flatMap(({ at }, i, all) => {
  const end = at + HOLD_MS
  return [{ s: "on", lu: at / 1000 }, ...(all[i + 1] && all[i + 1]!.at <= end ? [] : [{ s: "off", lu: end / 1000 }])]
})

/** Ostatnie wykrycia na żywo. Encja pamięta tylko jedno, a zaraz po aucie przychodzi jego tablica, więc karta pamięta je sama. */
export function createSightings(hass: () => Hass, now = Date.now) {
  const seen = new Map<string, Sighting[]>()
  return (id: string): Sighting[] => {
    const one = hass().states[id]
    const at = Date.parse(one?.state ?? "")
    const recent = (seen.get(id) ?? []).filter((old) => now() - old.at < HOLD_MS)
    if (at && now() - at < HOLD_MS && !recent.some((old) => old.at === at)) recent.push({ at, ...kindOf(one!.attributes) })
    seen.set(id, recent)
    return recent
  }
}

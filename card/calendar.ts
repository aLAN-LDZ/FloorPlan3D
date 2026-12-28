import type { CalendarEvent } from "../src/utils/agenda"
import { dayOf, WASTE_KINDS, type WasteKind, type WastePickup } from "../src/utils/waste"
import type { CardConfig, Hass, HassState } from "./types"

export const WASTE_DOMAINS = ["sensor", "calendar", "input_datetime"]
export const wasteKey = (kind: WasteKind) => `waste_${kind}` as const
const calendarsOf = (config: CardConfig) => [config.calendars ?? []].flat().filter(Boolean)
export const calendarEntities = (config: CardConfig) => [...calendarsOf(config), ...WASTE_KINDS.flatMap((kind) => config[wasteKey(kind)] || [])]

const WORDS: Record<WasteKind, RegExp> = {
  bio: /\bbio|kuchenn|zielone\b|organic|brazow/,
  zmieszane: /zmiesz|resztk|niesegreg|czarn|residual/,
  papier: /papier|makulatur|karton|niebiesk|paper/,
  plastik: /plasti|tworzyw|metal|zolt/,
  szklo: /szkl|zielon(y|a|ego|ym)\b|glass/,
}
const plain = (text: string) => text.toLowerCase().replaceAll("ł", "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
const ABOUT_WASTE = /smiec|odpad|wywoz|odbior|kubel|kubl|kosz\b|kosze|pojemnik|work(i|ow)|worek|segreg|opakowan/
const FILLER = /^(i|oraz|a|z|sztuczne|sztucznych)$/
export function kindsIn(text: string) {
  const words = plain(text).split(/[^a-z]+/).filter(Boolean)
  const kinds = WASTE_KINDS.filter((kind) => WORDS[kind].test(words.join(" ")))
  const only = words.every((word) => FILLER.test(word) || WASTE_KINDS.some((kind) => WORDS[kind].test(word)))
  return only || ABOUT_WASTE.test(words.join(" ")) ? kinds : []
}

export function dayFrom(one: HassState | undefined, now: Date): string | null {
  if (!one) return null
  const text = plain(one.state).trim()
  const ahead = (days: number) => (days >= 0 && days < 400 ? dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)) : null)
  const iso = /\d{4}-\d{2}-\d{2}(t\S+)?/.exec(text)
  if (iso) return iso[1] ? dayOf(new Date(iso[0].toUpperCase())) : iso[0]
  const local = /\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/.exec(text)
  if (local) return `${local[3]}-${local[2]!.padStart(2, "0")}-${local[1]!.padStart(2, "0")}`
  if (typeof one.attributes.daysTo === "number") return ahead(one.attributes.daysTo)
  if (/pojutrze/.test(text)) return ahead(2)
  if (/jutro|tomorrow/.test(text)) return ahead(1)
  if (/dzis|today/.test(text)) return ahead(0)
  const days = /^(\d+)(\.0+)?$/.exec(text) ?? /(\d+)\s*(d\b|dni|dzien|day)/.exec(text)
  return days ? ahead(Number(days[1])) : null
}

interface HassEvent { start: string; end: string; summary?: string; description?: string }
export interface CalendarNews { waste: WastePickup[]; events: CalendarEvent[] }
export function createCalendar(hass: () => Hass, config: CardConfig) {
  const kept = new Map<string, HassEvent[]>()
  async function eventsOf(id: string) {
    try {
      const from = new Date(new Date().setHours(0, 0, 0, 0))
      const { response } = await hass().callWS<{ response: Record<string, { events: HassEvent[] }> }>({
        type: "call_service", domain: "calendar", service: "get_events", target: { entity_id: id }, return_response: true,
        service_data: { start_date_time: from.toISOString(), end_date_time: new Date(from.getTime() + 4 * 86_400_000).toISOString() },
      })
      kept.set(id, response[id]?.events ?? [])
    } catch (e) { console.warn("FloorPlan3D: kalendarz nie odpowiada", id, e) }
    return kept.get(id) ?? []
  }
  const dayOfEvent = ({ start }: HassEvent) => (start.length === 10 ? start : dayOf(new Date(start)))
  return async (): Promise<CalendarNews> => {
    const now = new Date()
    const events: CalendarEvent[] = []
    const shared = calendarsOf(config).map(async (id) => (await eventsOf(id)).flatMap((one) => {
      const [title, about] = [one.summary ?? "", one.description ?? ""]
      const named = kindsIn(title)
      const kinds = named.length || !ABOUT_WASTE.test(plain(title)) ? named : kindsIn(`odpady ${about}`)
      if (!kinds.length && title) events.push({ title, start: one.start, end: one.end })
      return kinds.map((kind) => ({ kind, day: dayOfEvent(one) }))
    }))
    const own = WASTE_KINDS.map(async (kind) => {
      const id = config[wasteKey(kind)]
      if (!id) return []
      if (id.startsWith("calendar.")) return (await eventsOf(id)).map((one) => ({ kind, day: dayOfEvent(one) }))
      const day = dayFrom(hass().states[id], now)
      return day ? [{ kind, day }] : []
    })
    return { waste: (await Promise.all([...shared, ...own])).flat(), events }
  }
}

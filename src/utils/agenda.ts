import { dayOf } from "./waste"

export interface CalendarEvent { title: string; start: string; end: string }
export interface AgendaLine { title: string; when: string; tomorrow: boolean }

const MOST = 3

export function agenda(events: readonly CalendarEvent[], now: Date): AgendaLine[] {
  const today = dayOf(now)
  const next = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))
  const seen = new Set<string>()
  return events.flatMap(({ title, start, end }) => {
    const allDay = start.length === 10
    if (allDay ? end <= today : new Date(end) <= now) return []
    const first = allDay ? start : dayOf(new Date(start))
    const day = first < today ? today : first
    if (day !== today && day !== next) return []
    const when = allDay || first < today ? "" : new Date(start).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })
    return [{ title, when, tomorrow: day === next }]
  }).sort((a, b) => Number(a.tomorrow) - Number(b.tomorrow) || a.when.localeCompare(b.when))
    .filter((one) => !seen.has(JSON.stringify(one)) && seen.add(JSON.stringify(one))).slice(0, MOST)
}

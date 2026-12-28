import { host } from "../../app/shims"
import type { CalendarNews } from "../../card/calendar"
import { agenda } from "~/utils/agenda"
import { wasteOut, type WasteKind } from "~/utils/waste"

const EVERY_MS = 15 * 60_000

export function useCalendar(now: Ref<Date>, pretended: () => readonly WasteKind[] | undefined) {
  const news = shallowRef<CalendarNews>({ waste: [], events: [] })
  let timer: ReturnType<typeof setInterval> | undefined
  async function load() {
    try { if (host) news.value = await host.calendar() } catch {}
  }
  onMounted(() => {
    load()
    timer = setInterval(load, EVERY_MS)
    if (host) host.calendarChanged = load
  })
  onBeforeUnmount(() => {
    clearInterval(timer)
    if (host) host.calendarChanged = undefined
  })
  const waste = computed(() => {
    const real = wasteOut(news.value.waste, now.value)
    const kinds = pretended()
    return kinds ? { kinds, tomorrow: true } : real
  })
  return { waste, plans: computed(() => agenda(news.value.events, now.value)) }
}

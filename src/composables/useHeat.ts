import { host } from "../../app/shims"

export type HeatSpan = "today" | "day" | "week"
const DAY_MS = 24 * 3_600_000
const since = (span: HeatSpan, until: number) => (span === "today" ? new Date(until).setHours(0, 0, 0, 0) : until - (span === "day" ? 1 : 7) * DAY_MS)

const REFRESH_MS = 5 * 60_000
type Visits = (from: number, until: number) => Record<string, number>

/**
 * Mapa ruchu. `then` = chwila z wehikułu czasu: okno kończy się na niej, nie na teraz.
 * `apart` = miejsca liczone osobno (kamery na zewnątrz), żeby ruchliwy podjazd nie gasił pokoi.
 */
export function useHeat(then: () => number | null = () => null, apart: (id: string) => boolean = () => false) {
  const span = ref<HeatSpan>("day")
  const visits = shallowRef<Visits | null>(null)
  const loaded = ref(0)
  const loading = ref(false)
  const problem = ref("")
  let timer: ReturnType<typeof setInterval> | undefined
  let turn = 0

  async function load() {
    if (!host) return
    const mine = ++turn
    loading.value = true
    try {
      const now = Date.now()
      const from = since(span.value, then() === null ? now : now - DAY_MS)
      const found = host.visits ? await host.visits(from) : await host.traffic(from).then((all): Visits => () => all)
      if (mine !== turn) return
      loaded.value = now
      visits.value = found
      problem.value = ""
    } catch {
      if (mine !== turn) return
      problem.value = "Nie udało się wczytać historii czujników obecności"
      setTimeout(() => { problem.value = "" }, 5000)
    } finally {
      if (mine === turn) loading.value = false
    }
  }
  function show(wanted: HeatSpan = span.value) {
    span.value = wanted
    clearInterval(timer)
    timer = setInterval(load, REFRESH_MS)
    return load()
  }
  function hide() {
    turn++
    clearInterval(timer)
    loading.value = false
    visits.value = null
  }
  onBeforeUnmount(hide)

  const traffic = computed<Record<string, number> | null>((before) => {
    if (!visits.value) return null
    const until = then() ?? loaded.value
    const found = visits.value(since(span.value, until), until)
    return before && JSON.stringify(before) === JSON.stringify(found) ? before : found
  })
  const heat = computed(() => {
    if (!traffic.value) return null
    const all = Object.entries(traffic.value)
    const most = (outdoors: boolean) => Math.max(...all.filter(([id]) => apart(id) === outdoors).map(([, count]) => count), 1)
    const [inside, outside] = [most(false), most(true)]
    return Object.fromEntries(all.map(([id, count]) => [id, Math.sqrt(count / (apart(id) ? outside : inside))]))
  })
  return { span, traffic, heat, loading, problem, show, hide, reload: load }
}

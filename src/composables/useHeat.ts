import { host } from "../../app/shims"

export type HeatSpan = "today" | "day" | "week"
const DAY_MS = 24 * 3_600_000
const since = (span: HeatSpan) => (span === "today" ? new Date().setHours(0, 0, 0, 0) : Date.now() - (span === "day" ? 1 : 7) * DAY_MS)

const REFRESH_MS = 5 * 60_000

export function useHeat() {
  const span = ref<HeatSpan>("day")
  const traffic = shallowRef<Record<string, number> | null>(null)
  const loading = ref(false)
  const problem = ref("")
  let timer: ReturnType<typeof setInterval> | undefined
  let turn = 0

  async function load() {
    if (!host) return
    const mine = ++turn
    loading.value = true
    try {
      const found = await host.traffic(since(span.value))
      if (mine !== turn) return
      traffic.value = found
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
    traffic.value = null
  }
  onBeforeUnmount(hide)

  const heat = computed(() => {
    if (!traffic.value) return null
    const most = Math.max(...Object.values(traffic.value), 1)
    return Object.fromEntries(Object.entries(traffic.value).map(([id, visits]) => [id, Math.sqrt(visits / most)]))
  })
  return { span, traffic, heat, loading, problem, show, hide }
}

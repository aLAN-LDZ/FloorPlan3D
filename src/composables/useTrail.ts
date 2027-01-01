import type { TrailRun, TrailView } from "../../card/types"
import { host } from "../../app/shims"

export type TrailKind = "all" | "vacuum" | "mop"
const LIVE_MS = 15_000
const PROBLEM_MS = 6000
const TRIES = 3

export function useTrail() {
  const runs = shallowRef<TrailRun[]>([])
  const run = shallowRef<TrailRun | null>(null)
  const view = shallowRef<TrailView | null>(null)
  const kind = ref<TrailKind>("all")
  const loading = ref(false)
  const problem = ref("")
  let timer: ReturnType<typeof setInterval> | undefined
  let fade: ReturnType<typeof setTimeout> | undefined
  let turn = 0
  let asking = false

  function fail(text: string) {
    problem.value = text
    clearTimeout(fade)
    fade = setTimeout(() => { problem.value = "" }, PROBLEM_MS)
  }
  async function load(wanted: TrailRun, quiet = false) {
    if (!host || (quiet && asking)) return false
    const mine = ++turn
    asking = true
    if (!quiet) loading.value = true
    try {
      const found = await host.trail(wanted.id)
      if (mine !== turn) return false
      view.value = found
      run.value = wanted
      clearInterval(timer)
      if (wanted.busy) timer = setInterval(() => load(wanted, true), LIVE_MS)
      return true
    } catch (error) {
      if (mine === turn && !quiet) {
        runs.value = runs.value.filter(({ id }) => id !== wanted.id)
        fail((error as Partial<Error> | null)?.message || "Nie udało się wczytać trasy odkurzacza")
      }
      return false
    } finally {
      if (mine === turn) loading.value = asking = false
    }
  }
  async function show() {
    runs.value = host?.trails() ?? []
    const mine = turn
    for (const [i, one] of runs.value.slice(0, TRIES).entries()) {
      if (turn !== mine + i) return
      if (await load(one)) {
        problem.value = ""
        return
      }
    }
  }
  const place = computed(() => runs.value.findIndex(({ id }) => id === run.value?.id))
  const [older, newer] = [computed(() => runs.value[place.value + 1]), computed(() => runs.value[place.value - 1])]
  function hide() {
    turn++
    clearInterval(timer)
    loading.value = asking = false
    view.value = run.value = null
  }
  onBeforeUnmount(() => {
    hide()
    clearTimeout(fade)
  })
  const trail = computed(() => view.value && { level: view.value.level, tracks: view.value.tracks, kind: kind.value })
  return { run, view, trail, kind, loading, problem, older, newer, load, show, hide }
}

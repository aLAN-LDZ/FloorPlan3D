import type { TrailRun, TrailView } from "../../card/types"
import { host } from "../../app/shims"

export type TrailKind = "all" | "vacuum" | "mop"
const LIVE_MS = 15_000
const PROBLEM_MS = 6000
const TRIES = 3

const NEAR_MS = 10 * 60_000
const STEPS = 400
type Points = TrailView["tracks"][number]["points"]
const far = (points: Points) => points.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - points[i]![0], z - points[i]![1]), 0)
/** Początek trasy: tyle, ile robot przejechał do `share` całej drogi. */
export function cutTracks(tracks: TrailView["tracks"], share: number) {
  let left = tracks.reduce((sum, { points }) => sum + far(points), 0) * share
  const shown: { kind: TrailView["tracks"][number]["kind"]; points: (readonly [number, number])[] }[] = []
  for (const { kind, points } of tracks) {
    if (left <= 0 || !points.length) break
    const kept = [points[0]!]
    for (const [i, [x, z]] of points.slice(1).entries()) {
      const [fromX, fromZ] = points[i]!
      const step = Math.hypot(x - fromX, z - fromZ)
      if (step >= left) { kept.push([fromX + (x - fromX) * (left / (step || 1)), fromZ + (z - fromZ) * (left / (step || 1))]); left = 0; break }
      kept.push([x, z])
      left -= step
    }
    shown.push({ kind, points: kept })
  }
  return shown
}

/** `then` = chwila z wehikułu czasu i to, kiedy robot wtedy jeździł: mapa pokazuje sprzątanie z tej chwili, tyle, ile go już było. */
export function useTrail(then: () => { at: number; cleaning: readonly (readonly [number, number])[] } | null = () => null) {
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
  const open = ref(false)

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
        if (open.value) fail((error as Partial<Error> | null)?.message || "Nie udało się wczytać trasy odkurzacza")
      }
      return false
    } finally {
      if (mine === turn) loading.value = asking = false
    }
  }
  async function show() {
    open.value = true
    runs.value = host?.trails() ?? []
    if (back.value) return void (back.value.wanted && await load(back.value.wanted))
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
    open.value = false
    if (!then()) clear()
  }
  function clear() {
    turn++
    clearInterval(timer)
    loading.value = asking = false
    view.value = run.value = null
  }
  onBeforeUnmount(() => {
    clear()
    clearTimeout(fade)
  })
  /** Trasa na żywo nie ma godziny: to ostatnie sprzątanie z historii stanu. */
  const started = (one: TrailRun) => one.at ?? then()?.cleaning.at(-1)?.[0] ?? Infinity
  /** Sprzątanie, które o tej chwili trwało albo było ostatnie. Przejazd z historii robota ma tylko jedną godzinę, więc jego początek i koniec bierze się z historii stanu. */
  const back = computed(() => {
    const past = then()
    if (!past) return null
    const wanted = runs.value.find((one) => started(one) - NEAR_MS <= past.at) ?? null
    const span = wanted && past.cleaning.find(([from, to]) => started(wanted) >= from - NEAR_MS && started(wanted) <= to + NEAR_MS)
    const share = !wanted ? 0 : span ? (past.at - span[0]) / (span[1] - span[0]) : past.at >= started(wanted) ? 1 : 0
    return { wanted, share: Math.round(Math.min(Math.max(share, 0), 1) * STEPS) / STEPS }
  })
  watch(() => back.value?.wanted?.id, (id) => {
    if (!back.value) return
    if (!id) clear()
    else if (run.value?.id !== id) void load(back.value.wanted!)
  })
  /** Cofnięty w czasie robot jeździ także bez otwartej mapy, więc listę sprzątań bierze się od razu. */
  watch(() => !!then(), (past) => {
    if (past) runs.value = host?.trails() ?? []
    else if (open.value) void show()
    else clear()
  })
  const shown = computed(() => {
    if (!view.value || (back.value && run.value?.id !== back.value.wanted?.id)) return null
    const share = back.value?.share ?? 1
    return share >= 1 ? view.value.tracks : cutTracks(view.value.tracks, share)
  })
  const trail = computed(() => !open.value || !view.value || !shown.value ? null : { level: view.value.level, tracks: shown.value, kind: kind.value })
  /** Gdzie robot był w tej chwili: koniec pokazanej trasy, dopóki sprzątanie trwało. */
  const robot = computed(() => {
    const [tracks, share] = [shown.value, back.value?.share ?? 1]
    const points = tracks?.at(-1)?.points
    if (!view.value || !points?.length || share <= 0 || share >= 1) return null
    const [[x, z], [fromX, fromZ]] = [points.at(-1)!, points.at(-2) ?? points.at(-1)!]
    return { level: view.value.level, at: [x, z] as const, turn: Math.atan2(x - fromX, z - fromZ) * 180 / Math.PI, mode: tracks!.at(-1)!.kind }
  })
  return { run, view, trail, kind, loading, problem, older, newer, load, show, hide, robot }
}

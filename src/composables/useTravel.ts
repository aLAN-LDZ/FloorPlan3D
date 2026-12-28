import { host } from "../../app/shims"
import type { Past, PastEvent } from "../../card/past"

const DAY_SECONDS = 48
const TICK_MS = 100
const SLOW = 0.1
const LINGER_MS = 1400
const SWING_MS = 1300
const TOLD_MS = 25 * 60_000

export function useTravel(busy: () => boolean) {
  const past = shallowRef<Past | null>(null)
  const at = ref(0)
  const playing = ref(false)
  const loading = ref(false)
  const problem = ref("")
  const shown = useState<boolean>("house.past", () => false)
  let timer: ReturnType<typeof setInterval> | undefined
  let lingers = 0
  const swinging = new Map<string, number>()
  const ajar = shallowRef<string[]>([])
  let turn = 0

  function pause() {
    clearInterval(timer)
    swinging.clear()
    ajar.value = []
    playing.value = false
  }
  function play() {
    if (!past.value) return
    const { from, to, events } = past.value
    if (at.value >= to) at.value = from
    clearInterval(timer)
    playing.value = true
    lingers = 0
    let last = performance.now()
    timer = setInterval(() => {
      const now = performance.now()
      const passed = Math.min(now - last, TICK_MS * 3)
      last = now
      const slow = now < lingers || busy()
      const next = at.value + passed * (to - from) / (DAY_SECONDS * 1000) * (slow ? SLOW : 1)
      const crossed = events.find((one) => one.at > at.value && one.at <= next)
      if (crossed) lingers = now + LINGER_MS
      const reached = crossed?.at ?? next
      for (const id of past.value!.opened(at.value, reached)) swinging.set(id, now + SWING_MS)
      ajar.value = [...swinging].filter(([, until]) => until > now).map(([id]) => id)
      at.value = reached
      if (at.value >= to) leave()
    }, TICK_MS)
  }
  function seek(ms: number) {
    pause()
    at.value = ms
  }
  function leave() {
    turn++
    pause()
    loading.value = false
    past.value = null
    shown.value = false
  }
  async function enter() {
    if (!host || loading.value || past.value) return
    const mine = ++turn
    loading.value = true
    problem.value = ""
    try {
      const found = await host.travel()
      if (mine !== turn) return
      at.value = found.from
      past.value = found
      shown.value = true
      play()
    } catch {
      if (mine !== turn) return
      problem.value = "Nie udało się wczytać historii z Home Assistanta"
      setTimeout(() => { problem.value = "" }, 5000)
    } finally {
      if (mine === turn) loading.value = false
    }
  }
  onBeforeUnmount(leave)

  const moment = computed(() => {
    const then = past.value?.at(at.value)
    if (!then || !ajar.value.length) return then ?? null
    return { ...then, doors: { ...then.doors, ...Object.fromEntries(ajar.value.filter((id) => id !== "wicket").map((id) => [id, true])) }, wicketOpen: then.wicketOpen || ajar.value.includes("wicket") }
  })
  const told = computed<PastEvent | undefined>(() => past.value?.events.findLast((one) => one.at <= at.value && at.value - one.at < TOLD_MS))
  return { past, at, playing, loading, problem, moment, told, enter, leave, play, pause, seek }
}

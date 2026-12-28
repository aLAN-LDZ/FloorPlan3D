interface Limits { max: number; min: number; start?: number; slow: number; frames: number }
type Mode = "still" | "moving"
const COMPUTER: Record<Mode, Limits> = {
  still: { max: 4_000_000, min: 2_000_000, slow: 1 / 28, frames: 90 },
  moving: { max: 4_000_000, min: 1_200_000, slow: 1 / 40, frames: 40 },
}
const TOUCH: Record<Mode, Limits> = {
  still: { max: 3_000_000, min: 1_600_000, slow: 1 / 28, frames: 90 },
  moving: { max: 3_000_000, min: 800_000, start: 1_600_000, slow: 1 / 40, frames: 40 },
}
const STEP = 0.7
const RETRY_SECONDS = 300
const RETRY_MAX = 3600
const CALM_SECONDS = 0.35

export function createSharpness(coarse: boolean) {
  const budget = (limits: Limits) => ({
    ...limits, pixels: limits.start ?? limits.max, count: 0, seconds: 0,
    before: Infinity, previous: 0, settled: false, trying: false, retryAt: Infinity, wait: RETRY_SECONDS,
  })
  const limits = coarse ? TOUCH : COMPUTER
  const budgets = { still: budget(limits.still), moving: budget(limits.moving) }
  let mode: Mode = "still"
  let calm = 0
  let skip = 0

  function measure(gap: number, now: number, full: number) {
    const one = budgets[mode]
    if (skip > 0 || gap > 0.25) {
      skip--
      return
    }
    one.count++
    one.seconds += gap
    if (one.count < one.frames) return
    const average = one.seconds / one.count
    one.count = one.seconds = 0
    const top = Math.min(one.max, full)
    if (now >= one.retryAt) {
      one.pixels = Math.min(one.pixels / STEP, top)
      Object.assign(one, { before: Infinity, settled: false, trying: true, retryAt: Infinity })
      return
    }
    if (average < one.slow) {
      if (one.trying) one.wait = RETRY_SECONDS
      one.trying = false
      if (one.pixels < top && one.retryAt === Infinity) one.retryAt = now + one.wait
      return
    }
    if (one.settled) return
    if (one.trying) one.wait = Math.min(one.wait * 2, RETRY_MAX)
    one.trying = false
    one.retryAt = now + one.wait
    if (average > one.before * 0.93) {
      one.pixels = one.previous
      one.settled = true
      return
    }
    one.before = average
    one.previous = Math.min(one.pixels, full)
    one.pixels = Math.max(one.previous * STEP, Math.min(one.min, one.previous))
    one.settled = one.pixels === one.previous
  }
  return {
    watch(gap: number, now: number, moved: boolean, held: boolean, full: number) {
      measure(gap, now, full)
      if (moved) calm = 0
      else if (!held) calm += gap
      const next: Mode = moved || (mode === "moving" && calm < CALM_SECONDS) ? "moving" : "still"
      if (next === mode) return
      mode = next
      skip = 3
    },
    pixels: (as: Mode = mode) => (as === "still" ? budgets.still.pixels : Math.min(budgets.moving.pixels, budgets.still.pixels)),
  }
}

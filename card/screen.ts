interface Fully {
  getScreenBrightness: () => number
  setScreenBrightness: (level: number) => void
  getSettingsSystemInt?: (name: string, missing: number) => number
  putSettingsSystemInt?: (name: string, value: number) => void
  bind?: (event: string, code: string) => void
}
const fully = () => (window as { fully?: Fully }).fully
const KEEP = "floorplan3d.light"
const MINUTES = 5
const PERCENT = 0
const SHIELD_MS = 400

interface Light { level: number; auto: number | null }
const LEVEL = "screen_brightness"
const AUTO = "screen_brightness_mode"
const MIDDLE = 128
function readLight(tablet: Fully): Light {
  const level = tablet.getSettingsSystemInt?.(LEVEL, -1) ?? -1
  if (level < 0) return { level: Math.round(tablet.getScreenBrightness()), auto: null }
  return { level, auto: tablet.getSettingsSystemInt!(AUTO, 0) }
}
function writeLight(tablet: Fully, { level, auto }: Light) {
  const wanted = Math.min(Math.max(Math.round(level), 1), 255)
  if (auto !== null && tablet.putSettingsSystemInt) try {
    tablet.putSettingsSystemInt(AUTO, 0)
    tablet.putSettingsSystemInt(LEVEL, wanted)
    if (auto) tablet.putSettingsSystemInt(AUTO, auto)
    return
  } catch {}
  tablet.setScreenBrightness(wanted)
}

export interface ScreenOptions { minutes?: number; percent?: number }
export function createScreen(onDim: (dimmed: boolean) => void) {
  let options: ScreenOptions = {}
  let running = false
  let dimmed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let shield: HTMLElement | undefined

  function restore() {
    try {
      const kept = localStorage.getItem(KEEP)
      if (kept === null) return
      localStorage.removeItem(KEEP)
      const tablet = fully()
      if (tablet) writeLight(tablet, JSON.parse(kept) as Light)
    } catch {}
  }
  function dim() {
    const tablet = fully()
    if (!tablet || dimmed) return
    const bright = Math.min(Math.max(options.percent ?? PERCENT, 0), 100) / 100
    try {
      const before = readLight(tablet)
      localStorage.setItem(KEEP, JSON.stringify({ ...before, level: before.level > 1 ? before.level : MIDDLE }))
      writeLight(tablet, { level: bright * 255, auto: before.auto === null ? null : 0 })
    } catch {
      return
    }
    dimmed = true
    shield = document.createElement("div")
    shield.style.cssText = "position:fixed;inset:0;z-index:2147483647;touch-action:none"
    shield.addEventListener("pointerdown", awake)
    document.body.append(shield)
    onDim(true)
  }
  function awake() {
    clearTimeout(timer)
    if (dimmed) {
      dimmed = false
      restore()
      const old = shield
      setTimeout(() => old?.remove(), SHIELD_MS)
      onDim(false)
    }
    const minutes = options.minutes ?? MINUTES
    if (running && minutes > 0 && fully()) timer = setTimeout(dim, minutes * 60_000)
  }
  const EVENTS = ["pointerdown", "pointermove", "keydown", "wheel"] as const
  return {
    awake,
    start(next: ScreenOptions) {
      options = next
      if (!running) {
        running = true
        restore()
        for (const name of EVENTS) window.addEventListener(name, awake, { capture: true, passive: true })
        ;(window as { floorplan3dAwake?: () => void }).floorplan3dAwake = awake
        for (const event of ["onMotion", "screenOn"]) try { fully()?.bind?.(event, "window.floorplan3dAwake && window.floorplan3dAwake()") } catch {}
      }
      awake()
    },
    stop() {
      if (!running) return
      running = false
      awake()
      for (const name of EVENTS) window.removeEventListener(name, awake, { capture: true })
    },
  }
}

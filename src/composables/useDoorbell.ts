import { config, host } from "../../app/shims"

const RING_MS = 30_000
const STAY_MS = 180_000
const REPEAT_MS = 3200
const VOLUME = 80

const minutesOf = (time: string) => {
  const [h = 0, m = 0] = time.split(":").map(Number)
  return h * 60 + m
}
export function isQuiet(now: Date, from: string, to: string) {
  const [at, start, end] = [now.getHours() * 60 + now.getMinutes(), minutesOf(from), minutesOf(to)]
  return start <= end ? at >= start && at < end : at >= start || at < end
}

let audio: AudioContext | undefined
function dingDong(context: AudioContext, volume: number) {
  const out = context.createGain()
  out.gain.value = volume
  out.connect(context.destination)
  for (const [pitch, after] of [[659.3, 0], [523.3, 0.62]] as const) for (const [times, loud] of [[1, 0.6], [2, 0.18], [3.01, 0.07]] as const) {
    const [tone, fade] = [context.createOscillator(), context.createGain()]
    const at = context.currentTime + 0.03 + after
    tone.frequency.value = pitch * times
    fade.gain.setValueAtTime(0, at)
    fade.gain.linearRampToValueAtTime(loud, at + 0.012)
    fade.gain.exponentialRampToValueAtTime(0.0001, at + 1.9 / Math.sqrt(times))
    tone.connect(fade).connect(out)
    tone.start(at)
    tone.stop(at + 2)
  }
}

export function useDoorbell(picture: () => string | undefined) {
  const ringing = ref<{ at: Date; silent: boolean; quietTo?: string } | null>(null)
  const missed = ref<{ at: Date; times: number; photo?: string } | null>(null)
  const blocked = ref(false)
  let photo: string | undefined
  let touched = false
  let end: ReturnType<typeof setTimeout> | undefined
  let bell: ReturnType<typeof setInterval> | undefined

  const volume = () => Math.min(Math.max(config.bell?.volume ?? VOLUME, 0), 100)
  function hush() {
    if (bell) host?.bell.end()
    clearInterval(bell)
    bell = undefined
    blocked.value = false
  }
  async function strike() {
    if (host?.bell.strike()) return
    try {
      audio ??= new AudioContext()
      if (audio.state !== "running") await Promise.race([audio.resume(), new Promise((resolve) => setTimeout(resolve, 300))])
      if (!bell) return
      blocked.value = audio.state !== "running"
      if (!blocked.value) dingDong(audio, volume() / 100)
    } catch { blocked.value = !!bell }
  }
  function unlock() {
    try {
      audio ??= new AudioContext()
      if (audio.state !== "running") void audio.resume().then(() => { if (bell && blocked.value) void strike() })
    } catch {}
  }
  async function takePhoto() {
    photo = undefined
    const source = picture()
    if (!source) return
    try {
      const image = new Image()
      image.src = source
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = 176
      canvas.height = Math.round(176 * image.naturalHeight / image.naturalWidth)
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
      photo = canvas.toDataURL("image/jpeg", 0.8)
    } catch {}
  }
  function ring(test = false) {
    const now = new Date()
    const again = !!ringing.value
    const { from, to: quietTo } = config.bell ?? {}
    const silent = !test && !!from && !!quietTo && isQuiet(now, from, quietTo)
    ringing.value = { at: now, silent, quietTo: silent ? quietTo!.slice(0, 5) : undefined }
    touched = false
    if (!again) void takePhoto()
    hush()
    if (!silent) {
      host?.bell.begin(volume())
      bell = setInterval(() => { void strike() }, REPEAT_MS)
      void strike()
    }
    clearTimeout(end)
    end = setTimeout(close, RING_MS)
  }
  function answer() {
    if (!ringing.value) return
    touched = true
    hush()
    ringing.value = { ...ringing.value, silent: true }
    clearTimeout(end)
    end = setTimeout(close, STAY_MS)
  }
  function close() {
    clearTimeout(end)
    hush()
    if (ringing.value && !touched) missed.value = { at: ringing.value.at, times: (missed.value?.times ?? 0) + 1, photo }
    ringing.value = null
  }
  const dismiss = () => { missed.value = null }
  onMounted(() => window.addEventListener("pointerdown", unlock, { capture: true, passive: true }))
  onBeforeUnmount(() => {
    window.removeEventListener("pointerdown", unlock, { capture: true })
    clearTimeout(end)
    hush()
  })
  return { ringing, missed, blocked, ring, answer, close: () => { touched = true; close() }, dismiss }
}

interface Fully {
  playSound?: (url: string, loop: boolean, stream: number) => void
  stopSound?: () => void
  getAudioVolume?: (stream: number) => number
  setAudioVolume?: (level: number, stream: number) => void
}
const MUSIC = 3
export function createBell(url: string) {
  const fully = () => (window as { fully?: Fully }).fully
  let before: number | null = null
  return {
    begin(volume: number) {
      const tablet = fully()
      if (!tablet?.setAudioVolume || !tablet.getAudioVolume) return false
      try {
        before ??= tablet.getAudioVolume(MUSIC)
        tablet.setAudioVolume(volume, MUSIC)
        return true
      } catch { return false }
    },
    strike() {
      const tablet = fully()
      if (!tablet?.playSound) return false
      try {
        tablet.playSound(url, false, MUSIC)
        return true
      } catch { return false }
    },
    end() {
      const tablet = fully()
      try {
        tablet?.stopSound?.()
        if (before !== null) tablet?.setAudioVolume?.(before, MUSIC)
      } catch {}
      before = null
    },
  }
}

import type { House, Rect } from "../src/utils/house-scene/house/format"
import { levelIn, shareIn, tracksOf } from "../src/utils/house-scene/house/vacuum"
import type { CardConfig, Hass, TrailRun, TrailView } from "./types"

const BUSY = ["cleaning", "returning", "paused"]
const SURE = 0.6
const LIVE = "live"

export function createTrail(hass: () => Hass, { vacuum }: CardConfig, house: () => House) {
  const attributes = () => hass().states[vacuum?.camera ?? ""]?.attributes ?? {}
  const busy = () => BUSY.includes(hass().states[vacuum?.entity ?? ""]?.state ?? "")
  const past = () => Object.values((attributes().cleaning_history_picture ?? {}) as Record<string, unknown>).flatMap((url) => {
    const at = typeof url === "string" ? Number(new URL(url, location.href).searchParams.get("v")) * 1000 : 0
    return at > 0 ? [{ id: String(at), at, url: url as string }] : []
  }).sort((a, b) => b.at - a.at)
  function trails(): TrailRun[] {
    if (!vacuum?.entity || !vacuum.camera || !Object.keys(vacuum.maps ?? {}).length) return []
    const [now, old] = [busy(), past().map(({ id, at }) => ({ id, at }))]
    return now || !old.length ? [{ id: LIVE, at: null, busy: now }, ...old] : old
  }
  async function read(id: string): Promise<TrailView> {
    const token = new URL(String(attributes().entity_picture ?? ""), location.href).searchParams.get("token") ?? ""
    const url = id === LIVE ? `/api/camera_map_data_proxy/${vacuum!.camera}?token=${encodeURIComponent(token)}&v=${Date.now()}` : past().find((one) => one.id === id)?.url.concat("&data=1")
    if (!url) throw new Error("Tego sprzątania nie ma już w historii")
    const answer = await fetch(url)
    if (!answer.ok) throw new Error(`Odkurzacz nie oddał trasy (${answer.status})`)
    const data = await answer.json() as Record<string, unknown>
    const rooms = (level: string): Rect[] => house().levels.find((one) => one.id === level)?.rooms.flatMap(({ inside }) => inside) ?? []
    const known = levelIn(vacuum!, data)
    const all = (["ground", "upper"] as const).flatMap((level) => {
      const fit = vacuum!.maps?.[level]?.fit
      if (!fit || (known && known !== level)) return []
      const tracks = tracksOf(fit, data.path)
      return [{ level, tracks, share: shareIn(tracks, rooms(level)) }]
    }).sort((a, b) => b.share - a.share)
    const best = all[0]
    if (!best?.tracks.length) throw new Error(id === LIVE ? "Robot nie ma jeszcze trasy do pokazania" : "To sprzątanie nie ma zapisanej trasy")
    if (!known && best.share < SURE) throw new Error("Nie wiadomo, na którym piętrze było to sprzątanie")
    const area = Number(data.cleaned_area)
    return { level: best.level, tracks: best.tracks, area: area > 0 ? area : null }
  }
  async function trail(id: string) {
    try { return await read(id) } catch (problem) {
      if (id === LIVE || id !== past()[0]?.id || busy()) throw problem
      return read(LIVE).catch(() => { throw problem })
    }
  }
  return { trails, trail }
}

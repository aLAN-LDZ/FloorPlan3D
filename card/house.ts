import type { Draft } from "./types"
import type { House } from "../src/utils/house-scene/house/format"
import { isOutdated } from "./fresh"
import { isAhead, isNewer, upgrade } from "../src/utils/house-scene/house/upgrade"
import { standing } from "../src/utils/house-scene/house/outline"
import example from "../examples/start.json"

interface Connection {
  sendMessagePromise: <T>(message: { type: string }) => Promise<T>
  subscribeMessage: <T>(tell: (event: T) => void, message: { type: string }) => Promise<() => void>
}
type Page = { hassConnection?: Promise<{ conn: Connection }> }
const TRIES = 5
const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function connection() {
  while (!(window as Page).hassConnection) await later(50)
  return (await (window as Page).hassConnection!).conn
}
async function load(): Promise<{ house?: House; stamp: string; problem: string }> {
  const line = await connection()
  for (let left = TRIES; ; left--) {
    try {
      const { house: saved, stamp, app } = await line.sendMessagePromise<{ house: { app?: string } | null; stamp: string; app?: string }>({ type: "floorplan3d/house" })
      if (!saved) return { stamp, problem: "Nie ma jeszcze domu. Narysuj go w kreatorze: FloorPlan3D w menu bocznym." }
      if (isAhead(saved, app)) return { stamp, problem: `Ten dom zapisała wersja ${saved.app}, a zainstalowana jest starsza: ${app}. Zaktualizuj FloorPlan3D. Dom jest bezpieczny.` }
      if (isNewer(saved)) return { stamp, problem: "Ten dom zapisała nowsza wersja FloorPlan3D. Zaktualizuj integrację. Dom jest bezpieczny." }
      const house = upgrade(saved)
      if (!house) return { stamp, problem: "Plik domu jest uszkodzony. Wczytaj kopię w kreatorze: FloorPlan3D w menu bocznym." }
      return { house, stamp, problem: "" }
    } catch (error) {
      if (left <= 1) return { stamp: "", problem: `Nie udało się wczytać domu (${(error as { message?: string }).message ?? error}). Odśwież stronę.` }
      await later(1000)
    }
  }
}
const loaded = await load()
export const problem = loaded.problem
export function watchHouse(changed: (installed?: string) => void) {
  void connection().then((line) => line.subscribeMessage<{ stamp: string; files?: string }>(({ stamp, files }) => { const installed = files && `${files}/`; if (stamp !== loaded.stamp) changed(); else if (isOutdated(installed, import.meta.url)) changed(installed) }, { type: "floorplan3d/subscribe" })).catch(() => {})
}
const house: House = standing(loaded.house ?? upgrade(example)!)
export const APP = new URL("./app/", import.meta.url).href
export const draft: Draft | undefined = undefined as Draft | undefined
export default house

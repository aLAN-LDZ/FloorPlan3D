import type { DeviceKind } from "./entities"
import { computed, reactive, ref, shallowRef } from "vue"
import type { ButtonSpec, DeviceId, GateSpec, House, KitchenSpec, LevelSpec, OpeningSpec, PanelField, PartSpec, PlacedItem, Rect, RoofArea, RoomSpec, WallSpec, MapFit } from "../src/utils/house-scene/house/format"
import type { Item } from "../src/utils/house-scene/house/item"
import { ask, host } from "./host"
import { listPeople } from "./people"
import { isOldHousehold } from "../src/utils/house-scene/house/people"
import { t } from "./i18n"
import { pack } from "../src/utils/house-scene/house/pack"
import { VERSION, isAhead, isNewer, upgrade } from "../src/utils/house-scene/house/upgrade"
import { complete, devicesOf, type Kept, problemsOf } from "./complete"
import { settleCorners, type LevelId } from "./model"
import { fitOf, placeIn, tidy } from "../src/utils/house-scene/house/vacuum"
import { groundsOf } from "../src/utils/house-scene/house/grounds"
import { OUTDOOR, plotOf } from "../src/utils/house-scene/house/plot"
import { adopt, type OldSettings } from "../src/utils/house-scene/house/adopt"

export interface Underlay { file: string; x: number; z: number; width: number; height: number; turn: number; opacity: number; map?: { sight: MapFit; id?: string; rooms: Rect[]; dock?: { x: number; y: number; a: number } } }
export interface Extra { auto: boolean; plans: Partial<Record<LevelId | "plot" | `vacuum_${LevelId}`, Underlay>>; kept?: Kept[]; items?: Record<string, Item> }
export type Claude = { kind: "furnish" | "item" } | { kind: "own"; id: string } | null
export type Tool = "select" | "build" | "opening" | "room" | "split" | "stairs" | "plot" | "roof" | "kitchen" | "item" | "light" | "device" | "people" | "plan" | "house" | "setup"
export type Yard = "plot" | "paving" | "zone" | "gate" | "path" | "wicket" | "garage"
export type Build = "wall" | PartSpec["kind"]
export type Selected = { type: "panels" | "kitchen" | "part" | "roof" | "road" | "corner" | "paving" | "zone" | "gate" | "garage" | "wall" | "opening" | "room" | "item" | "button" | "thing"; id: string } | { type: "stairs" } | null

export const COLORS = ["#2b2f35", "#5b6068", "#8c9096", "#4a3428", "#8f3f2c", "#b5653a", "#3d5243", "#c9c4b8"]
export const doc = reactive({ house: null as House | null, extra: { auto: true, plans: {} } as Extra })
export const ui = reactive({ level: "ground" as LevelId, tool: "select" as Tool, kind: "window" as OpeningSpec["kind"], selected: null as Selected, scaling: false, laying: false, mapping: false, notice: "", dragging: "", device: "" as DeviceKind | "", split: "x" as "x" | "z", claude: null as Claude, person: "", facing: "", kitchen: { kind: "counter" as KitchenSpec["kind"], look: undefined as KitchenSpec["look"], top: undefined as KitchenSpec["top"] }, roof: { panels: false, slopes: 2 as RoofArea["slopes"], color: COLORS[0]! }, build: { part: "wall" as Build, thick: { wall: 44, girder: 44, beam: 10, post: 10 } }, yard: "plot" as Yard, shape: "" })
export const library = shallowRef<Record<string, Item>>({})
export const examples = shallowRef<Record<string, House>>({})
export const fresh = new Set<string>()
export const status = ref<"saved" | "saving" | "error">("saved")
export const failure = ref("")

export const apartment = computed(() => doc.house?.kind === "apartment")
export const devices = computed(() => (doc.house ? devicesOf(doc.house, doc.extra.auto, doc.extra.kept).filter((id) => !apartment.value || !OUTDOOR.includes(id)) : []))
export const roadAt = (id: string) => (id === "driveway" ? doc.house?.outside.driveway : doc.house?.outside.path?.[Number(id)]) as Rect | undefined
export const level = computed(() => doc.house?.levels.find(({ id }) => id === ui.level) as LevelSpec | undefined)
export const planKey = computed(() => (ui.mapping ? `vacuum_${ui.level}` as const : ui.tool === "plot" ? "plot" : ui.level))
export const plan = computed(() => doc.extra.plans[planKey.value])
export const pick = computed(() => {
  const [at, now] = [ui.selected, level.value]
  if (!at || !now || !doc.house) return null
  if (at.type === "item") { const one = doc.house.items?.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as PlacedItem } : null }
  if (at.type === "thing") return devices.value.includes(at.id as DeviceId) ? { type: at.type, one: { id: at.id as DeviceId } } : null
  if (at.type === "button") { const one = doc.house.buttons?.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as ButtonSpec } : null }
  if (at.type === "paving") { const one = doc.house.outside.paving?.find(({ id }) => id === at.id); return one ? { type: at.type, one } : null }
  if (at.type === "zone") { const one = doc.house.outside.zones?.find(({ id }) => id === at.id); return one ? { type: at.type, one } : null }
  if (at.type === "gate") { const one = gatesNow().find(({ id }) => id === at.id); return one ? { type: at.type, one } : null }
  if (at.type === "garage") { const one = doc.house.outside.garages?.find(({ id }) => id === at.id); return one ? { type: at.type, one } : null }
  if (at.type === "corner") return null
  if (at.type === "road") { const rect = roadAt(at.id); return rect ? { type: at.type, one: { id: at.id, rect } } : null }
  if (at.type === "roof") { const one = doc.house.roofs?.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as RoofArea } : null }
  if (at.type === "panels") { const one = doc.house.panels?.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as PanelField } : null }
  if (at.type === "kitchen") { const one = doc.house.kitchen?.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as KitchenSpec } : null }
  if (at.type === "part") { const one = doc.house.parts?.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as PartSpec } : null }
  if (at.type === "stairs") return doc.house.stairs ? { type: at.type, one: doc.house.stairs } : null
  if (at.type === "wall") { const one = now.walls.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as WallSpec } : null }
  if (at.type === "opening") { const one = now.openings.find(({ id }) => id === at.id); return one ? { type: at.type, one: one as OpeningSpec } : null }
  const one = now.rooms.find(({ id }) => id === at.id)
  return one ? { type: at.type, one: one as RoomSpec } : null
})
export function gatesNow(): GateSpec[] {
  const house = doc.house
  if (!house || apartment.value) return []
  if (house.outside.gates) return house.outside.gates
  if (!house.levels[0]?.rooms.length) return []
  const all = result()
  const { toPlan } = plotOf(all)
  return groundsOf(all).gates.map(({ from, to }, i) => { const [a, b] = [toPlan(from, 0)[0], toPlan(to, 0)[0]]; return { id: `gate-${i + 1}`, at: Math.round((a + b) / 2), width: Math.round(b - a - 17.5) } })
}
export const ownGates = () => (doc.house!.outside.gates ??= gatesNow())
export const result = () => (doc.house && doc.extra.auto ? complete(doc.house, doc.extra.kept) : JSON.parse(JSON.stringify(doc.house)) as House)
export const packed = () => pack(result(), (id) => library.value[id])
export const problems = computed(() => (doc.house ? problemsOf(doc.house) : []))

const faces: string[] = []
const snap = () => JSON.stringify({ house: doc.house, extra: doc.extra }, (key, value) => {
  if (key !== "face" || typeof value !== "string" || !value.startsWith("data:")) return value
  if (!faces.includes(value)) faces.push(value)
  return `#${faces.indexOf(value)}`
})
const unsnap = (text: string) => JSON.parse(text, (key, value) => (key === "face" && typeof value === "string" && value.startsWith("#") ? faces[Number(value.slice(1))] : value))
let now = ""
const past = ref<string[]>([])
const future = ref<string[]>([])
export const canUndo = computed(() => past.value.length > 0)
export const canRedo = computed(() => future.value.length > 0)
export const revision = ref(0)
function settleVacuum() {
  const one = doc.house?.vacuum
  if (!one) return
  for (const level of ["ground", "upper"] as const) {
    const laid = doc.extra.plans[`vacuum_${level}`]
    if (!doc.house!.levels.some(({ id }) => id === level)) {
      delete doc.extra.plans[`vacuum_${level}`]
      delete one.maps?.[level]
    } else if (laid?.map) {
      const fit = tidy(fitOf(laid.map.sight, laid))
      const dock = placeIn(fit, laid.map.dock)
      ;(one.maps ??= {})[level] = { fit, ...(laid.map.id ? { map: laid.map.id } : {}), ...(dock ? { dock } : {}) }
    }
  }
}
export function commit() {
  doc.house?.levels.forEach(settleCorners)
  settleVacuum()
  const next = snap()
  if (next === now) return
  past.value = [...past.value.slice(-199), now]
  future.value = []
  now = next
  changed()
}
function go(from: typeof past, to: typeof past) {
  const next = from.value.at(-1)
  if (!next) return
  from.value = from.value.slice(0, -1)
  to.value = [...to.value, now]
  now = next
  Object.assign(doc, unsnap(next))
  if (!level.value) ui.level = "ground"
  if (!pick.value) ui.selected = null
  changed()
}
export const undo = () => go(past, future)
export const redo = () => go(future, past)

type Fence = Record<NonNullable<ButtonSpec["does"]>, readonly [number, number]>
export function fence(): Fence {
  const now = result()
  const { aslant, drive, farExit, gates, intercom } = groundsOf(now)
  const { land, toPlan, size } = plotOf(now)
  const at = (x: number) => (Math.abs(x) < size.radius - 0.5 ? toPlan(x, size.middle + Math.sqrt((size.radius - 0.24) ** 2 - x ** 2)) : toPlan(x, (land?.frontAt(x)?.z ?? size.middle) - 0.24))
  const [first] = gates
  return { gate: at(first ? (first.from + first.to) / 2 : (drive[0] + drive[1]) / 2), wicket: aslant ? toPlan(...aslant.leaf) : at(farExit), doorbell: aslant ? toPlan(...aslant.bell) : at(intercom) }
}
export function commitRoads(before: Fence) {
  const after = fence()
  for (const one of doc.house!.buttons ?? []) {
    if (!one.does) continue
    const [[ax, az], [bx, bz]] = [before[one.does], after[one.does]]
    if (Math.hypot(one.at[0] - ax, one.at[2] - az) < 150) one.at = [Math.round(one.at[0] + bx - ax), one.at[1], Math.round(one.at[2] + bz - az)]
  }
  commit()
}

let timer: ReturnType<typeof setTimeout> | undefined
let queue = Promise.resolve()
let stamp = ""
function changed() {
  revision.value++
  status.value = "saving"
  host?.draft(JSON.stringify({ house: packed(), extra: doc.extra, stamp }))
  clearTimeout(timer)
  timer = setTimeout(save, 600)
}
export function save() {
  clearTimeout(timer)
  timer = undefined
  const [house, extra] = [packed(), JSON.parse(JSON.stringify(doc.extra))]
  queue = queue.then(async () => {
    const answer = await ask("house", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ house, extra, stamp }) })
    if (!answer.ok) throw new Error(await answer.text())
    stamp = (await answer.json()).stamp
    if (timer) return
    status.value = "saved"
    host?.draft(null)
  }).catch((error: Error) => {
    status.value = "error"
    failure.value = error.message
  })
  return queue
}
addEventListener("beforeunload", (event) => { if (status.value !== "saved") event.preventDefault() })
const asked = new Set<string>()
const pictures = reactive<Record<string, string>>({})
export function planUrl(file: string) {
  if (!asked.has(file)) {
    asked.add(file)
    void ask(`plan/${file}`).then(async (answer) => { if (answer.ok) pictures[file] = URL.createObjectURL(await answer.blob()) }).catch(() => asked.delete(file))
  }
  return pictures[file]
}
export async function uploadPlan(file: File) {
  const answer = await ask("plan", { method: "POST", headers: { "content-type": file.type }, body: file })
  if (!answer.ok) throw new Error(await answer.text())
  return (await answer.json()).file as string
}

let old: OldSettings = {}
export function open(found: House, extra: Extra) {
  const { library: own, ...house } = adopt(found, old, host?.hass().states)
  library.value = { ...own, ...extra.items, ...library.value }
  Object.assign(doc, { house, extra })
  Object.assign(ui, { level: "ground", tool: "select", selected: null, scaling: false })
  now = snap()
  past.value = []
  future.value = []
  revision.value++
}
let app = ""
export async function load() {
  const answer = await ask("house")
  if (!answer.ok) throw new Error(await answer.text())
  const all = await answer.json()
  if (host && !all.house?.entities) old = await host.config()
  stamp = all.stamp
  library.value = all.library
  examples.value = Object.fromEntries(Object.entries(all.examples).flatMap(([id, one]) => { const house = upgrade(one); return house ? [[id, house]] : [] }))
  app = all.app ?? ""
  if (!all.house) return
  if (isAhead(all.house, app)) throw new Error(t("problem.ahead", { saved: all.house.app, mine: app }))
  const house = upgrade(all.house)
  if (!house) throw new Error(t(isNewer(all.house) ? "problem.newer" : "problem.broken"))
  const outdated = !!all.app && (all.house.app !== all.app || all.house.version !== VERSION)
  open({ ...house, app: all.app }, { auto: false, plans: {}, ...all.extra })
  const unlisted = doc.extra.auto && !house.devices
  if (unlisted) {
    doc.house!.devices = [...devices.value]
    now = snap()
  }
  const unnamed = !doc.house!.people && isOldHousehold(doc.house!.entities)
  if (unnamed) {
    listPeople(doc.house!)
    now = snap()
  }
  if (house.entities || !Object.keys(old).length) return void ((unlisted || unnamed || outdated) && changed())
  const kept = await ask("backup", { method: "POST" })
  if (!kept.ok) throw new Error(await kept.text())
  stamp = (await kept.json()).stamp
  changed()
}
addEventListener("focus", async () => {
  if (!doc.house || status.value !== "saved") return
  const answer = await ask("stamp").catch(() => null)
  if (answer?.ok && (await answer.json()).stamp !== stamp && status.value === "saved") await load().catch(() => {})
})
export function know(kind: NonNullable<House["kind"]>, garage?: House["garage"]) {
  Object.assign(doc.house!, { kind, garage })
  now = snap()
  revision.value++
  changed()
}
export async function begin(house: House, auto: boolean) {
  const answer = await ask("backup", { method: "POST" })
  if (!answer.ok) throw new Error(await answer.text())
  stamp = (await answer.json()).stamp
  open({ ...house, entities: house.entities ?? doc.house?.entities }, { auto, plans: {}, ...(doc.extra.items ? { items: JSON.parse(JSON.stringify(doc.extra.items)) } : {}) })
  await save()
}
export function download() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(packed())], { type: "application/json" }))
  Object.assign(document.createElement("a"), { href: url, download: "house.json" }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
export async function openFile(file: File) {
  const found: unknown = await file.text().then(JSON.parse).catch(() => null)
  const saved = (found as House | null)?.app
  if (isAhead(found, app)) throw new Error(t("problem.ahead", { saved: saved!, mine: app }))
  const house = upgrade(found)
  if (!house) throw new Error(t(isNewer(found) ? "problem.newer" : "start.badFile"))
  return house
}
export const blank = (): House => ({
  version: VERSION, name: "", heights: { terrain: -30, ceiling: 270, garage: -15 },
  levels: [{ id: "ground", name: "Parter", walls: [], openings: [], rooms: [] }],
  items: [], devices: [], outside: { seed: Math.floor(Math.random() * 1e6), patio: [], drawn: ["driveway", "path"], buttons: { przed_domem: [0, 300, 0], lampki_ogrodowe: [0, 100, 0], taras: [0, 300, 0] } },
  equipment: { inverter: { wall: 0, at: 0, battery: 0 }, wallbox: [0, 0], powerBox: 0, heatPump: 0, heatPumpRoom: "", water: [0, 0] },
})
export function addOwn(items: Record<string, Item>) {
  if (!Object.keys(items).length) return
  doc.extra.items = { ...doc.extra.items, ...items }
  library.value = { ...library.value, ...items }
}
export function dropOwn(id: string) {
  const { [id]: _, ...rest } = doc.extra.items ?? {}
  doc.extra.items = rest
  if (!Object.keys(rest).length) delete doc.extra.items
  const { [id]: gone, ...others } = library.value
  library.value = others
  commit()
}
export function addThing(id: DeviceId) {
  if (!devices.value.includes(id)) {
    doc.house!.devices = [...devices.value, id]
    commit()
  }
  ui.level = "ground"
  ui.selected = { type: "thing", id }
}
export function removeThing(id: DeviceId) {
  const house = doc.house!
  house.devices = devices.value.filter((one) => one !== id)
  if (house.outside.places) delete house.outside.places[id as "suv"]
  if (house.outside.turns) delete house.outside.turns[id as "suv"]
  doc.extra.kept = doc.extra.kept?.filter((one) => one !== id || (one === "inverter" && devices.value.includes("battery")))
}

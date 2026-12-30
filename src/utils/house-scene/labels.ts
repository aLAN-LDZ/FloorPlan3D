import * as THREE from "three"
import { BOUNDS, FIELDS, GARAGE_ID, HIGHEST, OVERHEAD, ROOF, mainRect, placed, roofAt, roomOf, wx, wy, wz } from "./building/plan"
import { CAR_TURN, CAR_X, CAR_Z, MOUNTS, POWER_BOX, type Frame } from "./constants"
import type { Controls } from "./controls"
import { createSight } from "./sight"
import type { Stage } from "./stage"
import { SEPTIC } from "./devices/septic"
import { WATER } from "./devices/water"
import type { SceneLabel } from "./types"

const garage = roomOf(GARAGE_ID)
const [frontX, frontZ] = (([x0, x1, , z1]) => [(x0 + x1) / 2, z1])(garage ? mainRect(garage) : BOUNDS)
const frontTop = Math.max(roofAt(frontX, frontZ), ...OVERHEAD.filter(({ over }) => over[0] < frontX && over[1] > frontX && over[2] < frontZ && over[3] > frontZ).map(({ high }) => high))
const garageRoof = new THREE.Vector3(wx(frontX), wy(frontTop) + 0.03, wz(frontZ))
const [ridgeX, ridgeZ] = ROOF?.ridge === "x" ? [(BOUNDS[0] + BOUNDS[1]) / 2, ROOF.middle] : [ROOF?.middle ?? (BOUNDS[0] + BOUNDS[1]) / 2, ROOF ? (ROOF.run[0] + ROOF.run[1] * 2) / 3 : (BOUNDS[2] + BOUNDS[3]) / 2]
const field = FIELDS[0]
const by = ({ put }: Frame, along: number, y: number, out: number) => { const [x, z] = put(along, out); return new THREE.Vector3(x, y, z) }
const LABEL_AT: Record<SceneLabel, { at: THREE.Vector3; up: boolean }> = {
  pv: { at: field ? new THREE.Vector3(wx(field.spec.at[0]), wy(roofAt(...field.spec.at)) + (field.flat ? 0.45 : 0.12), wz(field.spec.at[1])) : new THREE.Vector3(wx(ridgeX), wy(ROOF?.top ?? HIGHEST) + 0.12, wz(ridgeZ)), up: true },
  grid: { at: by(MOUNTS.powerBox, POWER_BOX.apart, 0.4, 0.12), up: false },
  home: { at: by(MOUNTS.powerBox, -POWER_BOX.apart, 0.4, 0.12), up: false },
  battery: { at: garageRoof, up: true },
  inverter: { at: garageRoof, up: true },
  heatPump: { at: by(MOUNTS.heatPump, 0, 0.25, 0.6), up: false },
  car: { at: placed("suv") ? new THREE.Vector3(CAR_X + Math.sin(CAR_TURN) * 1.24, 0.12, CAR_Z + Math.cos(CAR_TURN) * 1.24) : by(MOUNTS.wallbox, 0, 0.8, 0.1), up: false },
  weather: { at: new THREE.Vector3(0, 1.6, 0), up: true },
  water: { at: by(MOUNTS.water, 0, WATER.y, 0.12), up: false },
  septic: { at: new THREE.Vector3(0, SEPTIC.height + 0.03, 0), up: false },
}
const ORDER = Object.keys(LABEL_AT) as SceneLabel[]
interface Size { wide: number; high: number; slim: number; low: number }
interface Label extends Size { key: SceneLabel; root: HTMLElement; line: HTMLElement; text: HTMLElement; x: number; y: number; inFrame: boolean; shown: boolean }
interface Bunch { members: Label[]; left: number; width: number }
const [JOIN, PART] = [8, 30]

export function createLabels(stage: Stage, parts: { controls: Controls }) {
  const { shared, options, canvas, world, camera, frame } = stage
  const { view } = parts.controls

  const measured = { at: -Infinity }
  let labels: Label[] = []
  const bunchOf = new Map<SceneLabel, string>()
  const stood = new Map<SceneLabel, { left: number; top: number }>()
  const slide = new Map<SceneLabel, { x: number; y: number }>()
  const layoutOf = { up: "", down: "" }

  const seen: Partial<Record<SceneLabel, boolean>> = {}
  const inSight = createSight(stage)

  const sizes = new WeakMap<HTMLElement, Size & { of: string }>()
  function sizeOf(text: HTMLElement): Size {
    const of = `${text.textContent}|${innerWidth}|${document.fonts.status}`
    const known = sizes.get(text)
    if (known?.of === of) return known
    const { grouped } = text.dataset
    const { width } = text.style
    text.style.width = ""
    delete text.dataset.grouped
    const [wide, high] = [text.offsetWidth, text.offsetHeight]
    text.dataset.grouped = "middle"
    const [slim, low] = [text.offsetWidth, text.offsetHeight]
    if (grouped) text.dataset.grouped = grouped
    else delete text.dataset.grouped
    text.style.width = width
    const size = { of, wide, high, slim, low }
    if (wide) sizes.set(text, size)
    return size
  }
  function measureLabels() {
    measured.at = shared.elapsed
    labels = [...(options.labelBox?.querySelectorAll<HTMLElement>("[data-label]") ?? [])].flatMap((root) => {
      const line = root.querySelector<HTMLElement>("[data-label-line]")
      const text = root.querySelector<HTMLElement>("[data-label-text]")
      if (!line || !text) return []
      return [{ key: root.dataset.label as SceneLabel, root, line, text, ...sizeOf(text), x: 0, y: 0, inFrame: true, shown: true }]
    })
  }
  function bunch(row: Label[], w: number, edge: number): Bunch[] {
    const box = (some: Label[]): Bunch => {
      const members = some.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key))
      const xs = members.map((one) => one.x)
      const [from, to] = [Math.min(...xs), Math.max(...xs)]
      const alone = members.length === 1
      const width = alone ? members[0]!.wide : Math.max(...members.map((one) => one.slim), to - from + 16)
      return { members, width, left: Math.max(edge, Math.min(from + (alone ? 8 : -8), w - edge - width)) }
    }
    const all = [...row].sort((a, b) => a.x - b.x).map((one) => box([one]))
    for (let i = 0; i < all.length - 1;) {
      const [a, b] = [all[i]!, all[i + 1]!]
      const before = bunchOf.get(a.members.at(-1)!.key)
      const together = before !== undefined && before === bunchOf.get(b.members[0]!.key)
      if (a.left + a.width + (together ? PART : JOIN) <= b.left) i++
      else {
        all.splice(i, 2, box([...a.members, ...b.members]))
        i = Math.max(i - 1, 0)
      }
    }
    return all
  }
  const labelPoint = new THREE.Vector3()
  function placeLabels(settle: number) {
    if (!options.labelBox) return
    if (shared.elapsed - measured.at > 0.5) measureLabels()
    const { clientWidth: w, clientHeight: h } = canvas
    const EDGE = 10
    const SWITCH = innerWidth < 1024 && shared.state.alerts?.length ? 164 : 116
    for (const [key, spot] of [["weather", "station"], ["septic", "septic"]] as const) { const { at } = LABEL_AT[key]; [at.x, at.z] = stage.spread.whereIs(spot) }
    for (const one of labels) {
      labelPoint.copy(LABEL_AT[one.key].at).applyMatrix4(world.matrixWorld).project(camera)
      one.inFrame = (view.zoom < 1.01 && !stage.spread.wide()) || (Math.abs(labelPoint.x) < 1 && Math.abs(labelPoint.y) < 1)
      seen[one.key] = inSight(LABEL_AT[one.key].at, seen[one.key] ?? true)
      one.shown = one.inFrame && seen[one.key]! && (shared.state.view ?? "outside") === "outside"
      const { style } = one.root
      style.transition = "opacity .3s, visibility .3s"
      style.opacity = one.shown ? "" : "0"
      style.visibility = one.shown ? "" : "hidden"
      if (!one.shown) {
        stood.delete(one.key)
        slide.delete(one.key)
      }
      one.x = THREE.MathUtils.clamp((labelPoint.x + 1) / 2 * w, EDGE, w - EDGE)
      one.y = (1 - labelPoint.y) / 2 * h
    }
    for (const up of [true, false]) {
      const row = labels.filter((one) => one.shown && LABEL_AT[one.key].up === up)
      if (!row.length) continue
      const gap = frame.clientHeight * 0.06
      const all = bunch(row, w, EDGE)
      const tall = ({ members }: Bunch) => (members.length === 1 ? members[0]!.high : members.reduce((sum, one) => sum + one.low, 0))
      const room = Math.max(...all.map(tall)) + (up ? EDGE : SWITCH)
      const heights = labels.filter((one) => one.inFrame && LABEL_AT[one.key].up === up).map((one) => one.y)
      const start = up ? Math.max(Math.min(...heights) - gap, room) : Math.min(Math.max(...heights) + gap, h - room)
      const layout = all.map(({ members }) => members.map(({ key }) => key).join()).join("|")
      const changed = layoutOf[up ? "up" : "down"] !== layout
      layoutOf[up ? "up" : "down"] = layout
      for (const one of all) {
        const { members, left, width } = one
        const alone = members.length === 1
        let top = up ? start - tall(one) : start
        members.forEach(({ key, root, line, text, x, y, high, low }, i) => {
          const height = alone ? high : low
          bunchOf.set(key, alone ? key : members.map((other) => other.key).join())
          const look = alone ? undefined : i === 0 ? "first" : i === members.length - 1 ? "last" : "middle"
          if (text.dataset.grouped !== look) {
            if (look) text.dataset.grouped = look
            else delete text.dataset.grouped
          }
          text.style.width = alone ? "" : `${width.toFixed(1)}px`
          const [from, away] = [stood.get(key), slide.get(key) ?? { x: 0, y: 0 }]
          if (changed && from) [away.x, away.y] = [from.left - left, from.top - top]
          away.x *= 1 - settle
          away.y *= 1 - settle
          slide.set(key, away)
          const at = { left: left + away.x, top: top + away.y }
          stood.set(key, at)
          root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
          const end = alone ? (up ? at.top : at.top + height) : start
          line.style.transform = `scaleY(${(end - y).toFixed(1)})`
          text.style.transform = `translate(${(at.left - x).toFixed(1)}px, ${(at.top - y).toFixed(1)}px)`
          top += height
        })
      }
    }
  }

  return { placeLabels, measured }
}

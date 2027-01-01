import type { House, Rect } from "../src/utils/house-scene/house/format"
import { back, through } from "../src/utils/house-scene/house/vacuum"
import type { Devices } from "./demo"
import type { Hass } from "./types"

const MODES = ["sweeping", "mopping", "sweeping_and_mopping", "mopping_after_sweeping"]
const SKIPPED = ["garage", "stairs"]
const around = (all: Rect[]): Rect => [Math.min(...all.map(([x]) => x)), Math.max(...all.map(([, x]) => x)), Math.min(...all.map(([, , z]) => z)), Math.max(...all.map(([, , , z]) => z))]

export function pretendVacuum(own: Devices, changed: () => void) {
  let [entity, camera] = ["", ""]
  let rooms: Record<string, { x0: number; x1: number; y0: number; y1: number }> = {}
  const set = (state: string, more: object) => { own[entity] = [state, { ...own[entity]?.[1], ...more }] }
  function stand(segment?: number) {
    const at = rooms[segment ?? Object.keys(rooms)[0] ?? ""]
    own[camera] = ["idle", { ...own[camera]?.[1], vacuum_position: segment !== undefined && at ? { x: (at.x0 + at.x1) / 2, y: (at.y0 + at.y1) / 2, a: 0 } : undefined }]
  }
  function learn(house: House | undefined) {
    const spec = house?.vacuum
    const maps = Object.entries(spec?.maps ?? {})
    const [level, map] = maps.find(([, one]) => one?.dock) ?? maps[0] ?? []
    if (!spec?.entity || !spec.camera || !map) return
    camera = spec.camera
    if (entity !== spec.entity) {
      entity = spec.entity
      set("docked", { friendly_name: "Odkurzacz na niby", battery_level: 82, started: false, cleaning_sequence: null })
      own[`select.${entity.split(".")[1]}_cleaning_mode`] = ["sweeping", { friendly_name: "Tryb sprzątania", options: MODES }]
    }
    const undo = back(map.fit)
    rooms = Object.fromEntries((house!.levels.find(({ id }) => id === level)?.rooms ?? []).filter(({ kind }) => !SKIPPED.includes(kind)).map(({ inside }, i) => {
      const [x0, x1, z0, z1] = around(inside)
      const [a, b] = [through(undo, [x0, z0]), through(undo, [x1, z1])]
      return [i + 1, { room_id: i + 1, name: `Room ${i + 1}`, x0: a[0], y0: a[1], x1: b[0], y1: b[1] }]
    }))
    own[camera] = ["idle", { ...own[camera]?.[1], rooms, map_id: map.map }]
  }
  async function callService(domain: string, service: string, data: Record<string, unknown>) {
    const id = String(data.entity_id)
    if (domain === "select" && own[id]) own[id] = [String(data.option), own[id]![1]]
    if (entity && id === entity) {
      const segments = data.segments as number[] | undefined
      if (service === "vacuum_set_cleaning_sequence") set("docked", { cleaning_sequence: data.cleaning_sequence })
      if (service === "vacuum_clean_segment") set("cleaning", { started: true, segment_cleaning: true, active_segments: segments, current_segment: segments?.[0] })
      if (service === "start") set("cleaning", { started: true })
      if (service === "pause") set("paused", {})
      if (service === "return_to_base") set("docked", { started: false, segment_cleaning: false, active_segments: null, current_segment: 0 })
      if (service === "vacuum_clean_segment") stand(segments?.[0])
      if (service === "start" && !own[camera]?.[1].vacuum_position) stand(Number(Object.keys(rooms)[0]))
      if (service === "return_to_base") stand()
    }
    changed()
  }
  return { learn, callService, services: { dreame_vacuum: { vacuum_clean_segment: {}, vacuum_set_cleaning_sequence: {} } } }
}

export function aloneWithVacuum(hass: Hass, house: House, changed: () => void): () => Hass {
  const own: Devices = {}
  const robot = pretendVacuum(own, changed)
  robot.learn(house)
  return () => ({ ...hass, services: robot.services, callService: robot.callService, states: Object.fromEntries(Object.entries(own).map(([id, [state, attributes]]) => [id, { state, attributes, last_updated: "" }])) })
}

import { careOf, chargerOf, levelIn, modeOf, placeIn, segmentsOf, sequenceFor } from "../src/utils/house-scene/house/vacuum"
import type { VacuumPose } from "../src/utils/house-scene/types"
import type { CardConfig, Hass, RoomCommand, VacuumModes, VacuumRooms, VacuumView } from "./types"

const LOST = ["unavailable", "unknown", ""]
const TEXTS: Record<VacuumPose["state"], string> = { cleaning: "Sprząta", returning: "Wraca do stacji", docked: "W stacji", paused: "Wstrzymany", idle: "Czeka", error: "Potrzebuje pomocy", lost: "Nie odpowiada" }
const MODE_TEXTS = { vacuum: "Odkurza", mop: "Mopuje", both: "Odkurza i mopuje" }
const SERVICES: Partial<Record<RoomCommand["do"], string>> = { clean: "start", pause: "pause", dock: "return_to_base" }

const SWEEP_MODES = ["sweeping", "mopping", "sweeping_and_mopping", "mopping_after_sweeping"]
const READY_TRIES = 20
const READY_MS = 400
const DREAME = "dreame_vacuum"
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
function helpersOf(entity: string) {
  const name = entity.split(".")[1]
  return { mode: `select.${name}_cleaning_mode`, genius: `select.${name}_cleangenius`, custom: `switch.${name}_customized_cleaning` }
}

export const vacuumEntities = ({ vacuum }: CardConfig) => [vacuum?.entity, vacuum?.battery, vacuum?.camera, ...(vacuum?.entity ? Object.values(helpersOf(vacuum.entity)) : [])].flatMap((id) => id || [])

export function createVacuum(hass: () => Hass, { vacuum }: CardConfig) {
  const stateOf = (id: string) => hass().states[id]?.state ?? ""
  const ruler = ({ genius, custom }: ReturnType<typeof helpersOf>) => (![...LOST, "off"].includes(stateOf(genius)) ? "genius" : stateOf(custom) === "on" ? "rooms" : undefined)
  function modesOf(entity: string): VacuumModes | undefined {
    const ids = helpersOf(entity)
    const one = hass().states[ids.mode]
    if (!one) return undefined
    const known = SWEEP_MODES.filter((mode) => (one.attributes.options as string[] | undefined)?.includes(mode))
    const ready = !LOST.includes(one.state)
    const by = ready ? undefined : ruler(ids)
    return { now: ready ? one.state : null, all: known.length ? known : SWEEP_MODES.slice(0, 3), ready: ready || !!by, ...(by ? { by } : {}) }
  }
  function roomsIn(entity: string): VacuumRooms | undefined {
    const { states, services } = hass()
    const [robot, map] = [states[entity]?.attributes, states[vacuum?.camera ?? ""]?.attributes]
    if (!services?.[DREAME]?.vacuum_clean_segment) return undefined
    const level = levelIn(vacuum!, map)
    const all = segmentsOf(map, level && vacuum!.maps?.[level]?.fit)
    if (!all.length) return undefined
    const busy = robot?.started === true || ["cleaning", "paused"].includes(stateOf(entity))
    const queue = busy && robot?.segment_cleaning && Array.isArray(robot.active_segments) ? robot.active_segments.map(Number) : []
    return { level, all, ready: !busy && !LOST.includes(stateOf(entity)), queue, now: Number(robot?.current_segment) || null }
  }
  function view(): VacuumView | undefined {
    if (!vacuum?.entity) return undefined
    const { states } = hass()
    const robot = states[vacuum.entity]
    const map = states[vacuum.camera ?? ""]?.attributes
    const raw = robot?.state ?? ""
    const state: VacuumPose["state"] = LOST.includes(raw) ? "lost" : raw in TEXTS ? (raw as VacuumPose["state"]) : "idle"
    const care = careOf(robot?.attributes)
    const washing = care === "washing" && (state === "cleaning" || state === "docked")
    const mode = state === "cleaning" && !washing ? modeOf(robot?.attributes) : undefined
    const text = washing ? "Myje mopy" : care === "drying" && state === "docked" ? "Suszy mopy" : mode ? MODE_TEXTS[mode] : TEXTS[state]
    const battery = Number.parseFloat(String(states[vacuum.battery ?? ""]?.state ?? robot?.attributes.battery_level ?? ""))
    const level = levelIn(vacuum, map)
    const fit = level && vacuum.maps?.[level]?.fit
    const spot = fit ? placeIn(fit, map?.vacuum_position) : null
    const live = fit ? placeIn(fit, chargerOf(map)) : null
    const saved = Object.entries(vacuum.maps ?? {}).find(([, one]) => one.dock)
    const dock = live ? { level: level!, ...live } : saved ? { level: saved[0] as "ground" | "upper", ...saved[1].dock! } : undefined
    return {
      id: vacuum.entity, name: String(robot?.attributes.friendly_name ?? "Odkurzacz"), text, available: state !== "lost",
      battery: Number.isFinite(battery) ? Math.round(Math.min(Math.max(battery, 0), 100)) : null,
      pose: { state, ...(mode ? { mode } : {}), dock, spot: spot ? { level: level!, ...spot } : undefined },
      modes: modesOf(vacuum.entity), rooms: roomsIn(vacuum.entity),
    }
  }
  async function setMode(entity: string, option: string) {
    const ids = helpersOf(entity)
    if (ruler(ids) && LOST.includes(stateOf(ids.mode))) {
      if (![...LOST, "off"].includes(stateOf(ids.genius))) await hass().callService("select", "select_option", { entity_id: ids.genius, option: "off" })
      if (stateOf(ids.custom) === "on") await hass().callService("switch", "turn_off", { entity_id: ids.custom })
      for (let i = 0; i < READY_TRIES && LOST.includes(stateOf(ids.mode)); i++) await pause(READY_MS)
    }
    return hass().callService("select", "select_option", { entity_id: ids.mode, option })
  }
  async function cleanRooms(entity: string, segments: number[]) {
    const order = sequenceFor(segments, hass().states[entity]?.attributes.cleaning_sequence)
    if (order) await hass().callService(DREAME, "vacuum_set_cleaning_sequence", { entity_id: entity, cleaning_sequence: order })
    return hass().callService(DREAME, "vacuum_clean_segment", { entity_id: entity, segments })
  }
  async function act({ do: what, mode, segments }: RoomCommand) {
    if (!vacuum?.entity) return
    if (what === "mode") return mode ? setMode(vacuum.entity, mode) : undefined
    if (what === "clean" && segments?.length) return cleanRooms(vacuum.entity, segments)
    const service = SERVICES[what]
    if (service) return hass().callService("vacuum", service, { entity_id: vacuum.entity })
  }
  return { view, act, knows: (what: RoomCommand["do"]) => what === "mode" || what in SERVICES }
}

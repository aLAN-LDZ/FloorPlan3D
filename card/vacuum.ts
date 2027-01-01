import { careOf, chargerOf, levelIn, modeOf, placeIn } from "../src/utils/house-scene/house/vacuum"
import type { VacuumPose } from "../src/utils/house-scene/types"
import type { CardConfig, Hass, RoomCommand, VacuumView } from "./types"

const LOST = ["unavailable", "unknown", ""]
const TEXTS: Record<VacuumPose["state"], string> = { cleaning: "Sprząta", returning: "Wraca do stacji", docked: "W stacji", paused: "Wstrzymany", idle: "Czeka", error: "Potrzebuje pomocy", lost: "Nie odpowiada" }
const MODE_TEXTS = { vacuum: "Odkurza", mop: "Mopuje", both: "Odkurza i mopuje" }
const SERVICES: Partial<Record<RoomCommand["do"], string>> = { clean: "start", pause: "pause", dock: "return_to_base" }

export const vacuumEntities = ({ vacuum }: CardConfig) => [vacuum?.entity, vacuum?.battery, vacuum?.camera].flatMap((id) => id || [])

export function createVacuum(hass: () => Hass, { vacuum }: CardConfig) {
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
    }
  }
  async function act(what: RoomCommand["do"]) {
    const service = SERVICES[what]
    if (service && vacuum?.entity) return hass().callService("vacuum", service, { entity_id: vacuum.entity })
  }
  return { view, act, knows: (what: RoomCommand["do"]) => what in SERVICES }
}

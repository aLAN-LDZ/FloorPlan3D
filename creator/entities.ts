import type { ButtonSpec, HouseEntities } from "../src/utils/house-scene/house/format"
import { BUTTON_DOMAINS, type DeviceGroup } from "../src/utils/house-scene/house/item"
import { doc } from "./store"

const POWER = ["sensor"]
const YES_NO = ["binary_sensor", "sensor", "input_boolean", "switch"]
const WHO = ["person", "device_tracker", "binary_sensor", "input_boolean"]
const WASTE = ["sensor", "calendar", "input_datetime"]
const GATE = ["cover", "switch", "input_boolean", "binary_sensor"]
export interface Field { key: string; kind?: "many" | "check" | "text"; domains?: string[]; name?: string }

export const SETUP: { id: string; fields: Field[] }[] = [
  { id: "energy", fields: [
    { key: "pv_power", domains: POWER }, { key: "load_power", domains: POWER }, { key: "grid_power", domains: POWER }, { key: "invert_grid", kind: "check" },
    { key: "battery_power", domains: POWER }, { key: "invert_battery", kind: "check" }, { key: "battery_soc", domains: POWER },
  ] },
  { id: "weather", fields: [{ key: "weather", domains: ["weather"] }, { key: "temperatures.na_dworze", domains: ["sensor"], name: "outdoor" }, { key: "wind_speed", domains: ["sensor"] }, { key: "wind_bearing", domains: ["sensor"] }, { key: "outdoor_humidity", domains: ["sensor"] }, { key: "outdoor_pressure", domains: ["sensor"] }] },
  { id: "calendar", fields: [{ key: "calendars", kind: "many", domains: ["calendar"] }, ...["bio", "zmieszane", "papier", "plastik", "szklo"].map((one): Field => ({ key: `waste_${one}`, domains: WASTE }))] },
  { id: "scenes", fields: [{ key: "scenes", kind: "many", domains: ["scene", "script"] }] },
  { id: "card", fields: [{ key: "rooms_3d", kind: "check" }, { key: "show_fps", kind: "check" }, { key: "show_conditions", kind: "check" }] },
  { id: "festive", fields: [{ key: "festive", kind: "check" }, { key: "christmas_tree", domains: ["light", "switch", "input_boolean"] }] },
]
export const personFields = (id: string): Field[] => [{ key: `household.${id}`, domains: WHO, name: "person" }, { key: `household.${id}_battery`, domains: ["sensor"], name: "phone" }]
const CHARGING: Field[] = [{ key: "car_power", domains: POWER }, { key: "car_plugged", domains: YES_NO }]
export const THINGS: Record<string, Field[]> = {
  suv: [...CHARGING, { key: "household.car_2", domains: WHO, name: "car" }], sedan: [{ key: "household.car_1", domains: WHO, name: "car" }],
  septic: [{ key: "septic_level", domains: ["sensor", "input_number", "number"] }], station: SETUP[1]!.fields,
  heatPump: [{ key: "heat_pump_power", domains: POWER }, { key: "heat_pump_defrost", domains: YES_NO }], powerBox: SETUP[0]!.fields, wallbox: CHARGING, water: [{ key: "water_meter", domains: ["sensor"] }],
  inverter: SETUP[0]!.fields.slice(0, 1), battery: SETUP[0]!.fields.slice(4), panels: SETUP[0]!.fields.slice(0, 1),
}
export const DOES: Record<"gate" | "wicket" | "doorbell", Field[]> = {
  gate: [{ key: "driveway_gate", domains: GATE }, { key: "driveway_gate_control", domains: ["cover", "switch", "input_boolean", "button", "input_button", "script"] }],
  wicket: [{ key: "wicket_control", domains: ["lock", "button", "input_button", "script", "switch", "input_boolean", "cover"] }, { key: "wicket", domains: ["binary_sensor", "cover", "lock", "input_boolean"] }],
  doorbell: [{ key: "doorbell_camera", domains: ["camera"] }, { key: "doorbell_ring", domains: ["event", "binary_sensor", "input_boolean", "input_button"] }],
}
export type DeviceKind = "camera" | "doorbell" | "gate" | "garage" | "wicket" | "sensor" | "other"
export const DEVICE_KINDS: DeviceKind[] = ["camera", "doorbell", "gate", "garage", "wicket", "sensor", "other"]
export const DEVICE_GROUPS: { id: DeviceGroup | "other"; icon: string; kinds?: DeviceKind[]; things?: string[] }[] = [
  { id: "cameras", icon: "i-lucide-cctv", kinds: ["camera", "doorbell"] },
  { id: "gates", icon: "i-lucide-fence", kinds: ["gate", "garage", "wicket"] },
  { id: "sensors", icon: "i-lucide-thermometer", kinds: ["sensor"], things: ["station"] },
  { id: "cars", icon: "i-lucide-car", things: ["suv", "sedan", "wallbox"] },
  { id: "heating", icon: "i-lucide-fan", things: ["heatPump"] },
  { id: "utilities", icon: "i-lucide-zap", things: ["panels", "inverter", "battery", "powerBox", "water", "septic"] },
  { id: "home", icon: "i-lucide-tv" },
  { id: "other", icon: "i-lucide-power" },
]
export const KIND_DOMAINS: Partial<Record<DeviceKind, string[]>> = { camera: ["camera"], garage: ["cover", "switch", "input_boolean"], sensor: ["sensor", "binary_sensor", "climate"], other: BUTTON_DOMAINS }
export const outdoorOnly = (kind: DeviceKind) => kind in DOES
const fits = (kind: DeviceKind, entity?: string) => !!entity && !!KIND_DOMAINS[kind]?.includes(entity.split(".")[0]!)
export function kindOf({ does, kind, entity }: ButtonSpec): DeviceKind {
  if (does || kind) return does ?? kind!
  if (entity && entity === valueOf("garage_door")) return "garage"
  return fits("camera", entity) ? "camera" : fits("sensor", entity) ? "sensor" : "other"
}
export function setKind(one: ButtonSpec, kind: DeviceKind) {
  delete one.does
  delete one.kind
  if (kind in DOES) {
    delete one.entity
    one.does = kind as ButtonSpec["does"]
    return
  }
  one.kind = kind as ButtonSpec["kind"]
  const garage = valueOf("garage_door") as string | undefined
  if (kind === "garage" && fits(kind, garage)) one.entity = garage
  else if (!fits(kind, one.entity)) delete one.entity
  else if (kind === "garage") setValue("garage_door", one.entity)
}
export const roomFields = (id: string): Field[] => [
  { key: `temperatures.${id}`, kind: "many", domains: ["sensor", "climate"], name: "room_temperatures" },
  { key: `rooms.${id}`, kind: "many", domains: ["light", "switch", "input_boolean", "fan", "media_player", "cover", "climate", "scene", "script", "button", "input_button", "sensor", "binary_sensor"], name: "room_devices" },
  { key: `presence.${id}`, kind: "many", domains: ["binary_sensor", "input_boolean"], name: "room_presence" },
]
export const zoneFields = (id: string): Field[] => [{ key: `presence.${id}`, kind: "many", domains: ["binary_sensor", "input_boolean"], name: "zone_motion" }]
export const doorField = (id: string): Field[] => [{ key: `doors.${id}`, domains: ["binary_sensor", "cover", "input_boolean"], name: "door" }]
export const GARAGE: Field[] = [{ key: "garage_door", domains: GATE }]

type Tree = Record<string, any>
export function valueOf(key: string) {
  const [first, second] = key.split(".") as [string, string?]
  const one = (doc.house?.entities as Tree | undefined)?.[first]
  return second ? one?.[second] : one
}
export function setValue(key: string, value: unknown) {
  if (key === "garage_door" && value) for (const one of doc.house!.buttons ?? []) if (kindOf(one) === "garage" && fits("garage", value as string)) one.entity = value as string
  const [first, second] = key.split(".") as [string, string?]
  const all = (doc.house!.entities ??= {}) as HouseEntities & Tree
  const at: Tree = second ? (all[first] ??= {}) : all
  if (value === undefined || value === "" || value === false || (Array.isArray(value) && !value.length)) delete at[second ?? first]
  else at[second ?? first] = value
  if (second && !Object.keys(at).length) delete all[first]
}
export function renameRoom(old: string, id: string) {
  const all = doc.house!.entities
  for (const part of [all?.rooms, all?.temperatures, all?.presence]) if (part?.[old] !== undefined) {
    part[id] = part[old]!
    delete part[old]
  }
}

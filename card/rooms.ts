import { BUTTON_DOMAINS, ITEM_DOMAINS } from "../src/utils/house-scene/house/item"
import { BUTTON, DOORS, GARAGE_ID, HOUSE, ITEM, ROOMS, SIGHTS, TREE_ID, YARD } from "../src/utils/house-scene/building/plan"
import type { Presence, RoomDevice } from "../src/utils/house-scene/types"
import { createSightings, HOLD_MS, isEvent, wantedKind, type Sighting } from "./sightings"
import type { ButtonView, CardConfig, Hass, HassState, RoomCommand, SceneView } from "./types"

const KINDS: Record<string, RoomDevice["kind"]> = {
  light: "light", switch: "switch", input_boolean: "switch", fan: "switch", media_player: "media", cover: "cover", climate: "climate",
  scene: "run", script: "run", button: "run", input_button: "run", sensor: "sensor", binary_sensor: "sensor",
}
const domainOf = (id: string) => id.split(".")[0]!
export const ROOM_IDS = ROOMS.map(({ id }) => id)
/** Wszystko, co ma czujniki obecności: pokoje i pola widzenia kamer. */
export const PLACE_IDS = [...ROOM_IDS, ...SIGHTS.map(({ id }) => id)]
const LIGHT_IDS = [...YARD.map(({ id }) => id as string), ...ROOM_IDS]

const lightIds = (config: CardConfig, room: string) => [config.lights?.[room] ?? []].flat()
const TEMPERATURE_DOMAINS = ["sensor", "climate"]
const temperatureIds = (config: CardConfig, room: string) => [config.temperatures?.[room] ?? []].flat().filter((id) => id && TEMPERATURE_DOMAINS.includes(domainOf(id)))
const listOf = (ids: unknown) => (Array.isArray(ids) ? [...new Set(ids)].filter((id): id is string => typeof id === "string") : [])
const itemIds = ({ entities }: { entities?: unknown }) => listOf(entities).filter((id) => ITEM_DOMAINS.includes(domainOf(id)))
const itemEntities = ({ items = [] }: CardConfig) => [...new Set(items.flatMap(itemIds))]
const isCamera = (id: string) => domainOf(id) === "camera"
const pressable = (entity: string | undefined): entity is string => !!entity && BUTTON_DOMAINS.includes(domainOf(entity))
const menus = Object.fromEntries(HOUSE.levels.flatMap(({ rooms }) => rooms).flatMap(({ id, menu }) => (listOf(menu).length ? [[id, listOf(menu).filter((one) => one.startsWith(ITEM) || ITEM_DOMAINS.includes(domainOf(one)))]] : []))) as Record<string, string[]>
const movers = new Set([...HOUSE.outside.gates ?? [], ...(HOUSE.outside.garages ?? []).flatMap((one) => [one, ...one.more ?? []]), ...HOUSE.levels.flatMap(({ openings }) => openings)].flatMap(({ button }) => button ?? []))
const buttonEntities = ({ buttons = [] }: CardConfig) => buttons.map(({ entity }) => entity).filter(pressable).filter((id) => !isCamera(id))
const menuEntities = Object.values(menus).flat().filter((id) => !id.startsWith(ITEM))
const menuLights = (room: string) => (menus[room] ?? []).filter((id) => domainOf(id) === "light")
const idsOf = (config: CardConfig, room: string) => {
  const used = itemEntities(config)
  return [...new Set([room === GARAGE_ID ? config.garage_door ?? [] : [], room === TREE_ID ? config.christmas_tree || [] : [], lightIds(config, room), menuLights(room), temperatureIds(config, room), [config.rooms?.[room] ?? []].flat().filter((id) => !used.includes(id))].flat())].filter((id) => KINDS[domainOf(id)])
}
export const roomEntities = (config: CardConfig) => [...new Set([...LIGHT_IDS.flatMap((room) => idsOf(config, room)), ...itemEntities(config), ...buttonEntities(config), ...menuEntities])]

export const sceneEntities = (config: CardConfig) => [config.scenes ?? []].flat().filter((id) => ["scene", "script"].includes(domainOf(id)))
export const doorEntities = (config: CardConfig) => DOORS.flatMap(({ id }) => config.doors?.[id] || [])
const sightIds = ({ buttons = [] }: CardConfig, place: string) => listOf(buttons.find(({ id }) => BUTTON + id === place)?.sight?.sensors)
export const presenceIds = (config: CardConfig, place: string) => (place.startsWith(BUTTON) ? sightIds(config, place) : [config.presence?.[place] ?? []].flat().filter(Boolean))
/** Na które typy zdarzeń reaguje to miejsce; `undefined` = na wszystkie. */
export const presenceKinds = ({ buttons = [] }: CardConfig, place: string) => buttons.find(({ id }) => BUTTON + id === place)?.sight?.kinds
export const presenceEntities = (config: CardConfig) => PLACE_IDS.flatMap((room) => presenceIds(config, room))
const GATE_DOMAINS = ["cover", "switch", "input_boolean", "button", "input_button", "script"]
const gateControl = (config: CardConfig) => [config.driveway_gate_control, config.driveway_gate].find((id) => id && GATE_DOMAINS.includes(domainOf(id)))
export const gateEntities = (config: CardConfig) => [...new Set([config.driveway_gate, gateControl(config)])].filter((id): id is string => !!id && !!KINDS[domainOf(id)])
const opened = (one: HassState | undefined) => (!one || ["unavailable", "unknown", ""].includes(one.state) ? undefined : ["on", "open", "opening", "closing"].includes(one.state))

const ON_OFF: Record<string, [on: string, off: string]> = {
  door: ["otwarte", "zamknięte"], window: ["otwarte", "zamknięte"], opening: ["otwarte", "zamknięte"], garage_door: ["otwarte", "zamknięte"],
  motion: ["ruch", "spokój"], occupancy: ["ktoś jest", "pusto"], presence: ["ktoś jest", "pusto"], moisture: ["zalanie", "sucho"], smoke: ["dym", "w porządku"],
}
function describe(id: string, one: HassState | undefined, isLight: boolean): RoomDevice {
  const domain = domainOf(id)
  const kind = isLight ? "light" : KINDS[domain]!
  const a = one?.attributes ?? {}
  const state = one?.state ?? "unavailable"
  const available = !!one && state !== "unavailable" && (kind === "run" || state !== "unknown")
  const device: RoomDevice = { id, kind, available, name: a.friendly_name ?? id, on: available && !["off", "closed", "standby", "idle", "unknown"].includes(state) }
  if (kind === "light") {
    const [r, g, b] = a.rgb_color ?? []
    if (device.on && b !== undefined) device.color = (r << 16) | (g << 8) | b
    device.dimmable = (a.supported_color_modes ?? []).some((mode: string) => mode !== "onoff")
    if (device.on && a.brightness != null) device.level = a.brightness / 255
  }
  if (kind === "cover" && ["garage", "gate", "door"].includes(a.device_class)) device.careful = true
  if (kind === "cover" && (state === "opening" || state === "closing")) device.moving = state
  if (kind === "cover" && a.current_position != null) device.level = a.current_position / 100
  if (kind === "climate") Object.assign(device, { target: a.temperature ?? undefined, current: a.current_temperature ?? undefined, min: a.min_temp ?? 7, max: a.max_temp ?? 35, step: a.target_temp_step ?? 0.5 })
  if (kind === "sensor") {
    const number = Number(state)
    device.value = !available ? "–"
      : domain === "binary_sensor" ? (ON_OFF[a.device_class] ?? ["tak", "nie"])[state === "on" ? 0 : 1]
        : a.device_class === "timestamp" && !Number.isNaN(Date.parse(state)) ? new Date(state).toLocaleString("pl", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
        : `${state !== "" && Number.isFinite(number) ? number.toLocaleString("pl", { maximumFractionDigits: 1 }) : state}${a.unit_of_measurement ? ` ${a.unit_of_measurement}` : ""}`
  }
  return device
}

export function createRooms(hass: () => Hass, config: CardConfig, draft = false, sightings: (id: string) => Sighting[] = createSightings(hass)) {
  const allowed = new Set([...roomEntities(config), ...sceneEntities(config)])
  function markTemperature(room: string, devices: RoomDevice[]) {
    const chosen = temperatureIds(config, room)
    const pick = (kind: RoomDevice["kind"], fits = (_: RoomDevice) => true) => devices.find((one) => one.kind === kind && chosen.includes(one.id)) ?? devices.find((one) => one.kind === kind && fits(one))
    const thermostat = pick("climate")
    const thermometer = thermostat ? devices.find((one) => one.kind === "sensor" && chosen.includes(one.id)) : pick("sensor", ({ value }) => !!value?.endsWith("°C"))
    const main = thermostat ?? thermometer
    if (!main) return devices
    main.temperature = true
    if (!thermostat || !thermometer) {
      if (!thermostat) main.current = numberOf(main.id)
      return devices
    }
    thermostat.current = numberOf(thermometer.id) ?? thermostat.current
    return devices.filter((one) => one !== thermometer)
  }
  function numberOf(id: string) {
    const value = Number.parseFloat(hass().states[id]?.state ?? "")
    return Number.isFinite(value) ? Math.round(value * 10) / 10 : undefined
  }
  const list = () => {
    const { states } = hass()
    const all: Record<string, RoomDevice[]> = {}
    for (const room of LIGHT_IDS) {
      const lights = [...lightIds(config, room), ...menuLights(room)]
      const devices = idsOf(config, room).map((id) => describe(id, states[id], lights.includes(id)))
      if (devices.length) all[room] = markTemperature(room, devices)
    }
    const tree = all[TREE_ID]?.find(({ id }) => id === config.christmas_tree)
    if (tree) Object.assign(tree, { tree: true, kind: "switch", name: "Choinka", dimmable: false })
    const gate = all[GARAGE_ID]?.find(({ id }) => (config.garage_door ? id === config.garage_door : domainOf(id) === "cover" && states[id]?.attributes.device_class === "garage"))
    if (gate) Object.assign(gate, { gate: true, careful: true })
    for (const placed of config.items ?? []) {
      const members = itemIds(placed).map((id) => describe(id, states[id], domainOf(id) === "light"))
      if (!members.length || (placed.room && !ROOM_IDS.includes(placed.room))) continue
      const item = HOUSE.library?.[placed.item]
      ;(all[placed.room] ??= []).push({
        id: ITEM + placed.id, kind: "item", name: placed.name || item?.name.pl || members[0]!.name, icon: item?.icon ?? (placed.item === "recuperator" ? "wind" : undefined), available: true,
        on: members.some(({ kind, on }) => on && kind !== "sensor"), members,
      })
    }
    for (const [room, { on, since }] of Object.entries(presence())) {
      if (!ROOM_IDS.includes(room)) continue
      const from = new Date(since)
      const time = from.toDateString() === new Date().toDateString() ? from.toLocaleTimeString("pl", { hour: "2-digit", minute: "2-digit" }) : from.toLocaleDateString("pl", { day: "numeric", month: "short" })
      ;(all[room] ??= []).unshift({ id: `presence.${room}`, name: "Obecność", kind: "sensor", on, available: true, value: on ? "ktoś jest" : since ? `pusto od ${time}` : "pusto" })
    }
    for (const { id, name, room } of DOORS) {
      const sensor = config.doors?.[id]
      if (!sensor || all[room]?.some((one) => one.id === sensor)) continue
      const open = opened(states[sensor])
      ;(all[room] ??= []).push({ id: sensor, name, kind: "sensor", on: !!open, available: open !== undefined, value: open === undefined ? "–" : open ? "otwarte" : "zamknięte" })
    }
    return all
  }
  const menu = (all = list()): Record<string, RoomDevice[]> => Object.fromEntries(Object.entries(menus).map(([room, ids]) => [room, ids.flatMap((id) => {
    const known = all[room]?.find((one) => one.id === id) ?? Object.values(all).flat().find((one) => one.id === id)
    return known ? [known] : id.startsWith(ITEM) ? [] : [describe(id, hass().states[id], domainOf(id) === "light")]
  })]))
  const FIXED = { gate: "Brama wjazdowa", wicket: "Furtka", doorbell: "Domofon" }
  function buttonViews(all = list()): ButtonView[] {
    const { states } = hass()
    const lights = Object.values(config.lights ?? {}).flat()
    return (config.buttons ?? []).filter(({ entity, does, hidden }) => !hidden && (draft || does || pressable(entity))).map(({ id, entity, name, view, room, does, icon, lamp }) => {
      const one = { id, view, room, does, icon, zone: typeof lamp === "string" ? lamp : undefined }
      if (does) return { ...one, camera: does === "doorbell" ? "domofon" : undefined, device: { id: BUTTON + id, kind: "run", on: false, available: does !== "doorbell" || !!states[config.doorbell_camera ?? ""], name: name || FIXED[does] } }
      if (!pressable(entity)) return { ...one, device: { id: BUTTON + id, kind: "run", on: false, available: false, name: name || "Wybierz, co ma robić ten przycisk" } }
      if (isCamera(entity)) return { ...one, camera: BUTTON + id, device: { id: entity, kind: "run", on: false, available: !!states[entity], name: name || String(states[entity]?.attributes.friendly_name ?? entity) } }
      const known = all[room ?? ""]?.find((other) => other.id === entity && (other.temperature || other.gate || other.tree))
      const device = known ?? describe(entity, states[entity], lights.includes(entity) || domainOf(entity) === "light")
      if (device.kind === "climate" || (device.kind === "sensor" && states[entity]?.attributes.unit_of_measurement === "°C")) Object.assign(device, { temperature: true, current: device.kind === "climate" ? device.current : numberOf(entity) })
      return { ...one, device: { ...device, name: name || device.name } }
    })
  }
  function presence(): Record<string, Presence> {
    const { states } = hass()
    return Object.fromEntries(PLACE_IDS.flatMap((room) => {
      const known = presenceIds(config, room).flatMap((id) => (states[id] && !["unavailable", "unknown"].includes(states[id].state) ? [{ ...states[id], id }] : []))
      if (!known.length) return []
      const sensors = known.filter((one) => !isEvent(one.id))
      const events = known.filter((one) => isEvent(one.id))
      const seen = events.flatMap(({ id }) => sightings(id)).filter((one) => wantedKind(presenceKinds(config, room), one)).sort((a, b) => b.at - a.at)
      const on = !!seen.length || sensors.some((one) => one.state === "on")
      const changed = sensors.filter((one) => (one.state === "on") === on).map((one) => Date.parse(one.last_changed ?? one.last_updated) || 0)
      const times = [...changed, ...(on ? seen.map(({ at }) => at) : events.map(({ state }) => Date.parse(state) || 0))]
      const kinds = [...new Set(seen.flatMap(({ kind }) => kind ?? []))]
      return [[room, { on, since: on ? Math.min(...times) : Math.max(...times), ...(kinds.length ? { kinds } : {}), ...(seen[0] ? { until: seen[0].at + HOLD_MS } : {}) }]]
    }))
  }
  const doors = () => Object.fromEntries(DOORS.flatMap(({ id }) => {
    const sensor = config.doors?.[id]
    return sensor ? [[id, opened(hass().states[sensor]) ?? true]] : []
  }))
  const drivewayGate = () => {
    const [id] = gateEntities(config)
    if (!id) return undefined
    const { states } = hass()
    const gate = describe(id, states[id], false)
    if (gate.kind === "run") gate.on = false
    const control = gateControl(config)
    if (control) gate.operable = describe(control, states[control], false).available
    return gate
  }
  function moveGate() {
    const id = gateControl(config)
    if (!id) return
    const domain = domainOf(id)
    const call = (service: string, where = domain) => hass().callService(where, service, { entity_id: id })
    if (domain.endsWith("button")) return call("press")
    if (domain === "script") return call("turn_on")
    if (domain !== "cover") return call("toggle", "homeassistant")
    const drive = describe(id, hass().states[id], false)
    if (drive.moving) return call("stop_cover")
    const gate = drivewayGate()
    return call((gate?.available ? gate : drive).on ? "close_cover" : "open_cover")
  }
  async function act({ ids, do: what, value }: RoomCommand) {
    if (what === "gate") return moveGate()
    const known = ids.filter((id) => allowed.has(id))
    if (!known.length) return
    const call = (domain: string, service: string, data: Record<string, unknown> = {}) => hass().callService(domain, service, { ...data, entity_id: known })
    switch (what) {
      case "on": return call("homeassistant", "turn_on")
      case "off": return call("homeassistant", "turn_off")
      case "brightness": return call("light", "turn_on", { brightness_pct: Math.min(Math.max(Math.round((value ?? 1) * 100), 1), 100) })
      case "open": return call("cover", "open_cover")
      case "close": return call("cover", "close_cover")
      case "stop": return call("cover", "stop_cover")
      case "temperature": return call("climate", "set_temperature", { temperature: value })
      case "run": {
        const domain = domainOf(known[0]!)
        return call(domain, domain.endsWith("button") ? "press" : "turn_on")
      }
    }
  }
  const gates = (): Record<string, RoomDevice> => Object.fromEntries((config.buttons ?? []).flatMap(({ id, entity }) => (movers.has(id) && entity && KINDS[domainOf(entity)] ? [[id, describe(entity, hass().states[entity], false)]] : [])))
  const scenes = (): SceneView[] => sceneEntities(config).flatMap((id) => {
    const one = hass().states[id]
    return one && one.state !== "unavailable" ? [{ id, name: String(one.attributes.friendly_name ?? id), at: Date.parse(one.state) || 0 }] : []
  })
  return { list, menu, buttons: buttonViews, doors, drivewayGate, gates, presence, scenes, act }
}

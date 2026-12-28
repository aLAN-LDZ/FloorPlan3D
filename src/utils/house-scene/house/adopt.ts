import type { ButtonSpec, House, HouseEntities, Point, Rect, RoomSpec, YardZone } from "./format"
import { groundsOf } from "./grounds"
import { CM, plotOf } from "./plot"
import { freeItemId } from "./upgrade"

type Ids = string[] | string
export interface OldSettings extends HouseEntities {
  lights?: Record<string, Ids>
  cameras?: Record<string, string>
  outdoor_temperature?: string
}
type States = Record<string, { attributes: Record<string, any> } | undefined>

export const SCREEN_KEYS = ["type", "height", "tablet_battery", "tablet_charging", "dim_after", "dim_brightness", "doorbell_volume", "doorbell_quiet_from", "doorbell_quiet_to"] as const
const DROPPED = ["lights", "cameras", "outdoor_temperature", "controls"]
const ZONES: YardZone[] = ["przed_domem", "lampki_ogrodowe", "taras"]
const SWITCHES = ["light", "switch", "input_boolean"]
const CONTROLS = ["cover", "switch", "input_boolean", "button", "input_button", "script"]
const ON_WALL = ["switch", "input_boolean", "fan", "media_player", "cover", "scene", "script", "button", "input_button"]
export const LAMP_DROPS: Partial<Record<string, number>> = { globes: 95, bar: 110, pendant: 45 }

const domainOf = (id: string) => id.split(".")[0]!
const listOf = (ids: Ids | undefined) => [ids ?? []].flat().filter(Boolean)
const areaOf = ([x0, x1, z0, z1]: Rect) => (x1 - x0) * (z1 - z0)
const widest = ({ inside }: Pick<RoomSpec, "inside">) => inside.reduce((best, one) => (areaOf(one) > areaOf(best) ? one : best))
const within = ({ inside }: Pick<RoomSpec, "inside">, x: number, z: number, slack = 0) => inside.some(([x0, x1, z0, z1]) => x > x0 - slack && x < x1 + slack && z > z0 - slack && z < z1 + slack)

export function lampPlaces(room: Pick<RoomSpec, "inside" | "lamp">, count: number): Point[] {
  const [x0, x1, z0, z1] = widest(room)
  const [x, z] = room.lamp?.at ?? [(x0 + x1) / 2, (z0 + z1) / 2]
  const along = x1 - x0 > z1 - z0
  const [from, to, middle] = along ? [x0, x1, x] : [z0, z1, z]
  const gap = Math.min(100, (Math.min(middle - from, to - middle) * 2 - 50) / Math.max(count - 1, 1))
  return Array.from({ length: count }, (_, i) => {
    const shift = (i - (count - 1) / 2) * gap
    return along ? [x + shift, z] : [x, z + shift]
  })
}

export function adopt(house: House, old: OldSettings, states: States = {}): House {
  if (house.entities) return house
  const entities = Object.fromEntries(Object.entries(old).filter(([key]) => !DROPPED.includes(key) && !(SCREEN_KEYS as readonly string[]).includes(key))) as HouseEntities
  if (old.outdoor_temperature && !old.temperatures?.na_dworze) entities.temperatures = { ...old.temperatures, na_dworze: old.outdoor_temperature }

  const buttons: ButtonSpec[] = (house.buttons ?? []).map((one) => ({ ...one }))
  const mine = new Set(buttons.map(({ entity }) => entity))
  const add = (kind: string, level: ButtonSpec["level"], [x, h, z]: readonly [number, number, number], more: Partial<ButtonSpec>) =>
    buttons.push({ id: freeItemId(buttons, kind), level, at: [Math.round(x), Math.round(h), Math.round(z)], ...more })

  const rooms = house.levels.flatMap((level) => level.rooms.map((room) => ({ ...room, level })))
  const power = house.equipment.room ?? rooms.find(({ kind }) => kind === "garage")?.id
  let items = house.items
  const recuperator = items?.find((one) => one.item === "recuperator" && !one.entities?.length)
  if (recuperator && power) {
    const fan = listOf(old.rooms?.[power]).find((id) => ON_WALL.includes(domainOf(id)) && (domainOf(id) === "fan" || /rekuperat|recuperat|airpack|thessla|wentylac/i.test(`${id} ${states[id]?.attributes.friendly_name ?? ""}`)))
    if (fan) items = items!.map((one) => (one === recuperator ? { ...one, entities: [fan] } : one))
  }
  const inItems = new Set((items ?? []).flatMap((one) => one.entities ?? []))

  for (const room of rooms) {
    const { level } = room
    const listed = listOf(old.rooms?.[room.id]).filter((id) => !inItems.has(id))
    const here = buttons.filter((one) => one.level === level.id && one.entity && within(room, one.at[0], one.at[2]) && domainOf(one.entity) === "light")
    const lights = [...new Set([
      ...listOf(old.lights?.[room.id]).filter((id) => SWITCHES.includes(domainOf(id))), ...here.map(({ entity }) => entity!), ...listed.filter((id) => domainOf(id) === "light"),
    ])].filter((id) => id !== old.christmas_tree)
    const { heights } = house
    const base = level.id === "upper" ? heights.upper ?? heights.ceiling + 34 : room.kind === "garage" ? heights.garage ?? 0 : 0
    const ceiling = (level.id === "upper" ? heights.upperCeiling ?? base + 265 : heights.ceiling) - base
    const drop = room.lamp?.drop ?? LAMP_DROPS[room.lamp?.style ?? ""] ?? 0
    lampPlaces(room, lights.length).forEach((lamp, i) => {
      const own = here.find(({ entity }) => entity === lights[i])
      if (own) own.lamp ??= lamp
      else add("light", level.id, [lamp[0], ceiling - drop - 10, lamp[1]], { entity: lights[i]!, lamp, ...(mine.has(lights[i]!) ? { hidden: true } : {}) })
    })

    const [x0, x1, z0, z1] = widest(room)
    const clear = ([x, z]: Point): Point => {
      const near = ([a, b]: Point) => Math.hypot(a - x, b - z)
      const spots = [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((u) => [0.1, 0.3, 0.5, 0.7, 0.9].map((v): Point => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v])).sort((a, b) => near(a) - near(b))
      const taken = buttons.filter((one) => one.level === level.id && !one.hidden)
      for (const gap of [110, 80, 55]) {
        const free = [[x, z] as Point, ...spots].find(([a, b]) => taken.every(({ at }) => Math.hypot(at[0] - a, at[2] - b) >= gap))
        if (free) return free
      }
      return [x, z]
    }
    const temperatures = [...listOf(old.temperatures?.[room.id]), ...listed.filter((id) => domainOf(id) === "climate" || states[id]?.attributes.unit_of_measurement === "°C")]
    const warm = temperatures.find((id) => domainOf(id) === "climate") ?? temperatures[0]
    if (warm && !mine.has(warm)) {
      const [lx, lz] = [(x0 + x1) / 2, (z0 + z1) / 2]
      const away = ([x, z]: Point) => Math.abs(Math.hypot(x - lx, z - lz) - 130)
      const [x, z] = [0.2, 0.5, 0.8].flatMap((u) => [0.2, 0.5, 0.8].map((v): Point => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v])).sort((a, b) => away(a) - away(b)).map(clear)[0]!
      add("temperature", level.id, [x, 155, z], { entity: warm })
    }

    const walls = [[x1 - 25, (z0 * 2 + z1) / 3], [x0 + 25, (z0 + z1 * 2) / 3], [(x0 + x1 * 2) / 3, z1 - 25], [(x0 * 2 + x1) / 3, z0 + 25]] as const
    const windows = level.openings.filter(({ kind }) => kind === "window" || kind === "sliding").flatMap((one) => {
      const wall = level.walls.find(({ id }) => id === one.wall)
      if (!wall) return []
      const k = wall.from[1] === wall.to[1] ? 0 : 1
      const along = wall.from[k] + (Math.sign(wall.to[k] - wall.from[k]) || 1) * (one.at + one.width / 2)
      const spot: Point = k ? [wall.from[0], along] : [along, wall.from[1]]
      return within(room, ...spot, wall.thick / 2 + 5) ? [spot] : []
    })
    const screen = items?.find((one) => one.room === room.id && /(^|-)tv(-|$)/.test(one.item))
    let used = 0
    for (const id of new Set(listed)) {
      const domain = domainOf(id)
      if (!ON_WALL.includes(domain) || lights.includes(id) || mine.has(id) || id === old.garage_door || id === old.christmas_tree) continue
      const pane = domain === "cover" ? windows.shift() : undefined
      const spot = pane ?? (domain === "media_player" && screen ? screen.at : undefined) ?? walls[used % walls.length]!
      if (spot === walls[used % walls.length]) used++
      const inside = ([x, z]: readonly number[]): Point => [Math.min(Math.max(x!, x0 + 5), x1 - 5), Math.min(Math.max(z!, z0 + 5), z1 - 5)]
      const [x, z] = clear(inside(spot))
      add("button", level.id, [x, 125 + Math.floor(used / 5) * 35, z], { entity: id })
    }
  }

  const ground = house.levels.find(({ id }) => id === "ground")!
  if (old.christmas_tree && house.tree && !mine.has(old.christmas_tree)) {
    const { room, at: [x, z] } = house.tree
    const home = rooms.find(({ id }) => id === room)
    if (home) add("button", home.level.id, [within(home, x + 72, z) ? x + 72 : x - 72, 45, z], { entity: old.christmas_tree })
  }
  const garage = ground.openings.find(({ kind }) => kind === "garage")
  const wall = garage && ground.walls.find(({ id }) => id === garage.wall)
  if (old.garage_door && ON_WALL.includes(domainOf(old.garage_door)) && garage && wall && !mine.has(old.garage_door)) {
    const k = wall.from[1] === wall.to[1] ? 0 : 1
    const along = wall.from[k] + (Math.sign(wall.to[k] - wall.from[k]) || 1) * (garage.at + garage.width / 2)
    const [x, z]: Point = k ? [wall.from[0], along] : [along, wall.from[1]]
    const spot = ([[0, -60], [0, 60], [-60, 0], [60, 0]] as const).map(([dx, dz]): Point => [x + dx, z + dz]).find(([a, b]) => rooms.some((room) => room.level === ground && within(room, a, b)))
    if (spot) add("button", "ground", [spot[0], 150, spot[1]], { entity: old.garage_door })
  }

  for (const zone of ZONES) listOf(old.lights?.[zone]).filter((id) => SWITCHES.includes(domainOf(id)) && id !== old.christmas_tree).forEach((entity, i) => {
    const own = buttons.find((one) => one.entity === entity && mine.has(entity))
    const [x, h, z] = house.outside.buttons[zone]
    if (own) own.lamp ??= zone
    else add("light", "ground", [x + i * 70, h, z], { entity, lamp: zone })
  })
  for (const { id, name, button } of house.outside.cameras ?? []) {
    const entity = old.cameras?.[id]
    if (entity && !mine.has(entity)) add("camera", "ground", button, { entity, name })
  }
  const { toPlan, size } = plotOf(house)
  const { drive, wicket, exit, intercom } = groundsOf(house)
  const atFence = (does: NonNullable<ButtonSpec["does"]>, x: number, high: number, along = x) => {
    const [px, pz] = toPlan(x, size.middle + Math.sqrt((size.radius - 0.24) ** 2 - along ** 2))
    if (!buttons.some((one) => one.does === does)) add(does, "ground", [px, high / CM + house.heights.terrain, pz], { does })
  }
  if ([old.driveway_gate_control, old.driveway_gate].some((id) => id && CONTROLS.includes(domainOf(id)))) atFence("gate", (drive[0] + drive[1]) / 2, 0.88)
  if (old.wicket_control || (old.wicket && domainOf(old.wicket) !== "binary_sensor")) atFence("wicket", wicket[1] - 0.05, 0.68, exit)
  if (old.doorbell_camera) atFence("doorbell", intercom, 0.92)

  return { ...house, ...(items ? { items } : {}), entities, ...(buttons.length ? { buttons } : {}) }
}

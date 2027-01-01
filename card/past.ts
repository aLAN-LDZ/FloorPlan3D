import type { SceneWeather, SceneWind } from "../src/utils/house-scene/types"
import { cameraEntities } from "./cameras"
import { createData, ENTITY_KEYS } from "./data"
import { outdoorId } from "./snow"
import { createWicket, doorbellEntities } from "./doorbell"
import { createHousehold, householdEntities, nameOf } from "./household"
import { createRooms, doorEntities, gateEntities, presenceEntities, roomEntities } from "./rooms"
import { isEvent, PAST_HOLD_MS, sightingsOf } from "./sightings"
import { createWater, waterAt, type WaterNow } from "./water"
import type { CardConfig, Hass, HassState, HouseHost } from "./types"

const SPAN_MS = 24 * 3_600_000
const RICH = new Set(["light", "cover", "climate", "weather", "media_player", "fan", "event"])
const domainOf = (id: string) => id.split(".")[0]!
const APART_MS = 3 * 60_000

export interface PastMoment {
  at: number
  rooms: ReturnType<HouseHost["rooms"]>
  doors: ReturnType<HouseHost["doors"]>
  drivewayGate: ReturnType<HouseHost["drivewayGate"]>
  gates: ReturnType<HouseHost["gates"]>
  presence: ReturnType<HouseHost["presence"]>
  household: ReturnType<HouseHost["household"]>
  wicketOpen: boolean
  known: boolean
  power: { pv: number; load: number; grid: number; battery: number; soc: number }
  loads: { car: { power: number | null; plugged: boolean } | null; heatPump: { power: number | null; defrost: number | null } | null; septic: { level: number | null } | null; water: WaterNow | null }
  weather: { temperature: number; description: string; scene: SceneWeather } | null
  wind: SceneWind
}
export interface PastEvent { at: number; text: string }
export interface Past {
  from: number
  to: number
  events: PastEvent[]
  at: (ms: number) => PastMoment
  /** Kiedy odkurzacz sprzątał albo wracał do stacji: [od, do] w ms, po kolei. */
  cleaning: [from: number, to: number][]
  opened: (after: number, until: number) => string[]
}

interface Row { s: string; a?: Record<string, any>; lu: number; lc?: number }

const known = (state: string | undefined) => state !== undefined && state !== "unavailable" && state !== "unknown"
export function rowAt<T extends { lu: number }>(rows: readonly T[], seconds: number): T | undefined {
  let [low, high] = [0, rows.length - 1]
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (rows[middle]!.lu <= seconds) low = middle
    else high = middle - 1
  }
  return rows[low]
}

const open = (state: string) => ["on", "open", "opening", "unlocked"].includes(state)
function openingsOf(rows: Record<string, Row[]>, config: CardConfig) {
  const sensors = [...Object.entries(config.doors ?? {}), ["wicket", config.wicket] as const]
  return sensors.flatMap(([id, sensor]) => {
    let before: string | undefined
    return (rows[sensor ?? ""] ?? []).flatMap(({ s, lu }) => {
      if (!known(s)) return []
      const swung = before !== undefined && open(s) && !open(before)
      before = s
      return swung ? [{ id, at: lu * 1000 }] : []
    })
  })
}

const SWEEPING = ["cleaning", "returning", "paused"]
export function cleaningOf(rows: readonly Row[], until: number) {
  const spans: [number, number][] = []
  rows.forEach(({ s, lu }, i) => {
    if (!SWEEPING.includes(s)) return
    const [from, to] = [lu * 1000, (rows[i + 1]?.lu ?? until / 1000) * 1000]
    if (spans.length && from - spans.at(-1)![1] < 1000) spans.at(-1)![1] = to
    else spans.push([from, to])
  })
  return spans
}

function eventsOf(rows: Record<string, Row[]>, hass: Hass, config: CardConfig): PastEvent[] {
  const found: PastEvent[] = []
  const follow = (id: string | undefined, say: (state: string, before: string) => string | false) => {
    let before: string | undefined
    let last = -Infinity
    for (const { s, lu } of rows[id ?? ""] ?? []) {
      if (!known(s)) continue
      const text = before !== undefined && s !== before && say(s, before)
      before = s
      if (!text) continue
      const at = lu * 1000
      if (at - last > APART_MS) found.push({ at, text })
      last = at
    }
  }
  const home = (state: string) => state === "home" || state === "on"
  for (const [who, name] of (config.people ?? []).map((one) => [one.id, nameOf(hass, config, one)] as const)) follow(config.household?.[who], (now, before) => home(now) !== home(before) && `${name} ${home(now) ? "wraca" : "wychodzi"}`)
  for (const [id, text] of [[config.driveway_gate, "Brama wjazdowa się otwiera"], [config.garage_door, "Garaż się otwiera"], [config.wicket, "Furtka się otwiera"]] as const) follow(id, (now, before) => open(now) && !open(before) && before !== "closing" && text)
  follow(config.doorbell_ring, (now) => (["event", "input_button"].includes(domainOf(config.doorbell_ring!)) || now === "on") && "Dzwonek domofonu")
  return found.sort((a, b) => a.at - b.at)
}

export function createPast(hass: () => Hass, config: CardConfig) {
  return async (): Promise<Past> => {
    const to = Date.now()
    const from = to - SPAN_MS
    const cameras = new Set(cameraEntities(config))
    const ids = [...new Set([
      ...ENTITY_KEYS.map((key) => config[key]), outdoorId(config), ...roomEntities(config), ...doorEntities(config), ...presenceEntities(config), ...gateEntities(config),
      ...householdEntities(hass(), config), ...doorbellEntities(config), config.doorbell_ring, config.vacuum?.entity,
    ])].filter((id): id is string => !!id && !cameras.has(id))
    const load = (entity_ids: string[], plain: boolean) => (entity_ids.length ? hass().callWS<Record<string, Row[]>>({
      type: "history/history_during_period", start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(),
      entity_ids, minimal_response: plain, no_attributes: plain, significant_changes_only: false,
    }) : {})
    const [plain, rich] = await Promise.all([load(ids.filter((id) => !RICH.has(domainOf(id))), true), load(ids.filter((id) => RICH.has(domainOf(id))), false)])
    const rows: Record<string, Row[]> = { ...plain, ...rich }
    if (!Object.values(rows).some((one) => one?.length)) throw new Error("Home Assistant nie ma historii tych encji")

    const draws = config.water_meter ? await createWater(hass, config).draws().catch(() => null) : null
    const openings = openingsOf(rows, config)
    const seen = Object.fromEntries(ids.filter(isEvent).map((id) => [id, sightingsOf(rows[id] ?? [])]))
    let moment = from
    let past = hass()
    const then = () => past
    const [data, rooms, household, wicket] = [createData(then, config, true), createRooms(then, config, false, (id) => (seen[id] ?? []).filter(({ at }) => at <= moment && moment - at < PAST_HOLD_MS)), createHousehold(then, config), createWicket(then, config)]
    return {
      from, to, events: eventsOf(rows, hass(), config), cleaning: cleaningOf(rows[config.vacuum?.entity ?? ""] ?? [], to),
      opened: (after, until) => openings.filter(({ at }) => at > after && at <= until).map(({ id }) => id),
      at(ms) {
        moment = ms
        const real = hass()
        const states: Record<string, HassState> = Object.create(real.states)
        for (const id of ids) {
          const row = rowAt(rows[id] ?? [], ms / 1000)
          if (row) states[id] = {
            state: row.s, attributes: { ...real.states[id]?.attributes, ...row.a },
            last_updated: new Date(row.lu * 1000).toISOString(), last_changed: new Date((row.lc ?? row.lu) * 1000).toISOString(),
          }
        }
        past = { ...real, config: real.config, states }
        const now = data.moment()
        return {
          at: ms, rooms: rooms.list(), doors: rooms.doors(), drivewayGate: rooms.drivewayGate(), gates: rooms.gates(), presence: rooms.presence(), household: household(),
          wicketOpen: !!wicket.view()?.open, ...now, loads: { ...now.loads, water: draws && waterAt(draws, ms) },
        }
      },
    }
  }
}

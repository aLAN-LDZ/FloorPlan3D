import { createWater } from "./water"
import { createSnow, outdoorId } from "./snow"
import type { EnergyDay } from "../src/composables/useEnergy"
import type { CardConfig, DataKind, Hass, HassState } from "./types"

const POWERS = ["pv_power", "load_power", "grid_power", "battery_power", "battery_soc", "car_power", "heat_pump_power"] as const
type Power = (typeof POWERS)[number]
export const SKY_KEYS = ["weather", "wind_speed", "wind_bearing", "outdoor_humidity", "outdoor_pressure"] as const
export const ENTITY_KEYS = [...POWERS, "car_plugged", "heat_pump_defrost", "septic_level", "water_meter", ...SKY_KEYS] as const

const HISTORY_MS = 5 * 60_000
const FORECAST_MS = 20 * 60_000
const STALE_MS = 15 * 60_000
const IDLE_W = 50

const midnight = () => new Date().setHours(0, 0, 0, 0)
const usable = (one: HassState | undefined) => !!one && one.state !== "unavailable" && one.state !== "unknown"
const parsed = (state: string) => {
  const value = Number.parseFloat(state)
  return Number.isFinite(value) ? value : null
}
const localDate = (date: Date) => date.toLocaleDateString("sv-SE")
const clock = (ms: number) => new Date(ms).toLocaleTimeString("sv-SE")

const SKY: Record<string, { text: string; clouds: number; rain?: number; snow?: number; fog?: number; thunder?: boolean; icon: string }> = {
  "clear-night": { text: "bezchmurnie", clouds: 0, icon: "01" },
  sunny: { text: "słonecznie", clouds: 0, icon: "01" },
  partlycloudy: { text: "częściowe zachmurzenie", clouds: 0.4, icon: "02" },
  cloudy: { text: "pochmurno", clouds: 1, icon: "04" },
  windy: { text: "wietrznie", clouds: 0.2, icon: "02" },
  "windy-variant": { text: "wietrznie i pochmurno", clouds: 0.7, icon: "03" },
  fog: { text: "mgła", clouds: 0.8, fog: 1, icon: "50" },
  rainy: { text: "deszcz", clouds: 0.9, rain: 0.55, icon: "10" },
  pouring: { text: "ulewa", clouds: 1, rain: 1, icon: "09" },
  lightning: { text: "burza", clouds: 0.9, rain: 0.3, thunder: true, icon: "11" },
  "lightning-rainy": { text: "burza z deszczem", clouds: 1, rain: 0.9, thunder: true, icon: "11" },
  snowy: { text: "śnieg", clouds: 0.9, snow: 0.7, icon: "13" },
  "snowy-rainy": { text: "śnieg z deszczem", clouds: 0.9, rain: 0.4, snow: 0.4, icon: "13" },
  hail: { text: "grad", clouds: 1, rain: 0.9, icon: "09" },
  exceptional: { text: "nietypowa pogoda", clouds: 0.5, icon: "03" },
}
const sky = (condition: string) => SKY[condition] ?? SKY.exceptional!
const PER_SECOND: Record<string, number> = { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, "ft/s": 0.3048, kn: 0.51444, kt: 0.51444 }
const HECTOPASCALS: Record<string, number> = { hPa: 1, mbar: 1, kPa: 10, Pa: 0.01, inHg: 33.8639, mmHg: 1.33322, psi: 68.9476 }
const WINDS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"]

interface Forecast { datetime: string; condition?: string; temperature?: number; templow?: number; precipitation_probability?: number }
interface HistoryState { s: string; lu: number }
type Minutes = Partial<Record<Power, (number | null)[]>>

export function createData(hass: () => Hass, config: CardConfig, demo = false) {
  const water = createWater(hass, config)
  const snowNow = createSnow(hass, config, !demo)
  const entity = (key: (typeof ENTITY_KEYS)[number]) => (config[key] ? hass().states[config[key]] : undefined)
  const scale = (key: Power) => {
    const unit = entity(key)?.attributes.unit_of_measurement
    const sign = (key === "grid_power" && config.invert_grid) || (key === "battery_power" && config.invert_battery) ? -1 : 1
    return sign * (unit === "kW" ? 1000 : unit === "MW" ? 1_000_000 : 1)
  }
  const now = (key: Power) => {
    const one = entity(key)
    const value = usable(one) ? parsed(one!.state) : null
    return value === null ? null : value * scale(key)
  }

  let day = 0
  let loadedAt = 0
  let minutes: Minutes = {}
  let pending: Promise<void> | null = null
  const minuteNow = () => Math.floor((Date.now() - midnight()) / 60_000)

  const historyOf = (ids: string[]) => hass().callWS<Record<string, HistoryState[]>>({
    type: "history/history_during_period", start_time: new Date(midnight()).toISOString(), end_time: new Date().toISOString(),
    entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false,
  })
  async function loadHistory() {
    const keys = POWERS.filter((key) => config[key])
    const start = midnight()
    loadedAt = Date.now()
    const found = keys.length ? await historyOf(keys.map((key) => config[key]!)) : {}
    const next: Minutes = {}
    for (const key of keys) {
      const states = found[config[key]!] ?? []
      const values: (number | null)[] = []
      let [i, last] = [0, null as number | null]
      for (let minute = 0; minute <= minuteNow(); minute++) {
        while (i < states.length && states[i]!.lu * 1000 < start + (minute + 1) * 60_000) {
          const value = parsed(states[i]!.s)
          last = value === null ? null : value * scale(key)
          i++
        }
        values.push(last)
      }
      next[key] = values
    }
    minutes = next
    day = start
  }
  async function refresh() {
    if (day !== midnight() || Date.now() - loadedAt > HISTORY_MS) {
      pending ??= loadHistory().catch(() => { if (day !== midnight()) { minutes = {}; day = midnight() } }).finally(() => { pending = null })
      await pending
    }
    const at = minuteNow()
    for (const key of POWERS) {
      if (!config[key]) continue
      const values = (minutes[key] ??= [])
      while (values.length < at) values.push(values.at(-1) ?? null)
      values[at] = now(key)
    }
  }
  const at = (key: Power, minute: number) => minutes[key]?.[minute] ?? null
  const loadAt = (minute: number) =>
    config.load_power ? at("load_power", minute) : Math.max((at("pv_power", minute) ?? 0) + (at("grid_power", minute) ?? 0) + (at("battery_power", minute) ?? 0), 0)

  async function energy(): Promise<EnergyDay> {
    await refresh()
    const main = (["load_power", "grid_power", "pv_power", "battery_power"] as const).filter((key) => config[key])
    const known = Array.from({ length: minuteNow() + 1 }, (_, i) => i).filter((i) => main.some((key) => at(key, i) !== null))
    const series = (read: (minute: number) => number | null) => known.map((i) => read(i) ?? 0)
    const [pv, load, grid, battery] = [series((i) => at("pv_power", i)), series(loadAt), series((i) => at("grid_power", i)), series((i) => at("battery_power", i))]
    const kwh = (values: number[], sign: 1 | -1) => values.reduce((sum, one) => sum + Math.max(one * sign, 0), 0) / 60_000
    const seen = Math.max(...main.map((key) => (usable(entity(key)) ? Date.parse(entity(key)!.last_updated) : 0)), 0)
    return {
      hasData: known.length > 0, stale: Date.now() - seen > STALE_MS,
      generationToday: kwh(pv, 1), gridInToday: kwh(grid, 1), useToday: kwh(load, 1), gridOutToday: kwh(grid, -1),
      batteryChargeToday: config.battery_power ? kwh(battery, -1) : null, batteryDischargeToday: config.battery_power ? kwh(battery, 1) : null,
      batterySoc: now("battery_soc") ?? at("battery_soc", known.at(-1) ?? 0) ?? 0,
      currentPvPower: pv.at(-1) ?? 0, currentLoadPower: load.at(-1) ?? 0, currentGridPower: grid.at(-1) ?? 0, currentBatteryPower: battery.at(-1) ?? 0,
      minuteData: {
        times: known.map((i) => clock(midnight() + i * 60_000)),
        pvPower: pv, loadPower: load, gridPower: grid, batteryPower: battery, batterySoc: series((i) => at("battery_soc", i)),
      },
    }
  }

  function plugged() {
    const one = entity("car_plugged")
    if (usable(one)) return !/^(off|false|0|idle|available|disconnected|not[ _]connected|unplugged|no[ _]car)/i.test(one!.state)
    return (now("car_power") ?? 0) > IDLE_W
  }
  function defrosting() {
    const one = entity("heat_pump_defrost")
    if (!usable(one) || !/^(on|true|yes|1|active|(?!no|not)[a-z_ -]*defrost(ing)?|odszranianie|rozmra[żz]anie)$/i.test(one!.state)) return null
    return Date.parse(one!.last_changed ?? one!.last_updated) || Date.now()
  }
  function septic() {
    if (!config.septic_level) return null
    const one = entity("septic_level")
    const level = usable(one) ? parsed(one!.state) : null
    return { level: level === null ? null : Math.min(Math.max(level, 0), 100) }
  }
  const loads = () => ({
    septic: septic(),
    car: config.car_power || config.car_plugged ? { power: config.car_power ? now("car_power") : null, plugged: plugged() } : null,
    heatPump: config.heat_pump_power || config.heat_pump_defrost ? { power: config.heat_pump_power ? now("heat_pump_power") : null, defrost: defrosting() } : null,
  })

  const metersPerSecond = (value: unknown, unit: string | undefined) => {
    const speed = parsed(String(value))
    if (speed === null) return undefined
    return Math.max(unit === "Beaufort" ? 0.836 * speed ** 1.5 : speed * (PER_SECOND[unit ?? ""] ?? 1 / 3.6), 0)
  }
  const azimuth = (value: unknown) => {
    const text = String(value).trim().toUpperCase()
    const degrees = WINDS.includes(text) ? WINDS.indexOf(text) * 22.5 : parsed(text)
    return degrees === null ? undefined : ((degrees % 360) + 360) % 360
  }
  const wind = () => {
    const [weather, speed, bearing] = [entity("weather"), entity("wind_speed"), entity("wind_bearing")]
    const a = usable(weather) ? weather!.attributes : {}
    return {
      speed: (usable(speed) ? metersPerSecond(speed!.state, speed!.attributes.unit_of_measurement) : undefined) ?? metersPerSecond(a.wind_speed, a.wind_speed_unit),
      from: (usable(bearing) ? azimuth(bearing!.state) : undefined) ?? azimuth(a.wind_bearing),
    }
  }

  const station = () => {
    const measured = (one: HassState | undefined) => (usable(one) ? parsed(one!.state) : null)
    const pressure = entity("outdoor_pressure")
    const height = measured(pressure)
    return { temperature: measured(hass().states[outdoorId(config) ?? ""]), humidity: measured(entity("outdoor_humidity")), pressure: height === null ? null : height * (HECTOPASCALS[pressure!.attributes.unit_of_measurement ?? ""] ?? 1) }
  }
  const look = (condition: string, attributes: Record<string, any>) => {
    const { text, clouds, rain = 0, snow = 0, fog = 0, thunder = false } = sky(condition)
    const cover = attributes.cloud_coverage == null ? clouds : attributes.cloud_coverage / 100
    return {
      temperature: Math.round(station().temperature ?? attributes.temperature ?? 0), description: text,
      scene: {
        clouds: rain || snow || fog ? Math.max(cover, 0.8) : cover, rain, snow, fog, thunder,
        wind: metersPerSecond(attributes.wind_speed, attributes.wind_speed_unit) ?? 0,
      },
    }
  }
  const scene = async () => {
    const snow = await snowNow()
    const weather = entity("weather")
    const { latitude: lat, longitude: lon } = hass().config
    return {
      panels: !!config.pv_power, battery: !!(config.battery_power || config.battery_soc), panelSnow: false,
      snowLies: snow?.lying ?? true, snowedAt: snow?.snowedAt ?? null, snowLaidAt: snow?.laidAt ?? null,
      coord: { lat, lon }, weather: usable(weather) ? look(weather!.state, weather!.attributes) : null, wind: wind(),
    }
  }

  async function deviceDay(key: "car_power" | "heat_pump_power") {
    await refresh()
    const used = (minutes[key] ?? []).map((one) => Math.max(one ?? 0, 0))
    const hours = Array.from({ length: 24 }, (_, h) => ((h + 1) * 60 > minuteNow() ? null : used.slice(h * 60, h * 60 + 60).reduce((sum, one) => sum + one, 0) / 60_000))
    return { hours, energy: used.reduce((sum, one) => sum + one, 0) / 60_000, peak: Math.max(...used, 0) }
  }

  const forecasts = new Map<string, { at: number; list: Promise<Forecast[]> }>()
  function forecastOf(type: "hourly" | "daily") {
    const hit = forecasts.get(type)
    if (hit && Date.now() - hit.at < FORECAST_MS) return hit.list
    const list = hass().callWS<{ response: Record<string, { forecast: Forecast[] | null }> }>({
      type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type }, target: { entity_id: config.weather }, return_response: true,
    }).then(({ response }) => response[config.weather!]?.forecast ?? []).catch(() => {
      forecasts.delete(type)
      return []
    })
    forecasts.set(type, { at: Date.now(), list })
    return list
  }
  function sunTimes() {
    const sun = hass().states["sun.sun"]?.attributes
    const today = (iso: string | undefined, hour: number) => {
      const time = iso ? new Date(iso) : new Date(midnight() + hour * 3_600_000)
      return midnight() + (time.getHours() * 60 + time.getMinutes()) * 60_000
    }
    return { rise: today(sun?.next_rising, 6), set: today(sun?.next_setting, 18) }
  }
  async function weatherDetails() {
    const weather = entity("weather")
    if (!usable(weather)) return { connected: false, current: null, forecast: null }
    const [hourly, daily] = await Promise.all([forecastOf("hourly"), forecastOf("daily")])
    const { rise, set } = sunTimes()
    const icon = (condition: string | undefined, ms: number) => {
      const minute = (time: number) => new Date(time).getHours() * 60 + new Date(time).getMinutes()
      return sky(condition ?? "").icon + (minute(ms) >= minute(rise) && minute(ms) < minute(set) ? "d" : "n")
    }
    const a = weather!.attributes
    const { speed, from } = wind()
    const own = station()
    const temp = own.temperature ?? a.temperature ?? 0
    const pop = (one: Forecast) => (one.precipitation_probability ?? 0) / 100
    const { scene: { clouds }, description } = look(weather!.state, a)
    return {
      connected: true,
      current: {
        temp, feels_like: temp + ((a.apparent_temperature ?? a.temperature ?? temp) - (a.temperature ?? temp)), humidity: own.humidity ?? a.humidity ?? 0, pressure: own.pressure ?? a.pressure ?? 0,
        clouds: clouds * 100, wind_speed: speed ?? 0, wind_deg: from, description,
        icon: icon(weather!.state, Date.now()), sunrise: rise / 1000, sunset: set / 1000,
      },
      forecast: hourly.filter((one) => Date.parse(one.datetime) > Date.now()).filter((_, i) => i % 3 === 0).slice(0, 8)
        .map((one) => ({ dt: Date.parse(one.datetime) / 1000, temp: one.temperature ?? 0, icon: icon(one.condition, Date.parse(one.datetime)), pop: pop(one) })),
      daily: daily.slice(0, 7).map((one) => ({
        date: localDate(new Date(one.datetime)), tempMin: one.templow ?? one.temperature ?? null, tempMax: one.temperature ?? null, icon: `${sky(one.condition ?? "").icon}d`, pop: pop(one),
      })),
    }
  }

  function moment() {
    const [pv, load, grid, battery] = [now("pv_power"), now("load_power"), now("grid_power"), now("battery_power")]
    const weather = entity("weather")
    return {
      known: [pv, load, grid, battery].some((one) => one !== null),
      power: {
        pv: Math.max(pv ?? 0, 0), grid: grid ?? 0, battery: -(battery ?? 0), soc: now("battery_soc") ?? 0,
        load: Math.max(config.load_power ? load ?? 0 : (pv ?? 0) + (grid ?? 0) + (battery ?? 0), 0),
      },
      loads: loads(), weather: usable(weather) ? look(weather!.state, weather!.attributes) : null, wind: wind(),
    }
  }

  const kinds: Record<DataKind, () => unknown> = {
    energy, scene, devices: async () => ({ ...loads(), water: await water.now() }), weather: weatherDetails, water: water.day,
    car: () => deviceDay("car_power"), heat_pump: () => deviceDay("heat_pump_power"),
  }
  const get = async (what: DataKind) => kinds[what]()
  return { get, moment }
}

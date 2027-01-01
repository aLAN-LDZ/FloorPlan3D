import type {  Hass, HassState, ScreenConfig } from "./types"
import type { OldSettings } from "../src/utils/house-scene/house/adopt"

export const DEMO_CONFIG: ScreenConfig & OldSettings = {
  pv_power: "sensor.demo_pv", load_power: "sensor.demo_load", grid_power: "sensor.demo_grid", battery_power: "sensor.demo_battery", battery_soc: "sensor.demo_soc",
  car_power: "sensor.demo_car", car_plugged: "binary_sensor.demo_car", heat_pump_power: "sensor.demo_heat_pump", water_meter: "sensor.demo_woda", septic_level: "sensor.demo_szambo", weather: "weather.demo", garage_door: "cover.demo_brama", driveway_gate: "cover.demo_wjazd",
  cameras: { wjazd: "camera.demo_wjazd", ogrod: "camera.demo_ogrod" },
  doorbell_camera: "camera.demo_domofon", wicket: "binary_sensor.demo_furtka", wicket_control: "button.demo_furtka",
  calendars: "calendar.demo", waste_bio: "sensor.demo_smieci", waste_plastik: "sensor.demo_smieci",
  christmas_tree: "switch.demo_choinka",
  tablet_battery: "sensor.demo_tablet", tablet_charging: "binary_sensor.demo_tablet",
  household: { adult_1: "person.demo_adam", adult_2: "person.demo_ewa", car_1: "person.demo_adam", car_2: "person.demo_ewa" },
  doors: { wejscie: "binary_sensor.demo_wejscie", do_gabinetu: "binary_sensor.demo_gabinet", do_lazienki: "binary_sensor.demo_lazienka", do_kotlowni: "binary_sensor.demo_kotlownia", taras_salon: "binary_sensor.demo_taras", do_pokoju: "binary_sensor.demo_pokoj" },
  presence: Object.fromEntries(["salon", "gabinet", "kuchnia", "pokoj", "hol", "garaz", "sypialnia", "lazienka_gora"].map((id) => [id, `binary_sensor.demo_ruch_${id}`])),
  lights: { przed_domem: "light.demo_wejscie", lampki_ogrodowe: "switch.demo_lampki", taras: "light.demo_taras", lazienka: "switch.demo_lazienka" },
  temperatures: { salon: ["climate.demo_salon", "sensor.demo_salon"], kuchnia: ["sensor.demo_t_kuchnia"], gabinet: ["climate.demo_gabinet"], lazienka: ["sensor.demo_t_lazienka"], garaz: ["sensor.demo_t_garaz"], sypialnia: ["climate.demo_sypialnia"], pokoj: ["sensor.demo_t_pokoj"], lazienka_gora: ["sensor.demo_t_lazienka_gora"] },
  rooms: {
    salon: ["light.demo_salon", "light.demo_salon_led", "media_player.demo_tv", "cover.demo_salon"],
    kuchnia: ["light.demo_kuchnia", "light.demo_wyspa", "switch.demo_ekspres"], gabinet: ["light.demo_gabinet", "switch.demo_biurko"],
    hol: ["light.demo_hol"], garaz: ["light.demo_garaz"], pokoj: ["light.demo_pokoj"],
    sypialnia: ["light.demo_sypialnia", "media_player.demo_tv_2", "scene.demo_noc"],
    lazienka_gora: ["light.demo_lazienka_gora"], hol_gora: ["light.demo_hol_gora"],
  },
}
const { car_power, car_plugged, heat_pump_power, septic_level, garage_door, driveway_gate, cameras, doorbell_camera, wicket, wicket_control, pv_power, battery_power, battery_soc, ...FLAT } = DEMO_CONFIG
export const APARTMENT_DEMO: ScreenConfig & OldSettings = { ...FLAT, lights: { lazienka: "switch.demo_lazienka" } }
export function demoPicture(name: string, round = false) {
  const [w, h] = round ? [900, 900] : [1280, 720]
  const view = round
    ? '<rect width="900" height="900" fill="#05070a"/><circle cx="450" cy="450" r="430" fill="#54714a"/><path d="M60 270a430 430 0 0 1 780 0Q450 420 60 270" fill="#8fa9bd"/><circle cx="450" cy="640" r="90" fill="#a9a59b"/>'
    : '<rect width="1280" height="720" fill="#8fa9bd"/><path d="M0 300h1280v420H0z" fill="#54714a"/><path d="M520 300h200l340 420H200z" fill="#8b8d90"/>'
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${view}<text x="${w / 2}" y="${h / 2}" fill="#fff" font-family="sans-serif" font-size="44" text-anchor="middle">${name}: obraz pokazowy</text></svg>`)}`
}
const lamp = (friendly_name: string, on: boolean, brightness = 255, extra: object = {}): [string, Record<string, any>] => [on ? "on" : "off", { friendly_name, brightness, supported_color_modes: ["brightness"], ...extra }]
export type Devices = Record<string, [state: string, attributes: Record<string, any>]>
const devices = (): Devices => ({
  "person.demo_adam": ["home", { friendly_name: "Adam", source: "device_tracker.demo_adam" }], "person.demo_ewa": ["not_home", { friendly_name: "Ewa", source: "device_tracker.demo_ewa" }],
  "sensor.demo_adam_battery_level": ["78", { device_class: "battery" }], "sensor.demo_ewa_battery_level": ["16", { device_class: "battery" }],
  "camera.demo_wjazd": ["idle", { entity_picture: demoPicture("Wjazd") }],
  "camera.demo_ogrod": ["idle", { entity_picture: demoPicture("Ogród", true) }],
  "camera.demo_domofon": ["idle", { entity_picture: demoPicture("Domofon") }], "binary_sensor.demo_furtka": ["off", { device_class: "door" }], "button.demo_furtka": ["unknown", {}],
  "sensor.demo_szambo": ["62", { unit_of_measurement: "%" }],
  "sensor.demo_tablet": ["64", { device_class: "battery" }], "binary_sensor.demo_tablet": ["on", { device_class: "battery_charging" }],
  "light.demo_salon": lamp("Lampa w salonie", true, 210), "light.demo_salon_led": lamp("Taśma LED", false, 120, { supported_color_modes: ["rgb"], rgb_color: [90, 120, 255] }),
  "media_player.demo_tv": ["off", { friendly_name: "Telewizor" }], "cover.demo_salon": ["open", { friendly_name: "Rolety w salonie", current_position: 100 }],
  "climate.demo_salon": ["heat", { friendly_name: "Ogrzewanie", temperature: 21.5, current_temperature: 21.2, min_temp: 7, max_temp: 30, target_temp_step: 0.5 }],
  "sensor.demo_salon": ["21.2", { friendly_name: "Temperatura", unit_of_measurement: "°C" }],
  ...Object.fromEntries(Object.entries({ gabinet: [21, 20.6], sypialnia: [19.5, 19.8] }).map(([id, [temperature, current_temperature]]) => [`climate.demo_${id}`, ["heat", { friendly_name: "Ogrzewanie", temperature, current_temperature, min_temp: 7, max_temp: 30, target_temp_step: 0.5 }]])),
  ...Object.fromEntries(Object.entries({ kuchnia: "22.1", lazienka: "23.4", garaz: "11.8", pokoj: "21.3", lazienka_gora: "23" }).map(([id, state]) => [`sensor.demo_t_${id}`, [state, { friendly_name: "Temperatura", unit_of_measurement: "°C", device_class: "temperature" }]])),
  "light.demo_kuchnia": lamp("Sufit w kuchni", false), "light.demo_wyspa": lamp("Lampa nad wyspą", true, 160), "switch.demo_ekspres": ["off", { friendly_name: "Ekspres" }],
  "light.demo_gabinet": lamp("Lampa w gabinecie", false), "switch.demo_biurko": ["on", { friendly_name: "Gniazdko przy biurku" }],
  "light.demo_hol": lamp("Hol", true, 120), "switch.demo_lazienka": ["off", { friendly_name: "Światło w łazience" }], "light.demo_garaz": lamp("Garaż", false),
  "light.demo_sypialnia": lamp("Lampa w sypialni", true, 110), "media_player.demo_tv_2": ["off", { friendly_name: "Telewizor w sypialni" }], "scene.demo_noc": ["unknown", { friendly_name: "Dobranoc" }],
  ...Object.fromEntries(Object.entries({ wejscie: "off", kotlownia: "off", lazienka: "off", gabinet: "on", taras: "on", pokoj: "off" }).map(([id, state]) => [`binary_sensor.demo_${id}`, [state, { device_class: "door" }]])),
  ...Object.fromEntries(Object.entries({ salon: "on", gabinet: "on", kuchnia: "off", pokoj: "on", hol: "off", garaz: "off", sypialnia: "off", lazienka_gora: "off" }).map(([id, state]) => [`binary_sensor.demo_ruch_${id}`, [state, { device_class: "occupancy" }]])),
  "light.demo_wejscie": lamp("Światło przed domem", true), "switch.demo_choinka": ["on", { friendly_name: "Gniazdko choinka" }], "switch.demo_lampki": ["on", { friendly_name: "Lampki ogrodowe" }], "light.demo_taras": lamp("Światło na tarasie", false),
  "light.demo_pokoj": lamp("Lampa w pokoju", true, 200), "light.demo_lazienka_gora": lamp("Łazienka na piętrze", false), "light.demo_hol_gora": lamp("Hol na piętrze", false),
})
function obey(all: ReturnType<typeof devices>, service: string, { entity_id, brightness_pct, temperature }: Record<string, any>) {
  const position = { open_cover: 100, close_cover: 0 }[service]
  for (const id of [entity_id].flat()) {
    const one = all[id]
    if (!one) continue
    if (service === "turn_on" && !id.startsWith("scene")) one[0] = "on"
    if (service === "turn_off") one[0] = "off"
    if (service === "toggle") one[0] = one[0] === "on" ? "off" : "on"
    if (position !== undefined) one[0] = position ? "open" : "closed"
    one[1] = { ...one[1], ...(brightness_pct ? { brightness: brightness_pct * 2.55 } : {}), ...(temperature ? { temperature } : {}), ...(position === undefined ? {} : { current_position: position }) }
    if (id === "scene.demo_noc") for (const [other, state] of Object.entries(all)) if (/^(light|media)/.test(other)) state[0] = "off"
  }
}
const TAPS = [[0.2, 7], [6.3, 9], [6.5, 38], [6.6, 27], [6.9, 8], [7.2, 12], [9.5, 6], [12.2, 14], [13.4, 9], [15, 6], [17, 18], [17.1, 21], [19.2, 24], [20.6, 41], [20.7, 33], [21.5, 9], [22.6, 8]] as const
const perDay = TAPS.reduce((sum, [, litres]) => sum + litres, 0)
function meterAt(ms: number) {
  const at = new Date(Math.floor(ms / 300_000) * 300_000)
  const h = at.getHours() + at.getMinutes() / 60
  return ((Math.floor((at.getTime() - at.getTimezoneOffset() * 60_000) / 86_400_000) - 20_000) * perDay + TAPS.reduce((sum, [from, litres]) => sum + (h >= from ? litres : 0), 0)) / 1000
}
function values(ms: number): Record<string, string> {
  const date = new Date(ms)
  const h = date.getHours() + date.getMinutes() / 60
  const wave = Math.sin(h * 7) * 0.5 + Math.sin(h * 17) * 0.5
  const pv = Math.round(Math.max(Math.sin((h - 6) / 13 * Math.PI), 0) * (h > 6 && h < 19 ? 5200 : 0) * (0.9 + wave * 0.1))
  const heatPump = Math.round(700 + wave * 300)
  const car = h < 4 ? 3600 : 0
  const load = Math.round(500 + (h > 16 && h < 22 ? 900 : 200) + wave * 150 + heatPump + car)
  const rest = load - pv
  const battery = Math.max(Math.min(rest, h > 5 ? 3000 : 0), -3000)
  const soc = Math.round(h < 6 ? 45 : h < 16 ? 45 + (h - 6) * 5 : 95 - (h - 16) * 6)
  return {
    "sensor.demo_woda": meterAt(ms).toFixed(3),
    "sensor.demo_smieci": h < 15 ? "dziś" : "jutro",
    "sensor.demo_pv": String(pv), "sensor.demo_load": String(load), "sensor.demo_battery": String(battery), "sensor.demo_grid": String(rest - battery), "sensor.demo_soc": String(soc),
    "sensor.demo_car": String(car), "binary_sensor.demo_car": h < 7 || h > 17 ? "on" : "off", "sensor.demo_heat_pump": String(heatPump), "weather.demo": "partlycloudy",
  }
}
const WEATHER = { temperature: 4.5, apparent_temperature: 1.2, humidity: 78, pressure: 1014, wind_speed: 14, wind_speed_unit: "km/h", wind_bearing: 230, cloud_coverage: 45 }
const CONDITIONS = ["partlycloudy", "cloudy", "rainy", "cloudy", "sunny", "snowy", "partlycloudy"]

/** Przykładowe sprzątanie sprzed trzech godzin, to samo co w `samples.ts`. */
const SWEPT = Date.now() - 3 * 3_600_000
const DETECTED_EVERY = 100 * 60_000
const DETECTED = ["person", "vehicle", "animal"]
function pastOf(id: string, ms: number): string | undefined {
  if (id.startsWith("event.")) return new Date(Math.floor(ms / DETECTED_EVERY) * DETECTED_EVERY).toISOString()
  if (id.startsWith("vacuum.")) return ms >= SWEPT && ms < SWEPT + 70 * 60_000 ? "cleaning" : "docked"
  const date = new Date(ms)
  const h = date.getHours() + date.getMinutes() / 60
  const between = (...spans: [number, number][]) => spans.some(([from, to]) => h >= from && h < to)
  const evening = between([6.2, 7.6], [16.5, 22.5])
  if (id === "person.demo_adam") return between([7.5, 16.2]) ? "not_home" : "home"
  if (id === "person.demo_ewa") return between([9, 13.1]) ? "not_home" : "home"
  if (id === "cover.demo_wjazd") return between([7.45, 7.55], [8.95, 9.05], [13.05, 13.15], [16.15, 16.25]) ? "open" : "closed"
  if (id === "cover.demo_brama") return between([10.5, 10.7]) ? "open" : "closed"
  if (id === "binary_sensor.demo_furtka") return between([11.9, 11.95]) ? "on" : "off"
  if (id === "binary_sensor.demo_wejscie") return between([7.45, 7.47], [9, 9.02], [11.95, 11.97], [13.12, 13.14], [16.22, 16.24]) ? "on" : "off"
  const busy: Record<string, [number, number][]> = {
    salon: [[6.8, 7.4], [16.5, 22.5]], gabinet: [[9.2, 11.6], [13.3, 15.5]], kuchnia: [[6.3, 7.2], [12, 12.7], [16.7, 17.9], [19, 19.5]], pokoj: [[0, 6.5], [18.3, 24]], hol: [[7.2, 7.45], [16.2, 16.4], [22.3, 22.5]],
    garaz: [[10.5, 10.7]], sypialnia: [[0, 6.2], [22.6, 24]], lazienka_gora: [[6.2, 6.7], [20.5, 21.3]],
  }
  const seen = busy[id.replace("binary_sensor.demo_ruch_", "")]
  if (seen && id.includes("ruch")) return between(...seen) ? "on" : "off"
  if (/^(light|switch)\.demo_(salon|kuchnia|wyspa|hol|wejscie|lampki|choinka)$/.test(id)) return evening ? "on" : "off"
  if (/^(light|switch)\./.test(id)) return between([21, 22.8]) ? "on" : "off"
  if (id === "weather.demo") return between([2, 6]) ? "snowy" : between([12, 15]) ? "sunny" : "partlycloudy"
  return undefined
}

const GATE_MS = 12_000
function demoGate(changed: () => void, friendly_name: string, device_class: string) {
  let [from, goal, since] = [0, 0, 0]
  const position = () => from + Math.sign(goal - from) * Math.min(Math.abs(goal - from), (Date.now() - since) / GATE_MS)
  return {
    obey(service: string) {
      from = position()
      goal = { open_cover: 1, close_cover: 0 }[service] ?? from
      since = Date.now()
      setTimeout(changed, Math.abs(goal - from) * GATE_MS + 50)
    },
    state(): [string, Record<string, any>] {
      const now = position()
      return [now !== goal ? (goal > now ? "opening" : "closing") : now > 0 ? "open" : "closed", { friendly_name, device_class, current_position: Math.round(now * 100) }]
    },
  }
}

export function demoHass(real: Hass | undefined, changed: () => void, own: Devices = {}): Hass {
  const house = Object.assign(own, devices())
  const started = new Date(Date.now() - 60_000).toISOString()
  const gates = { "cover.demo_brama": demoGate(changed, "Brama garażowa", "garage"), "cover.demo_wjazd": demoGate(changed, "Brama wjazdowa", "gate") }
  return {
    async callService(_domain, service, data) {
      for (const [id, gate] of Object.entries(gates)) if ([data.entity_id].flat().includes(id)) gate.obey(service)
      obey(house, service, data)
      if (data.entity_id === "button.demo_furtka") {
        house["binary_sensor.demo_furtka"]![0] = "on"
        setTimeout(() => {
          house["binary_sensor.demo_furtka"]![0] = "off"
          changed()
        }, 6000)
      }
      setTimeout(changed, 150)
    },
    config: real?.config ?? { latitude: 52, longitude: 19 },
    get states() {
      const last_updated = new Date().toISOString()
      return Object.fromEntries([
        ...Object.entries(values(Date.now())).map(([id, state]): [string, HassState] =>
          [id, { state, last_updated, attributes: id === "weather.demo" ? WEATHER : { unit_of_measurement: id === "sensor.demo_woda" ? "m³" : "W" } }]),
        ...Object.entries({ ...house, ...Object.fromEntries(Object.entries(gates).map(([id, gate]) => [id, gate.state()])) }).map(([id, [state, attributes]]): [string, HassState] => [id, { state, last_updated, last_changed: started, attributes }]),
      ])
    },
    samples: true,
    async callWS<T>(message: Record<string, any>) {
      if (message.type === "history/history_during_period") {
        const from = Date.parse(message.start_time)
        const steps = Array.from({ length: Math.floor((Date.now() - from) / 60_000) + 1 }, (_, i) => from + i * 60_000)
        const all = steps.map((ms) => [ms, values(ms)] as const)
        return Object.fromEntries((message.entity_ids as string[]).map((id) =>
          {
          const rows: { s: string; lu: number; a?: object }[] = []
          for (const [ms, one] of all) {
            const s = pastOf(id, ms) ?? one[id]
            if (s !== undefined && s !== rows.at(-1)?.s) rows.push({ s, lu: ms / 1000, ...(id.startsWith("cover") ? { a: { current_position: s === "open" ? 100 : 0 } } : id.startsWith("event.") ? { a: { event_type: DETECTED[Math.round(Date.parse(s) / DETECTED_EVERY) % DETECTED.length] } } : {}) })
          }
          return [id, rows]
        })) as T
      }
      if (message.service === "get_events") {
        const at = (days: number, hour: number) => new Date(new Date().setHours(24 * days + hour, 0, 0, 0)).toISOString()
        return { response: { "calendar.demo": { events: [{ summary: "Dentysta", start: at(1, 16), end: at(1, 17) }, { summary: "Kolacja u babci", start: at(0, 19), end: at(0, 24) }] } } } as T
      }
      const hourly = message.service_data?.type === "hourly"
      return {
        response: {
          "weather.demo": {
            forecast: Array.from({ length: hourly ? 30 : 6 }, (_, i) => ({
              datetime: new Date(Date.now() + i * (hourly ? 1 : 24) * 3_600_000).toISOString(), condition: CONDITIONS[Math.floor(i / (hourly ? 4 : 1)) % CONDITIONS.length],
              temperature: Math.round(5 + Math.sin(i / 4) * 3), templow: hourly ? undefined : Math.round(-1 + Math.sin(i) * 2), precipitation_probability: (i * 13) % 80,
            })),
          },
        },
      } as T
    },
  }
}

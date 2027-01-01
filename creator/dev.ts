import { DEMO_CONFIG, demoHass, demoPicture, type Devices } from "../card/demo"
import type { CreatorHost, Hass } from "../card/types"
import { pretendVacuum } from "../card/demo-vacuum"

const IDS = /"((?:light|switch|input_boolean|fan|media_player|cover|climate|scene|script|button|input_button|camera|sensor|binary_sensor|event|person|device_tracker|lock|weather|number|input_number|vacuum)\.[a-z0-9_]+)"/g
const nameOf = (id: string) => { const name = id.split(".")[1]!.replaceAll("_", " "); return name[0]!.toUpperCase() + name.slice(1) }
const DETECTED = ["person", "vehicle", "license_plate", "face", "animal"]
function guess(id: string): Devices[string] {
  const [domain, name] = id.split(".") as [string, string]
  const friendly_name = nameOf(id)
  if (domain === "light") return ["off", { friendly_name, brightness: 200, supported_color_modes: ["brightness"] }]
  if (domain === "cover") return ["closed", { friendly_name, current_position: 0 }]
  if (domain === "climate") return ["heat", { friendly_name, temperature: 21, current_temperature: 20.5, min_temp: 7, max_temp: 30, target_temp_step: 0.5 }]
  if (domain === "camera") return ["idle", { friendly_name, entity_picture: demoPicture(friendly_name) }]
  if (domain === "weather") return ["partlycloudy", { friendly_name, temperature: 5, humidity: 78, wind_speed: 14, wind_bearing: 230 }]
  if (["person", "device_tracker"].includes(domain)) return ["home", { friendly_name }]
  if (domain === "vacuum") return ["docked", { friendly_name, battery_level: 82 }]
  if (domain === "event") return [new Date(Date.now() - 3_600_000).toISOString(), { friendly_name, event_types: DETECTED, event_type: "person" }]
  if (domain === "lock") return ["locked", { friendly_name }]
  if (["scene", "script", "button", "input_button"].includes(domain)) return ["unknown", { friendly_name }]
  if (!["sensor", "number", "input_number"].includes(domain)) return ["off", { friendly_name }]
  if (/soc|bater|batt|poziom|level|wilg|humid/.test(name)) return ["64", { friendly_name, unit_of_measurement: "%" }]
  if (/power|moc|pv|load|grid|watt/.test(name)) return ["850", { friendly_name, unit_of_measurement: "W" }]
  return ["21.5", { friendly_name, unit_of_measurement: "°C", device_class: "temperature" }]
}

const own: Devices = {}
let bell = ""
const learn = (text: string) => {
  bell = /"doorbell_ring":\s*"([^"]+)"/.exec(text)?.[1] ?? ""
  for (const [, id] of text.matchAll(IDS)) if (id && !hass.states[id]) own[id] = guess(id)
}
const refresh = () => {
  now = { ...hass, states: { ...hass.states } }
  frame.creatorHost?.changed?.()
}
const robot = pretendVacuum(own, () => refresh())
const base = demoHass(undefined, () => refresh(), own)
const hass: Hass = {
  ...base, services: robot.services,
  get states() { return base.states },
  async callService(domain, service, data) {
    await base.callService(domain, service, data)
    await robot.callService(domain, service, data)
  },
}
let now: Hass = { ...hass, states: { ...hass.states } }
const dialog = document.querySelector("dialog")!
const picture = document.createElement("img")
const frame: HTMLIFrameElement & { creatorHost?: CreatorHost } = document.createElement("iframe")
frame.creatorHost = {
  language: navigator.language,
  async fetch(path, init: RequestInit = {}) {
    const answer = await fetch(`/api/${path}`, { ...init, headers: { ...init.headers as Record<string, string>, "x-floorplan3d": "1" } })
    if (path === "house" && !init.method) {
      const text = await answer.clone().text()
      learn(text)
      robot.learn(JSON.parse(text).house ?? undefined)
      now = { ...hass, states: { ...hass.states } }
    }
    return answer
  },
  entities: () => Object.entries(now.states).map(([id, { attributes }]) => ({ id, name: String(attributes.friendly_name ?? nameOf(id)) })),
  hass: () => now,
  config: async () => DEMO_CONFIG,
  more(id) {
    dialog.querySelector("h3")!.textContent = id
    dialog.querySelector("pre")!.textContent = JSON.stringify({ ...now.states[id], attributes: { ...now.states[id]?.attributes, entity_picture: undefined } }, null, 2)
    dialog.showModal()
  },
  showCamera(id, box) {
    const shown = id && box ? now.states[id]?.attributes.entity_picture : undefined
    if (!shown) return picture.remove()
    picture.src = String(shown)
    Object.assign(picture.style, { left: `${box!.left}px`, top: `${box!.top}px`, width: `${box!.width}px`, height: `${box!.height}px` })
    document.body.append(picture)
  },
  menu: () => {},
  draft(body) {
    if (!body) return
    const before = Object.keys(own).length
    learn(body)
    robot.learn(JSON.parse(body).house ?? JSON.parse(body))
    if (Object.keys(own).length !== before) refresh()
  },
}
frame.src = "./index.html"
document.body.prepend(frame)
setInterval(refresh, 10_000)
/** Udawane kamery co jakiś czas coś wykrywają, za każdym razem co innego. */
let turn = 0
setInterval(() => {
  const events = Object.keys(own).filter((id) => id.startsWith("event.") && id !== bell)
  if (!events.length) return
  const id = events[turn % events.length]!
  own[id] = [new Date().toISOString(), { ...own[id]![1], event_type: DETECTED[turn++ % DETECTED.length] }]
  refresh()
}, 40_000)

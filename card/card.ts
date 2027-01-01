import { createBell } from "./bell"
import { reloadOnce } from "./fresh"
import { cameraEntities, cameraEntity, listCameras } from "./cameras"
import { createPlayer } from "./player"
import { createData, ENTITY_KEYS, SKY_KEYS } from "./data"
import { outdoorId } from "./snow"
import { APARTMENT_DEMO, DEMO_CONFIG, demoHass } from "./demo"
import { createRing, createWicket, doorbellEntities, RING_DOMAINS, WICKET_CONTROL_DOMAINS, WICKET_DOMAINS } from "./doorbell"
import { createHousehold, householdEntities } from "./household"
import { createRooms, doorEntities, gateEntities, presenceEntities, roomEntities, sceneEntities } from "./rooms"
import { settingsOf } from "./settings"
import { adopt, type OldSettings } from "../src/utils/house-scene/house/adopt"
import { groundsOf } from "../src/utils/house-scene/house/grounds"
import { createPast } from "./past"
import { createTraffic } from "./traffic"
import { createSamples } from "./samples"
import { createTrail } from "./trail"
import { aloneWithVacuum } from "./demo-vacuum"
import { createVacuum, vacuumEntities } from "./vacuum"
import { createScreen } from "./screen"
import { readTablet, tabletEntities } from "./tablet"
import type { CardConfig, Hass, HouseHost, ScreenConfig } from "./types"
import house, { APP, draft, problem, watchHouse } from "./house"
import { calendarEntities, createCalendar, WASTE_DOMAINS } from "./calendar"

declare const __BUILD__: string
const CARD = "floorplan3d-card"
const SETTLE_MS = 15_000
let stale = false
let installed: string | undefined
const shown = new Set<{ refresh: () => void }>()
const EVERY_MS = 5000
const HOUSE = `${APP}index.html?v=${__BUILD__}`

const LABELS: Record<string, string> = {
  tablet_battery: "Poziom baterii tabletu", tablet_charging: "Tablet się ładuje (nieobowiązkowe)",
  dim_after: "Przyciemnij ekran po (0 = nigdy, tylko Fully Kiosk)", dim_brightness: "Jasność po przyciemnieniu",
  doorbell_volume: "Głośność dzwonka", doorbell_quiet_from: "Cisza od (sam obraz; puste = dzwoni zawsze)", doorbell_quiet_to: "Cisza do",
  height: "Wysokość karty, np. 600px (puste = cały ekran)",
}
const group = (title: string, icon: string, schema: object[]) => ({ type: "expandable", name: "", flatten: true, title, icon, schema })
const entity = (name: string, filter: object) => ({ name, selector: { entity: { filter } } })

class FloorPlan3dCard extends HTMLElement {
  #own: ScreenConfig & OldSettings = {}
  #config: CardConfig = {}
  #house = house
  #hass?: Hass
  #seen: unknown[] = []
  #news = { house: false, sky: false }
  #seenRooms: unknown[] = []
  #frame?: HTMLIFrameElement & { houseHost?: HouseHost }
  #timer?: ReturnType<typeof setTimeout>
  #told = 0
  #editing = false
  #screen = createScreen((on) => this.#frame?.houseHost?.dimmed?.(on))
  #player = draft?.player ?? createPlayer(this, () => this.#hass)
  #seenTablet: unknown[] = []
  #seenVacuum: unknown[] = []
  #seenCalendar: unknown[] = []
  #bell = createBell(`${APP}ding-dong.wav`)
  #ring = createRing(() => {
    this.#screen.awake()
    this.#frame?.houseHost?.ring?.()
  })

  setConfig(config: ScreenConfig & OldSettings) {
    const same = JSON.stringify(config) === JSON.stringify(this.#own)
    this.#own = { ...config }
    if (this.#frame && !same) this.#build()
    this.#watchScreen()
  }
  set preview(on: boolean) {
    if (this.#editing === !!on) return
    this.#editing = !!on
    this.#fit()
    this.#watchScreen()
  }
  get preview() { return this.#editing }
  set editMode(on: boolean) { this.preview = on }
  get editMode() { return this.#editing }
  set hass(hass: Hass) {
    this.#hass = hass
    const first = !this.#frame
    if (first) this.#build()
    this.#ring.check(hass, this.#config.doorbell_ring)
    if (first || !this.#frame) return
    const inRooms = [...roomEntities(this.#config), ...sceneEntities(this.#config), ...doorEntities(this.#config), ...presenceEntities(this.#config), ...gateEntities(this.#config), ...householdEntities(hass, this.#config), ...cameraEntities(this.#config), ...doorbellEntities(this.#config)].map((id) => hass.states[id])
    if (!inRooms.every((one, i) => one === this.#seenRooms[i])) {
      this.#seenRooms = inRooms
      this.#frame.houseHost?.roomsChanged?.()
    }
    this.#player.update()
    const tablet = tabletEntities(this.#config).map((id) => hass.states[id])
    if (!tablet.every((one, i) => one === this.#seenTablet[i])) {
      this.#seenTablet = tablet
      this.#frame.houseHost?.tabletChanged?.()
    }
    const robot = vacuumEntities(this.#config).map((id) => hass.states[id])
    if (!robot.every((one, i) => one === this.#seenVacuum[i])) {
      this.#seenVacuum = robot
      this.#frame.houseHost?.vacuumChanged?.()
    }
    const calendar = calendarEntities(this.#config).map((id) => hass.states[id])
    if (!calendar.every((one, i) => one === this.#seenCalendar[i])) {
      this.#seenCalendar = calendar
      this.#frame.houseHost?.calendarChanged?.()
    }
    const states = [...ENTITY_KEYS.map((key) => this.#config[key]), outdoorId(this.#config)].map((id) => hass.states[id ?? ""])
    if (states.every((one, i) => one === this.#seen[i])) return
    states.forEach((one, i) => { if (one !== this.#seen[i]) this.#news[(SKY_KEYS as readonly string[]).includes(ENTITY_KEYS[i] ?? "weather") ? "sky" : "house"] = true })
    this.#seen = states
    this.#tell()
  }
  #tell() {
    this.#timer ??= setTimeout(() => {
      this.#timer = undefined
      this.#told = Date.now()
      const { house, sky } = this.#news
      this.#news = { house: false, sky: false }
      if (house) this.#frame?.houseHost?.changed?.()
      if (sky) this.#frame?.houseHost?.skyChanged?.()
    }, Math.max(this.#told + EVERY_MS - Date.now(), 0))
  }
  #fit() {
    if (!this.#frame) return
    const wanted = this.#own.height ?? ""
    this.#frame.style.height = this.#editing ? "55dvh" : CSS.supports("height", wanted) ? wanted : "calc(100dvh - var(--header-height, 56px))"
    this.#frame.style.pointerEvents = this.#editing ? "none" : ""
  }
  #watchScreen() {
    if (this.isConnected && !this.#editing && !draft) this.#screen.start({ minutes: this.#own.dim_after, percent: this.#own.dim_brightness })
    else this.#screen.stop()
  }
  connectedCallback() {
    this.#watchScreen()
    shown.add(this)
    this.refresh()
  }
  refresh() {
    if (!stale || this.#editing) return
    if (installed) reloadOnce(installed)
    else location.reload()
  }
  #build() {
    if (!this.#hass) return
    if (problem) {
      const text = document.createElement("p")
      text.textContent = `FloorPlan3D: ${problem}`
      text.style.cssText = "margin:0;padding:24px;color:var(--primary-text-color,#fff);background:var(--ha-card-background,var(--card-background-color,#111));border-radius:12px"
      return this.replaceChildren(text)
    }
    this.#house = adopt(house, this.#own, this.#hass.states)
    this.#config = settingsOf(this.#house, this.#own)
    const { type: _, height: __, ...used } = this.#config
    const demo = !/"[a-z_]+\.[a-z0-9_]+"/.test(JSON.stringify({ ...used, rooms: roomEntities(this.#config), items: [], people: [], tablet_battery: "", tablet_charging: "" }))
    const pretended = demo ? demoHass(this.#hass, () => this.#frame?.houseHost?.roomsChanged?.()) : null
    const base = house.kind === "apartment" ? APARTMENT_DEMO : DEMO_CONFIG
    if (demo && !draft) {
      const shown = base === APARTMENT_DEMO || groundsOf(house).paved ? base : { ...base, driveway_gate: undefined }
      this.#house = adopt({ ...house, entities: undefined, buttons: [] }, { ...shown, festive: this.#config.festive }, pretended!.states)
      this.#config = settingsOf(this.#house, { ...shown, ...this.#own })
    } else if (demo) this.#config = { ...settingsOf({ ...house, entities: base }, { ...base, ...this.#own }), festive: this.#config.festive }
    const config = this.#config
    const demoPage = !!(window as { floorplan3dTesting?: boolean }).floorplan3dTesting
    const hass = () => pretended ?? this.#hass!
    const alone = !Object.keys(hass().states).length
    const [data, rooms, wicket, vacuum] = [createData(hass, config, demo), createRooms(hass, config, !!draft), createWicket(hass, config), createVacuum(alone ? aloneWithVacuum(this.#hass, this.#house, () => this.#frame?.houseHost?.vacuumChanged?.()) : hass, config)]
    const samples = !!hass().samples || alone
    const maps = samples ? createSamples(() => this.#house!) : { temperatures: undefined, ...createTrail(hass, config, () => this.#house!), ...createTraffic(hass, config) }
    const frame: HTMLIFrameElement & { houseHost?: HouseHost } = document.createElement("iframe")
    frame.title = "FloorPlan3D"
    frame.houseHost = { house: this.#house, draft, config: { festive: config.festive, testing: !!draft || demoPage || !!house.entities?.show_conditions, fps: demoPage || !!house.entities?.show_fps, rooms3d: !!house.entities?.rooms_3d, demo, samples, bell: { volume: this.#config.doorbell_volume, from: this.#config.doorbell_quiet_from, to: this.#config.doorbell_quiet_to } }, get: data.get, rooms: rooms.list, menus: () => rooms.menu(), buttons: () => rooms.buttons(), doors: rooms.doors, drivewayGate: rooms.drivewayGate, gates: rooms.gates, presence: rooms.presence, scenes: rooms.scenes, household: createHousehold(hass, config), cameras: () => listCameras(hass(), config), showCamera: (id, box) => this.#player.show(demo ? undefined : cameraEntity(config, id), box), bell: this.#bell, wicket: wicket.view, vacuum: vacuum.view, trails: maps.trails, trail: maps.trail, calendar: createCalendar(hass, config), travel: createPast(hass, config), traffic: maps.traffic, visits: "visits" in maps ? maps.visits : undefined, temperatures: maps.temperatures, tablet: () => readTablet(hass(), config), showPerson: (who) => this.#showMore(config.household?.[who]), showMore: (id) => { if ([...roomEntities(config), config.vacuum?.entity].includes(id)) this.#showMore(id) }, act: (command) => (command.do === "wicket" ? wicket.open() : vacuum.knows(command.do) ? vacuum.act(command) : rooms.act(command)), active: () => this.#screen.awake() }
    frame.src = HOUSE
    frame.style.cssText = "display:block;width:100%;border:0;background:#030712"
    this.style.cssText = "display:block;position:relative;isolation:isolate"
    this.#player.stop()
    this.#frame = frame
    this.#fit()
    this.replaceChildren(frame)
  }
  #showMore(entityId: string | undefined) {
    if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }))
  }
  disconnectedCallback() {
    shown.delete(this)
    this.#screen.stop()
    this.#player.stop()
    this.#bell.end()
    clearTimeout(this.#timer)
    this.#timer = undefined
  }
  getCardSize() { return 12 }
  getGridOptions() { return { columns: "full", min_columns: 6 } }
  static getStubConfig() { return {} }
  static getConfigForm() {
    return {
      schema: [
        group("Tablet: bateria i przyciemnianie", "mdi:tablet", [
          entity("tablet_battery", { domain: "sensor", device_class: "battery" }), entity("tablet_charging", { domain: ["binary_sensor", "sensor"] }),
          { name: "dim_after", default: 5, selector: { number: { min: 0, max: 120, mode: "box", unit_of_measurement: "min" } } },
          { name: "dim_brightness", default: 0, selector: { number: { min: 0, max: 100, mode: "slider", unit_of_measurement: "%" } } },
        ]),
        group("Dzwonek na tym ekranie", "mdi:doorbell-video", [
          { name: "doorbell_volume", default: 80, selector: { number: { min: 0, max: 100, mode: "slider", unit_of_measurement: "%" } } },
          { name: "doorbell_quiet_from", selector: { time: { no_second: true } } }, { name: "doorbell_quiet_to", selector: { time: { no_second: true } } },
        ]),
        { name: "height", selector: { text: {} } },
      ],
      computeLabel: ({ name }: { name: string }) => LABELS[name] ?? name,
    }
  }
}
let settle: ReturnType<typeof setTimeout> | undefined
watchHouse((files) => {
  stale = true
  installed = files
  clearTimeout(settle)
  settle = setTimeout(() => shown.forEach((one) => one.refresh()), SETTLE_MS)
})
if (!customElements.get(CARD)) customElements.define(CARD, FloorPlan3dCard)
const listed = ((window as { customCards?: object[] }).customCards ??= [])
listed.push({ type: CARD, name: "FloorPlan3D", description: "Dom 3D z przepływem energii na żywo", preview: false })

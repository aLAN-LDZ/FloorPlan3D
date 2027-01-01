import { GARAGE_ID } from "./building/plan"
import type { ItemIcon } from "./house/item"
import type { SkySpot } from "~/utils/daytime"
import type { WasteKind } from "~/utils/waste"
import type { NewYearShow } from "~/utils/new-year"
import type { Season } from "~/utils/year-season"

export interface SceneWeather { clouds: number; rain: number; snow: number; fog: number; wind: number; thunder?: boolean; rainbow?: boolean }

export type Chore = "water" | "play" | "shovel" | "plow" | "snowman" | "rake" | "mow" | "rain" | "fire" | "plug" | "sparkler"

export interface SceneLive { pv: number; load: number; grid: number; battery: number; soc: number; car?: number; heatPump?: number }

export type SceneLabel = "pv" | "home" | "battery" | "grid" | "car" | "heatPump" | "weather" | "inverter" | "septic" | "water"

export interface DayRow { values: (number | null)[]; colors: number[] }

export type HouseView = "outside" | "ground" | "upper"

export interface RoomDevice {
  id: string
  name: string
  kind: "light" | "switch" | "media" | "cover" | "climate" | "run" | "sensor" | "item"
  on: boolean
  available: boolean
  level?: number
  dimmable?: boolean
  careful?: boolean
  tree?: boolean
  gate?: boolean
  moving?: "opening" | "closing"
  operable?: boolean
  color?: number
  target?: number
  current?: number
  min?: number
  max?: number
  step?: number
  temperature?: boolean
  value?: string
  icon?: ItemIcon
  members?: RoomDevice[]
}

export interface VacuumSpot { level: "ground" | "upper"; at: readonly [x: number, z: number]; turn: number }
export interface VacuumPose { state: "cleaning" | "returning" | "docked" | "paused" | "idle" | "error" | "lost"; mode?: "vacuum" | "mop" | "both"; dock?: VacuumSpot; spot?: VacuumSpot }

export interface SceneTrail { level: "ground" | "upper"; tracks: readonly { kind: "vacuum" | "mop" | "both"; points: readonly (readonly [x: number, z: number])[] }[]; kind: "all" | "vacuum" | "mop" }

export interface SceneWind { speed?: number; from?: number }

/** `kinds`: co wykryły encje `event` (osoba, auto), najnowsze pierwsze. `until`: kiedy ich wykrycie wygaśnie. */
export interface Presence { on: boolean; since: number; kinds?: string[]; until?: number }

export interface SceneState {
  view?: HouseView
  room?: string | null
  item?: string | null
  plan?: string | null
  tilt?: 0 | 1 | 2
  wide?: boolean
  planLook?: { turn: number; tilt: 0 | 1 | 2 }
  covered?: Covered | null
  rooms?: Record<string, RoomDevice[]>
  drivewayGate?: RoomDevice
  gates?: Record<string, RoomDevice>
  wicketOpen?: boolean
  past?: "jump" | "play"
  waste?: readonly WasteKind[]
  vacuum?: VacuumPose | null
  doors?: Record<string, boolean>
  presence?: Record<string, Presence>
  heat?: Record<string, number> | null
  heatBlend?: boolean
  picking?: { rooms: string[]; picked: string[] } | null
  trail?: SceneTrail | null
  alerts?: readonly SceneLabel[]
  household?: Household
  live?: SceneLive
  car?: boolean
  carPlugged?: boolean
  festive?: boolean
  fireworks?: NewYearShow | null
  heatPump?: boolean
  defrost?: number | null
  septic?: boolean
  flags?: SceneLabel[]
  water?: { flowing: boolean } | null
  weatherStation?: boolean
  weather: SceneWeather | null
  wind?: SceneWind | null
  lit: boolean
  gateway: boolean
  sun: boolean
  sky?: { sun: SkySpot; moon: SkySpot }
  moonPhase?: number
  inverter: boolean
  connected: boolean
  battery: boolean
  panels: boolean
  panelSnow?: boolean
  grid: boolean
  dayBars?: { at: SceneLabel; rows: (DayRow | null)[]; picked: number | null } | null
}

export const gateOf = ({ rooms }: SceneState) => rooms?.[GARAGE_ID]?.find((one) => one.gate)

export interface Yard { done: Partial<Record<Chore, number>>; snowedAt: number | null }

export interface Household { people: Record<string, boolean>; sedan: boolean; suv: boolean }

export interface Covered { right: number; bottom: number }

export interface SceneCamera { spot: string; yaw: number; sway: number; swaying: number; holding: number; zoom: number; x: number; y: number; look: [yaw: number, pitch: number] }

export interface HouseScene {
  ready: Promise<void>
  start: (onBuilt: () => void) => void
  update: (state: SceneState) => void
  play: (chore: Chore) => void
  zoomBy: (factor: number) => void
  focus: (device: SceneLabel | null, covered?: Covered) => void
  goHome: () => void
  camera: () => SceneCamera
  aim: (camera: SceneCamera) => void
  placeButtons: () => void
  moveButton: (id: string, clientX: number, clientY: number, lift: boolean) => readonly [number, number, number] | null
  busy: () => boolean
  rest: (on: boolean) => void
  swing: (on: boolean) => void
  dispose: () => void
}

export interface SceneOptions {
  reducedMotion: boolean
  still?: boolean
  quick?: boolean
  season: Season
  snow?: boolean
  wheelPad?: HTMLElement | null
  labelBox?: HTMLElement | null
  onPick?: (device: SceneLabel) => void
  onRoom?: (room: string) => void
  onLeave?: () => void
  onTurn?: (by: 1 | -1) => void
  onDevice?: (id: string) => void
  zoomable?: boolean
  yard?: Yard
  onChore?: (chore: Chore) => void
}

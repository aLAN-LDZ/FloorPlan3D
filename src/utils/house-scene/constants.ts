import { CM, DOOR_X, GROUNDS, HOUSE, PLOT, WALLS_BOX, wx, wz } from "./building/plan"
import type { Mount, Mounted } from "./house/format"
import { MOUNTED, mountOf } from "./house/mounts"
import { CAR_SIZE, type Placed } from "./house/plot"

export const AMBER = 0xfbbf24
export const GREEN = 0x34d399

export const FLOW = { pv: AMBER, home: 0x60a5fa, battery: GREEN, grid: 0xf87171, car: 0xa78bfa, heatPump: 0xfb923c }

export const HOUSE_X = DOOR_X
export const { drive: DRIVEWAY, from: DRIVE_START, discWicket: WICKET, gate: GATE_POSTS, trees: TREES, bushes: BUSHES } = GROUNDS
const placeOf = (key: Placed) => { const [x, z] = PLOT.placeOf(key); return [wx(x), wz(z)] as const }
export const [CAR_X, CAR_Z] = placeOf("suv")
export const [SEDAN_X, SEDAN_Z] = placeOf("sedan")
const turnOf = (key: "suv" | "sedan") => ((HOUSE.outside.turns?.[key] ?? 0) * Math.PI) / 180
export const CAR_TURN = turnOf("suv")
export const SEDAN_TURN = turnOf("sedan")
export const CAR_MOVED = !!HOUSE.outside.places?.suv || GROUNDS.surfaces.length > 0 || !!CAR_TURN
export const LANED = GROUNDS.paved || !!GROUNDS.lane
export const onDriveway = (x: number, z: number) => GROUNDS.paved && x > DRIVEWAY[0] && x < DRIVEWAY[1] && z > DRIVE_START + 0.82
export const { radius: ISLAND_RADIUS, middle: ISLAND_Z, right: WIDER, left: LEFTER, back: DEEPER } = PLOT.size
export { CAR_SIZE }

export const WALL_X = wx(WALLS_BOX[1])
export interface Frame { x: number; z: number; turn: number; put: (along: number, out: number) => readonly [x: number, z: number] }
function frameOf({ at, turn: degrees }: Mount): Frame {
  const turn = (degrees * Math.PI) / 180
  const [x, z, sin, cos] = [wx(at[0]), wz(at[1]), Math.round(Math.sin(turn) * 1e9) / 1e9, Math.round(Math.cos(turn) * 1e9) / 1e9]
  return { x, z, turn, put: (along, out) => [x + along * cos + out * sin, z - along * sin + out * cos] }
}
export const MOUNTS = Object.fromEntries(MOUNTED.map((key) => [key, frameOf(mountOf(HOUSE, key))])) as Record<Mounted, Frame>
export const MOVED_BOX = !!HOUSE.equipment.mounts?.wallbox
export const facing = (turn: number) => [undefined, undefined, 3, 2][((Math.round((turn * 2) / Math.PI) % 4) + 4) % 4]
const { inverter } = HOUSE.equipment
const [BACK, SIDEWAYS] = [inverter.turn ?? 0, (inverter.turn ?? 0) % 180 === 90]
export const EQUIPMENT = {
  ...frameOf({ at: SIDEWAYS ? [inverter.wall, inverter.at] : [inverter.at, inverter.wall], turn: BACK }),
  battery: (inverter.battery - inverter.at) * (BACK === 0 || BACK === 270 ? 1 : -1), scale: 0.62,
} as const
export const WALLBOX = MOUNTS.wallbox
export { CM }
export const POWER_BOX = { y: 0.93, width: 0.42, height: 0.54, depth: 0.15, apart: 0.1 } as const

export const edgeZ = (x: number) => ISLAND_Z + Math.sqrt((ISLAND_RADIUS - 0.1) ** 2 - x ** 2)
export const GATE_RADIUS = ISLAND_RADIUS - 0.24
export const gateZ = (x: number) => ISLAND_Z + Math.sqrt(GATE_RADIUS ** 2 - x ** 2)

export const WORLD_SCALE = 5.7 / ISLAND_RADIUS

export const LOGO_SHARE = 0.42
export const INTRO_SECONDS = 3

export const IDLE_W = 50

export const BASE_YAW = -0.3

import * as THREE from "three"
import { AREA, FIELDS, FLATS, FOOTPRINT, H, HAS_UPPER, OVERHEAD, PARTS, PANEL, placed, ROOF, ROOFS, SOLAR, WALLS_BOX, wx, wy, wz, type Rect } from "./building/plan"
import { overOf } from "./house/roofs"
import { CAR_SIZE, CAR_TURN, CAR_X, CAR_Z, MOUNTS, POWER_BOX, SEDAN_TURN, SEDAN_X, SEDAN_Z, type Frame } from "./constants"
import { WATER } from "./devices/water"
import type { Stage } from "./stage"
import type { SceneLabel, SceneState } from "./types"

const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
type Range = [from: number, to: number]
function wall([x0, x1]: Range, [y0, y1]: Range, [z0, z1]: Range) {
  const one = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), solid)
  one.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return one
}
function slope(side: -1 | 1) {
  const { cross, run, middle, eaves, top, ridge } = ROOF!
  const across = ridge === "z" ? wx : wz
  const edge = side < 0 ? cross[0] : cross[1]
  const shape = new THREE.Shape([[middle, eaves], [edge, eaves], [middle, top]].map(([u, h]) => new THREE.Vector2(across(u!), wy(h!))))
  const along = ridge === "z" ? wz : wx
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: along(run[1]) - along(run[0]), bevelEnabled: false })
  if (ridge === "x") geometry.rotateY(-Math.PI / 2).translate(along(run[1]), 0, 0)
  else geometry.translate(0, 0, along(run[0]))
  return new THREE.Mesh(geometry, solid)
}

const mass = ([x0, x1, z0, z1]: Rect, low: number, high: number) => wall([wx(x0), wx(x1)], [wy(low), wy(high)], [wz(z0), wz(z1)])
const solar = SOLAR
const lay = (points: number[]) => { const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); return new THREE.Mesh(geometry, solid) }
const lids = ROOFS.map((roof) => {
  const at: number[] = []
  for (const { area } of roof.slopes) for (let i = 1; i < area.length - 1; i++) for (const [x, z] of [area[0]!, area[i]!, area[i + 1]!]) at.push(wx(x), wy(overOf(roof, x, z)), wz(z))
  return lay(at)
})
const fields = FIELDS.flatMap(({ roof: { id }, covered }): THREE.Mesh[] => {
  const flat = FLATS.find((one) => one.id === id)
  if (flat) return covered.map((rect) => mass(rect, flat.top, flat.top + 65))
  const roof = ROOFS.find(({ spec }) => spec.id === id)
  if (!roof) return []
  return [lay(covered.flatMap(([x0, x1, z0, z1]) => ([[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]] as const).flatMap(([x, z]) => [wx(x), wy(overOf(roof, x, z) + 12), wz(z)])))]
})
const slopes = ROOF ? ([-1, 1] as const).map((side) => ({ side, one: slope(side) })) : []
const PANELS: THREE.Object3D[] = [
  ...slopes.filter(({ side }) => solar.some((one) => "side" in one && (one.side === "left" || one.side === "back" ? -1 : 1) === side)).map(({ one }) => one),
  ...fields,
  ...solar.flatMap((one) => ("flat" in one && FLATS[one.flat] ? [mass([one.at[0] - 15, one.at[0] + one.columns * (PANEL.d + PANEL.gap) + 15, one.at[1] - 10, one.at[1] + (one.rows - 1) * (PANEL.w + 172) + PANEL.w + 10], FLATS[one.flat]!.top, FLATS[one.flat]!.top + 48)] : [])),
]
const HOME: THREE.Object3D[] = [
  ...FOOTPRINT.map((rect) => mass(rect, H.terrain, H.ceiling)),
  ...FLATS.map(({ over, base, top, parapet = 0 }) => mass(over, base, top + parapet)),
  ...PARTS.filter(({ over, look }) => look !== "glass" && look !== "metal" && Math.min(over[1] - over[0], over[3] - over[2]) >= 15).map(({ over, low, high }) => mass(over, low, high)),
  ...OVERHEAD.map(({ over, low, high }) => mass(over, low, high)),
  ...(ROOF ? [mass([Math.max(ROOF.over[0], WALLS_BOX[0]), Math.min(ROOF.over[1], WALLS_BOX[1]), Math.max(ROOF.over[2], WALLS_BOX[2]), Math.min(ROOF.over[3], WALLS_BOX[3])], H.ceiling, ROOF.eaves)] : HAS_UPPER ? AREA.upper.map((rect) => mass(rect, H.ceiling, H.upperCeiling)) : []),
  ...lids,
  ...slopes.map(({ one }) => one),
  ...PANELS,
]
for (const one of HOME) one.updateMatrixWorld()

export const houseAway = (ray: THREE.Raycaster) => ray.intersectObjects(HOME, false)[0]?.distance ?? Infinity

const SPARE = 0.05
const UP = new THREE.Vector3(0, 1, 0)

export function createSight({ camera, world }: Stage) {
  const ray = new THREE.Raycaster()
  const eye = new THREE.Vector3()
  const covered = (point: THREE.Vector3, turn: number) => {
    eye.copy(camera.position)
    world.worldToLocal(eye).applyAxisAngle(UP, turn).sub(point)
    ray.far = eye.length()
    ray.set(point, eye.normalize())
    return ray.intersectObjects(HOME, false).length > 0
  }
  return (point: THREE.Vector3, before: boolean) => {
    const sides = [covered(point, -SPARE), covered(point, SPARE)]
    return before ? sides.includes(false) : !sides.includes(true)
  }
}

const wired = (state: SceneState, key: SceneLabel) => !!state.flags?.includes(key)
type Device = [device: SceneLabel, solid: THREE.Mesh, stands: (state: SceneState) => boolean]
function standing(x: number, z: number, turn: number) {
  const one = wall([-CAR_SIZE[0] / 2, CAR_SIZE[0] / 2], [0, 0.95], [-CAR_SIZE[1] / 2, CAR_SIZE[1] / 2])
  one.position.applyAxisAngle(UP, turn).add(new THREE.Vector3(x, 0, z))
  one.rotation.y = turn
  return one
}
function hung({ x, z, turn }: Frame, ...ranges: [Range, Range, Range]) {
  const one = wall(...ranges)
  one.position.applyAxisAngle(UP, turn).add(new THREE.Vector3(x, 0, z))
  one.rotation.y = turn
  return one
}
const STATION = wall([-0.5, 0.5], [0, 1.75], [-0.4, 0.4])
const SEPTIC = wall([-0.45, 0.45], [0, 0.35], [-0.45, 0.45])
const DEVICES: Device[] = [
  ["heatPump", hung(MOUNTS.heatPump, [-0.55, 0.55], [0, 1.1], [0, 0.65]), (state) => wired(state, "heatPump")],
  ["grid", hung(MOUNTS.powerBox, [-0.35, 0.35], [0, POWER_BOX.y + 0.4], [0, 0.3]), (state) => wired(state, "grid")],
  ...[...(placed("suv") ? [[CAR_X, CAR_Z, CAR_TURN]] : []), ...(placed("sedan") ? [[SEDAN_X, SEDAN_Z, SEDAN_TURN]] : [])].map(([x, z, turn]): Device => ["car", standing(x!, z!, turn!), (state) => wired(state, "car")]),
  ["weather", STATION, (state) => wired(state, "weather")],
  ["water", hung(MOUNTS.water, [-0.2, 0.2], [WATER.y - 0.5, WATER.y + 0.15], [-0.03, 0.17]), (state) => wired(state, "water")],
  ["septic", SEPTIC, (state) => wired(state, "septic")],
]
for (const [, one] of DEVICES) one.updateMatrixWorld()

export function createPicker({ camera, world, canvas, shared, spread }: Stage) {
  const ray = new THREE.Raycaster()
  const point = new THREE.Vector2()
  const toWorld = new THREE.Matrix4()
  return (clientX: number, clientY: number): SceneLabel | null => {
    const { state } = shared
    if ((state.view ?? "outside") !== "outside") return null
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    point.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2)
    ray.setFromCamera(point, camera)
    ray.ray.applyMatrix4(toWorld.copy(world.matrixWorld).invert())
    for (const [key, one] of [["station", STATION], ["septic", SEPTIC]] as const) {
      [one.position.x, one.position.z] = spread.whereIs(key)
      one.updateMatrixWorld()
    }
    const devices = DEVICES.filter(([, , stands]) => stands(state))
    const hit = ray.intersectObjects([...devices.map(([, one]) => one), ...HOME], false)[0]
    if (!hit) return null
    const device = devices.find(([, one]) => one === hit.object)
    if (device) return device[0]
    if (wired(state, "pv") && PANELS.includes(hit.object)) return "pv"
    return wired(state, "home") ? "home" : null
  }
}

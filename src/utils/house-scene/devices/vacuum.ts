import * as THREE from "three"
import type { Home } from "../building/home"
import { CM, floorOf, nearestRoom, roomOf, wx, wy, wz } from "../building/plan"
import type { Rooms } from "../building/rooms"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import type { VacuumPose, VacuumSpot } from "../types"
import { blackGlass, graphite } from "./inverter"

const METRE = 100 * CM
const SIZE = METRE * 1.15
const [STATION_WIDE, STATION_DEEP, STATION_HIGH] = [0.36, 0.44, 0.52]
const NEAR_WALL = 0.7 * METRE
const PARKED = 0.27 * SIZE
const FAR = 4 * METRE
const USUAL_SECONDS = 3
const LONGEST_SECONDS = 15
const TURN_PACE = 5
const TAG_HIGH = 0.4 * SIZE
const TONES: Record<VacuumPose["state"], number> = { cleaning: 0x38bdf8, returning: 0x38bdf8, docked: 0x34d399, paused: 0xfbbf24, idle: 0xfbbf24, error: 0xf87171, lost: 0x6b7280 }

const MOPPING = 0xa78bfa

interface Place { level: VacuumSpot["level"]; x: number; y: number; z: number; turn: number }
const radians = (turn: number) => (turn * Math.PI) / 180
function floorAt({ level, at: [x, z] }: VacuumSpot) {
  return wy(nearestRoom(level, wx(x), wz(z))?.base ?? floorOf(level))
}
const standing = (spot: VacuumSpot): Place => ({ level: spot.level, x: wx(spot.at[0]), y: floorAt(spot), z: wz(spot.at[1]), turn: radians(spot.turn) })
function stationAt(spot: VacuumSpot): Place {
  const place = standing(spot)
  const room = nearestRoom(spot.level, place.x, place.z)
  const rect = room && roomOf(room.id)?.inside.map((one) => ({ one, away: Math.hypot(Math.max(one[0] - spot.at[0], spot.at[0] - one[1], 0), Math.max(one[2] - spot.at[1], spot.at[1] - one[3], 0)) })).sort((a, b) => a.away - b.away)[0]?.one
  if (!rect) return place
  const [x0, x1, z0, z1] = [wx(rect[0]), wx(rect[1]), wz(rect[2]), wz(rect[3])]
  const quarter = (Math.round(spot.turn / 90) % 4 + 4) % 4
  const sideways = quarter % 2 === 1
  const [halfX, halfZ] = sideways ? [STATION_DEEP * SIZE / 2, STATION_WIDE * SIZE / 2] : [STATION_WIDE * SIZE / 2, STATION_DEEP * SIZE / 2]
  const within = (value: number, from: number, to: number) => (from > to ? (from + to) / 2 : THREE.MathUtils.clamp(value, from, to))
  const at = { x: within(place.x, x0 + halfX, x1 - halfX), z: within(place.z, z0 + halfZ, z1 - halfZ) }
  const walls = [z0 + halfZ, x0 + halfX, z1 - halfZ, x1 - halfX]
  const key = sideways ? "x" : "z"
  if (Math.abs(at[key] - walls[quarter]!) < NEAR_WALL) at[key] = walls[quarter]!
  return { ...place, ...at, turn: (quarter * Math.PI) / 2 }
}

export type Vacuum = ReturnType<typeof createVacuum>
export function createVacuum({ world, shared, options }: Stage, parts: { home: Home; rooms: Rooms }) {
  const white = mat(0xf1f3f5, { roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 })
  const [grey, glass] = [graphite(), blackGlass()]
  for (const one of [white, grey, glass]) parts.home.roomLight.light(one)

  const robot = new THREE.Group()
  const station = new THREE.Group()
  {
    const body = new THREE.Group()
    mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.075, 40), white, body, 0, 0.055, 0)
    mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.012, 40), white, body, 0, 0.098, 0)
    mesh(new THREE.CylinderGeometry(0.178, 0.178, 0.03, 40, 1, true, -1.2, 2.4), grey, body, 0, 0.05, 0)
    mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.022, 28), grey, body, 0, 0.113, -0.055)
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 24), glass, body, 0, 0.126, -0.055)
    mesh(box(0.07, 0.006, 0.02), glass, body, 0, 0.106, 0.085)
    robot.add(body)
    mesh(box(STATION_WIDE, STATION_HIGH - 0.17, STATION_DEEP), white, station, 0, 0.17 + (STATION_HIGH - 0.17) / 2, 0)
    mesh(box(STATION_WIDE, 0.18, 0.1), white, station, 0, 0.09, -STATION_DEEP / 2 + 0.05)
    for (const side of [-1, 1]) mesh(box(0.025, 0.18, STATION_DEEP), white, station, side * (STATION_WIDE / 2 - 0.0125), 0.09, 0)
    mesh(box(STATION_WIDE, 0.014, STATION_DEEP + 0.12), grey, station, 0, 0.007, 0.06)
    mesh(box(STATION_WIDE - 0.05, 0.05, 0.012), glass, station, 0, STATION_HIGH - 0.07, STATION_DEEP / 2)
    mesh(box(STATION_WIDE - 0.08, 0.012, STATION_DEEP - 0.14), white, station, 0, STATION_HIGH + 0.004, -0.03)
    for (const group of [body, station]) {
      fuse(group)
      group.traverse((o) => { o.castShadow = false })
    }
  }
  const flat = (geometry: THREE.BufferGeometry, color: number, opacity: number, y: number, parent: THREE.Object3D) => {
    const one = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, toneMapped: false }))
    one.position.y = y
    parent.add(one)
    return one
  }
  flat(new THREE.CircleGeometry(0.2, 32), 0x000000, 0.3, 0.006, robot)
  flat(new THREE.PlaneGeometry(STATION_WIDE + 0.06, STATION_DEEP + 0.06), 0x000000, 0.28, 0.004, station)
  const halo = flat(new THREE.RingGeometry(0.19, 0.215, 48), TONES.docked, 0.9, 0.012, robot)
  const wave = flat(new THREE.RingGeometry(0.2, 0.215, 48), TONES.cleaning, 0, 0.01, robot)
  for (const one of [robot, station]) {
    one.userData.cut = one.userData.whole = true
    one.visible = false
    one.scale.setScalar(SIZE)
    world.add(one)
  }

  let seen: VacuumPose | null | undefined
  let dock: Place | null = null
  let dockKey = ""
  let goal: Place | null = null
  let now: Place | null = null
  let left = 0
  let heardAt = -Infinity
  let pace = USUAL_SECONDS
  function hear(pose: VacuumPose | null | undefined) {
    const key = JSON.stringify(pose?.dock ?? null)
    if (key !== dockKey) {
      dockKey = key
      dock = pose?.dock ? stationAt(pose.dock) : null
      if (dock) {
        station.position.set(dock.x, dock.y, dock.z)
        station.rotation.y = dock.turn
      }
    }
    const home = dock && { ...dock, x: dock.x + Math.sin(dock.turn) * PARKED, z: dock.z + Math.cos(dock.turn) * PARKED }
    const next = pose?.state === "docked" ? home : pose?.spot ? standing(pose.spot) : pose?.state === "lost" ? home : null
    if (next && goal && next.x === goal.x && next.z === goal.z && next.level === goal.level) return
    const heard = performance.now() / 1000
    if (next && goal) pace = THREE.MathUtils.clamp(THREE.MathUtils.lerp(pace, heard - heardAt, 0.4), 1, LONGEST_SECONDS)
    heardAt = heard
    goal = next
    left = pace
    if (!goal || !now || now.level !== goal.level || options.reducedMotion || Math.hypot(goal.x - now.x, goal.z - now.z) > FAR) {
      now = goal && { ...goal }
      left = 0
    }
  }
  function turnTo(wanted: number, most: number) {
    const by = THREE.MathUtils.euclideanModulo(wanted - now!.turn + Math.PI, Math.PI * 2) - Math.PI
    now!.turn += THREE.MathUtils.clamp(by, -most, most)
  }
  function moveVacuum(time: number, dt: number, inside: number) {
    const { vacuum, view } = shared.state
    if (vacuum !== seen) hear(seen = vacuum)
    if (now && goal && dt > 0) {
      const [dx, dz] = [goal.x - now.x, goal.z - now.z]
      const far = Math.hypot(dx, dz)
      if (left > 0 && far > 0.005 * METRE) {
        const share = Math.min(dt / left, 1)
        const docking = vacuum?.state === "docked"
        if (!docking && far > 0.04 * METRE) turnTo(Math.atan2(dx, dz), dt * TURN_PACE)
        now.x += dx * share
        now.z += dz * share
        left -= dt
      } else turnTo(goal.turn, dt * TURN_PACE)
    }
    const near = inside > 0.2
    station.visible = near && !!dock && dock.level === view
    robot.visible = near && !!now && now.level === view
    if (!robot.visible || !now) return
    robot.position.set(now.x, now.y, now.z)
    robot.rotation.y = now.turn
    const state = vacuum?.state ?? "docked"
    const busy = state === "cleaning" || state === "returning"
    halo.material.color.setHex(vacuum?.mode === "mop" ? MOPPING : TONES[state])
    halo.material.opacity = busy || state === "error" ? 0.65 + Math.sin(time * 4) * 0.3 : 0.7
    wave.visible = state === "cleaning" && !options.reducedMotion
    if (wave.visible) {
      wave.material.color.setHex(vacuum?.mode === "mop" || vacuum?.mode === "both" ? MOPPING : TONES.cleaning)
      const t = (time * 0.6) % 1
      wave.scale.setScalar(1 + t * 1.3)
      wave.material.opacity = (1 - t) * 0.55
    }
  }
  const tag = new THREE.Vector3()
  function placeVacuumTag() {
    const element = options.labelBox?.querySelector<HTMLElement>("[data-vacuum]")
    if (!element) return
    const { room } = shared.state
    const here = room ? shared.indoors > 0.95 && !!now && nearestRoom(now.level, now.x, now.z)?.id === room : shared.indoors === 0 && shared.cutSettled
    parts.rooms.place(element, now ? tag.set(now.x, now.y + TAG_HIGH, now.z) : undefined, robot.visible && here)
  }
  return { moveVacuum, placeVacuumTag }
}

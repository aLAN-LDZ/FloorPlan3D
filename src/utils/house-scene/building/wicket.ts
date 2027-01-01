import * as THREE from "three"
import { GATE_RADIUS, ISLAND_Z, WICKET, gateZ } from "../constants"
import { GROUNDS } from "./plan"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import { archStrip, BAR_GAP, GATE_HEIGHT as HEIGHT, GROUND } from "./driveway-gate"

const SECONDS = 1.1
const SWING = 1.5
const NEAR = 2.2

const middle = GROUNDS.discIntercom
const angleOf = (x: number) => Math.asin(x / GATE_RADIUS)


export type Wicket = ReturnType<typeof createWicket>
export function createWicket({ spread, shared, options }: Stage, parts: { walkers: () => readonly THREE.Object3D[] }) {
  const { aslant } = GROUNDS
  const spanOf = (wicket: readonly [number, number], [from, to]: readonly [number, number]) => [Math.min(wicket[0], from), Math.max(wicket[1], to)] as const
  const [left, right] = spanOf(GROUNDS.wicket, GROUNDS.panel)
  const [first, last] = spanOf(WICKET, GROUNDS.discPanel).map(angleOf) as [number, number]
  const world = spread.frontGroup((left + right) / 2, Math.sin((first + last) / 2) * GATE_RADIUS, (aslant?.wide ?? right - left) / ((last - first) * GATE_RADIUS), aslant)
  const black = mat(0x0b0c0e, { metalness: 0.45, roughness: 0.45 })
  function panel(parent: THREE.Object3D, x0: number, x1: number, low: number) {
    const [from, to] = [angleOf(x0), angleOf(x1)]
    mesh(archStrip(from, to, 0.05, 0.045), black, parent, 0, HEIGHT - 0.045, 0)
    mesh(archStrip(from, to, 0.04, 0.035), black, parent, 0, low, 0)
    const count = Math.max(Math.floor((to - from) * GATE_RADIUS / BAR_GAP), 1)
    for (let i = 0; i < count; i++) {
      const angle = THREE.MathUtils.lerp(from, to, (i + 0.5) / count)
      const bar = mesh(box(0.034, HEIGHT - low - 0.02, 0.026), black, parent, Math.sin(angle) * GATE_RADIUS, (HEIGHT + low) / 2, ISLAND_Z + Math.cos(angle) * GATE_RADIUS)
      bar.rotation.y = angle
    }
  }
  const still = new THREE.Group()
  world.add(still)
  if (GROUNDS.discPanel[1] - GROUNDS.discPanel[0] > 0.1) panel(still, ...GROUNDS.discPanel, 0.09)
  for (const x of WICKET) mesh(box(0.08, HEIGHT + 0.06, 0.08), black, still, x, (HEIGHT + 0.06) / 2, gateZ(x)).rotation.y = angleOf(x)

  const intercom = new THREE.Group()
  intercom.position.set(middle, HEIGHT - 0.13, gateZ(middle))
  intercom.rotation.y = angleOf(middle)
  still.add(intercom)
  const front = 0.058
  mesh(box(0.15, 0.32, 0.07), mat(0x1b1e23, { metalness: 0.5, roughness: 0.35 }), intercom, 0, 0, 0.022)
  mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 24).rotateX(Math.PI / 2), mat(0x05070a, { metalness: 0.6, roughness: 0.08 }), intercom, 0, 0.085, front)
  mesh(new THREE.TorusGeometry(0.034, 0.007, 10, 28), mat(0xbfdcff, { emissive: 0x6fb2ff, emissiveIntensity: 1.8 }), intercom, 0, -0.07, front).castShadow = false
  fuse(still)

  const leaf = new THREE.Group()
  leaf.position.set(WICKET[1], 0, gateZ(WICKET[1]))
  world.add(leaf)
  const bent = new THREE.Group()
  bent.position.copy(leaf.position).negate()
  leaf.add(bent)
  panel(bent, WICKET[0] + 0.05, WICKET[1] - 0.05, GROUND + 0.05)
  fuse(leaf)

  spread.unbend(world)
  const at = { open: 0, fresh: true, moving: false }
  const spot = { x: GROUNDS.exit, z: gateZ(GROUNDS.exit) }
  spread.onMove((value) => {
    if (aslant) [spot.x, spot.z] = [THREE.MathUtils.lerp(GROUNDS.exit, aslant.leaf[0], value), THREE.MathUtils.lerp(gateZ(GROUNDS.exit), aslant.leaf[1], value)]
    else [spot.x, spot.z] = farAt(value)
  })
  function farAt(value: number) { const x = THREE.MathUtils.lerp(GROUNDS.exit, GROUNDS.farExit, value); return [x, value ? spread.rimZ(x) : gateZ(x)] as const }
  function moveWicket(dt: number, expected = false, leap = false) {
    const passing = expected || parts.walkers().some(({ visible, position }) => visible && Math.abs(position.x - spot.x) < 0.7 && Math.abs(position.z - spot.z) < NEAR)
    const goal = passing || shared.state.wicketOpen ? 1 : 0
    const step = leap || options.reducedMotion || (at.fresh && !passing) ? 1 : dt / SECONDS
    at.fresh = false
    at.moving = goal !== at.open
    at.open += THREE.MathUtils.clamp(goal - at.open, -step, step)
    leaf.rotation.y = -SWING * THREE.MathUtils.smoothstep(at.open, 0, 1)
  }
  return { moveWicket, leaf, wicketAt: () => at.open, wicketMoving: () => at.moving }
}

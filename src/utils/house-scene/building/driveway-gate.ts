import * as THREE from "three"
import { GATE_RADIUS, ISLAND_RADIUS, ISLAND_Z, gateZ } from "../constants"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import type { Gate } from "../house/grounds"
import { GROUNDS } from "./plan"

const SECONDS = 10
export const GATE_HEIGHT = 0.56
const HEIGHT = GATE_HEIGHT
export const GROUND = 0.05
export const BAR_GAP = 0.068


export function archStrip(from: number, to: number, depth: number, height: number) {
  const [inner, outer] = [GATE_RADIUS - depth / 2, GATE_RADIUS + depth / 2]
  const STEPS = 28
  const angles = Array.from({ length: STEPS + 1 }, (_, i) => THREE.MathUtils.lerp(from, to, i / STEPS))
  const points = [...angles.map((a) => [a, outer] as const), ...angles.reverse().map((a) => [a, inner] as const)]
  const shape = new THREE.Shape().setFromPoints(points.map(([a, r]) => new THREE.Vector2(Math.sin(a) * r, -Math.cos(a) * r)))
  return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0, ISLAND_Z)
}

export interface DrivewayGate { moveDrivewayGate: (time: number, dt: number, needed: (gate: number) => boolean, leap?: boolean) => void; gateParts: THREE.Object3D[]; gateAt: (gate: number) => number; gatesLook: () => number; gateRiding: () => boolean }
export function createDrivewayGate(stage: Stage): DrivewayGate {
  const gates = GROUNDS.gates.map((one, i) => createGate(stage, one, !i && !one.button))
  return {
    moveDrivewayGate: (time, dt, needed, leap) => gates.forEach((one, i) => one.move(time, dt, needed(i), leap)),
    gateParts: gates.flatMap(({ parts }) => parts),
    gateAt: (gate) => gates[gate]?.at.open ?? 1,
    gatesLook: () => gates.reduce((sum, { at }, i) => sum + at.open * (1 + i * 0.37), 0),
    gateRiding: () => gates.some(({ at }) => at.riding),
  }
}
function createGate({ spread, shared, options, glowSprite }: Stage, { from: left, to: right, button }: Gate, main: boolean) {
  const [middle, half] = [(left + right) / 2, (right - left) / 2]
  const built = THREE.MathUtils.clamp(middle, half + 1 - ISLAND_RADIUS, ISLAND_RADIUS - 1 - half)
  const posts = [built - half, built + half]
  const world = spread.frontGroup(middle, built)
  const [from, to] = posts.map((x) => Math.asin(x / GATE_RADIUS)) as [number, number]
  const strip = (depth: number, height: number) => archStrip(from, to, depth, height)
  const black = mat(0x0b0c0e, { metalness: 0.45, roughness: 0.45 })
  const still = new THREE.Group()
  world.add(still)
  mesh(strip(0.15, 0.03), mat(0x3a3f46, { metalness: 0.5, roughness: 0.5 }), still, 0, GROUND - 0.015, 0)
  mesh(strip(0.07, 0.03), black, still, 0, GROUND - 0.011, 0)
  const lamp = mat(0x4a3a20, { emissive: 0xffa22e, emissiveIntensity: 0, roughness: 0.4 })
  const glows = posts.map((x, i) => {
    const post = (w: number, h: number, y: number, material: THREE.Material) => {
      const one = mesh(box(w, h, w), material, still, x, y, gateZ(x))
      one.rotation.y = i ? to : from
      return one
    }
    post(0.1, HEIGHT + 0.12, (HEIGHT + 0.12) / 2, black)
    post(0.075, 0.05, HEIGHT + 0.145, lamp).castShadow = false
    post(0.1, 0.02, HEIGHT + 0.18, black)
    return glowSprite(0xffa22e, 0.5, world, x, HEIGHT + 0.145, gateZ(x)).material
  })
  fuse(still)

  const bars = new THREE.Group()
  const rail = mesh(strip(0.05, 0.045), black, world, 0, 0, 0)
  world.add(bars)
  const count = Math.floor((to - from) * GATE_RADIUS / BAR_GAP)
  for (let i = 0; i < count; i++) {
    const angle = THREE.MathUtils.lerp(from, to, (i + 0.5) / count)
    const bar = mesh(new THREE.BoxGeometry(0.034, 1, 0.026).translate(0, 0.5, 0), black, bars, Math.sin(angle) * GATE_RADIUS, 0, ISLAND_Z + Math.cos(angle) * GATE_RADIUS)
    bar.rotation.y = angle
  }
  fuse(bars)
  bars.position.y = GROUND

  const at = { open: 0, fresh: true, riding: false }
  function move(time: number, dt: number, needed: boolean, leap = false) {
    const gate = main ? shared.state.drivewayGate : button ? shared.state.gates?.[button] : undefined
    let goal = at.open
    if (!gate) goal = 0
    else if (gate.available) goal = gate.moving ? Number(gate.moving === "opening") : gate.level ?? Number(gate.on)
    if (needed) goal = 1
    const step = leap || options.reducedMotion || (at.fresh && !needed) ? 1 : dt / SECONDS
    const riding = at.riding = Math.abs(goal - at.open) > 1e-3
    at.open += THREE.MathUtils.clamp(goal - at.open, -step, step)
    if (!gate || gate.available) at.fresh = false
    const up = (HEIGHT - 0.02) * (1 - THREE.MathUtils.smoothstep(at.open, 0, 1))
    bars.scale.y = Math.max(up, 0.001)
    bars.visible = up > 0.005
    rail.position.y = GROUND + up - 0.034
    const light = at.open < 0.01 && !riding ? 0 : riding && !options.reducedMotion ? 0.55 + 0.45 * Math.sin(time * 9) : 1
    lamp.emissiveIntensity = light * 2.6
    for (const glow of glows) glow.opacity = light * 0.75
  }
  return { move, parts: [bars, rail] as THREE.Object3D[], at }
}

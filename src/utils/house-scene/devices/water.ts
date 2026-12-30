import * as THREE from "three"
import { PATIO_TOP, wy } from "../building/plan"
import { MOUNTS } from "../constants"
import { fuse } from "../fuse"
import { mat, mesh, type Stage } from "../stage"

const [X, Z] = MOUNTS.water.put(0, 0.07)
const TOP = wy(PATIO_TOP)
const METER = TOP + 0.46
export const WATER = { x: X, y: METER, z: Z } as const
export const WATER_PATH = [[X, TOP - 0.02, Z], [X, TOP + 0.4, Z]] as const

export type Water = ReturnType<typeof createWater>
export function createWater({ world, shared, options }: Stage) {
  const water = new THREE.Group()
  water.position.set(X, METER, Z)
  water.rotation.y = MOUNTS.water.turn
  world.add(water)
  const brass = mat(0xb08d4a, { roughness: 0.4, metalness: 0.5 })
  const [y, z] = [METER, Z]
  mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 32).rotateX(Math.PI / 2), brass, water)
  mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 32).rotateX(Math.PI / 2), mat(0xf1f5f9, { roughness: 0.3, clearcoat: 0.8 }), water, 0, 0, 0.038)
  mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 32), mat(0x0284c7, { roughness: 0.4 }), water, 0, 0, 0.038)
  mesh(new THREE.BoxGeometry(0.075, 0.018, 0.006), mat(0x111827), water, 0, 0.015, 0.046)
  fuse(water)

  const glow = new THREE.MeshBasicMaterial({ color: 0xff1a12, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
  const aura = [0.05, 0.09, 0.14].flatMap((spread) => {
    const pipe = new THREE.Mesh(new THREE.CapsuleGeometry(0.02 + spread, 0.4, 6, 16), glow)
    pipe.position.set(X, TOP + 0.2, z)
    const meter = new THREE.Mesh(new THREE.SphereGeometry(0.08 + spread, 24, 16), glow)
    meter.position.set(X, y, z)
    for (const one of [pipe, meter]) {
      one.visible = false
      world.add(one)
    }
    return [pipe, meter]
  })
  let warned = 0
  function showWater(time: number, dt: number) {
    water.visible = !!shared.state.water
    const step = options.reducedMotion ? 1 : dt / 0.8
    warned += THREE.MathUtils.clamp(Number(water.visible && !!shared.state.alerts?.includes("water")) - warned, -step, step)
    glow.opacity = warned * (options.reducedMotion ? 0.24 : 0.18 + 0.12 * Math.sin(time * 4.2))
    for (const one of aura) one.visible = warned > 0.01
  }
  return { showWater }
}

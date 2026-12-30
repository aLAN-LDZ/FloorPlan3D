import * as THREE from "three"
import { PATIO_TOP, wy } from "../building/plan"
import { MOUNTS } from "../constants"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import type { SeasonLook } from "../world/season"

export type HeatPump = ReturnType<typeof createHeatPump>
export function createHeatPump(stage: Stage, parts: { season: SeasonLook }) {
  const { world } = stage
  const { snowCap } = parts.season

  const heatPump = new THREE.Group()
  const { put, turn } = MOUNTS.heatPump
  const [x, z] = put(0, 0.34)
  heatPump.position.set(x, wy(PATIO_TOP), z)
  heatPump.rotation.y = turn
  world.add(heatPump)
  for (const x of [-0.32, 0.32]) mesh(box(0.08, 0.08, 0.4), mat(0x1f242a), heatPump, x, 0.04, 0)
  mesh(box(0.95, 0.66, 0.4), mat(0x343a42, { roughness: 0.45, metalness: 0.3, clearcoat: 0.3 }), heatPump, 0, 0.41, 0)
  mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 40), mat(0x111820, { roughness: 0.8 }), heatPump, -0.14, 0.41, 0.2).rotation.x = Math.PI / 2
  const fan = new THREE.Group()
  fan.position.set(-0.14, 0.41, 0.216)
  heatPump.add(fan)
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Group()
    blade.rotation.z = (i / 3) * Math.PI * 2
    fan.add(blade)
    mesh(box(0.09, 0.22, 0.012), mat(0x94a3b8, { roughness: 0.5 }), blade, 0.02, 0.12, 0).rotation.y = 0.5
  }
  for (const radius of [0.1, 0.19, 0.27]) mesh(new THREE.TorusGeometry(radius, 0.006, 6, 40), mat(0x6b7280), heatPump, -0.14, 0.41, 0.235)
  for (let i = 0; i < 5; i++) mesh(box(0.2, 0.012, 0.01), mat(0x15181c), heatPump, 0.32, 0.25 + i * 0.08, 0.202)
  snowCap(heatPump, 0.92, 0.04, 0.38, 0, 0.76, 0)

  fuse(fan)
  fuse(heatPump, [fan])

  return { heatPump, fan }
}

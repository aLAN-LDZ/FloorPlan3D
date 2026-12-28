import * as THREE from "three"
import { GREEN } from "../constants"
import { box, ghostable, mat, mesh, type Stage } from "../stage"
import type { Inverter } from "./inverter"

export type Gateway = ReturnType<typeof createGateway>
export function createGateway(_stage: Stage, parts: { inverter: Inverter }) {
  const { equipment } = parts.inverter

  const gateway = new THREE.Group()
  gateway.position.set(-0.2, 1.78, 0.21)
  equipment.add(gateway)
  mesh(box(0.42, 0.16, 0.26), mat(0x1f2937, { roughness: 0.4 }), gateway)
  mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), mat(0x1f2937), gateway, 0.14, 0.27, 0)
  const led = mat(GREEN, { emissive: GREEN, emissiveIntensity: 0 })
  mesh(new THREE.SphereGeometry(0.035, 12, 12), led, gateway, -0.12, 0, 0.14)
  const fadeGateway = ghostable(gateway)
  const waves = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.04, 8, 40, Math.PI),
      new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0, depthWrite: false }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.set(0.14, 0.48, 0)
    gateway.add(ring)
    return ring
  })

  return { fadeGateway, led, waves }
}

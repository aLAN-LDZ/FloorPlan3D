import * as THREE from "three"
import { mat, mesh, type Stage } from "../stage"
import type { Person } from "./person"
import type { SnowClearing } from "./snow-clearing"

export type Umbrella = ReturnType<typeof createUmbrella>
export function createUmbrella(_stage: Stage, parts: { person: Person; snowClearing: SnowClearing }) {
  const { person, reachFor, arms } = parts.person
  const { swing } = parts.snowClearing

  const umbrella = new THREE.Group()
  umbrella.visible = false
  swing.add(umbrella)
  const canopy = new THREE.Group()
  canopy.position.y = 0.52
  umbrella.add(canopy)
  {
    const PANELS = 8
    for (let i = 0; i < PANELS; i++) {
      const panel = mesh(
        new THREE.SphereGeometry(0.42, 6, 10, (i / PANELS) * Math.PI * 2, Math.PI * 2 / PANELS, 0, Math.PI * 0.38),
        mat(i % 2 ? 0xf5efe6 : 0xdc2626, { roughness: 0.6, side: THREE.DoubleSide }), canopy, 0, -0.42, 0,
      )
      panel.castShadow = true
    }
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), mat(0x20262e), canopy, 0, 0.02, 0)
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 8), mat(0x20262e, { metalness: 0.5, roughness: 0.4 }), umbrella, 0, 0.21, 0)
    mesh(new THREE.TorusGeometry(0.028, 0.01, 8, 16, Math.PI), mat(0x7a4b2c, { roughness: 0.6 }), umbrella, 0.028, -0.1, 0).rotation.z = Math.PI
  }
  const grip = new THREE.Vector3()
  function holdUmbrella(open: number) {
    umbrella.visible = person.visible
    umbrella.position.set(0.085, 0.68, 0.13)
    umbrella.rotation.set(-0.12, 0, 0.05)
    canopy.scale.set(0.14 + 0.86 * open, 1 + 0.9 * (1 - open), 0.14 + 0.86 * open)
    reachFor(arms[1]!, grip.set(0.085, 0.67, 0.13))
  }

  return { umbrella, holdUmbrella }
}

import * as THREE from "three"
import { WALLBOX } from "../constants"
import { mat, mesh, type Stage } from "../stage"
import type { Person } from "./person"

export type CarCable = ReturnType<typeof createCarCable>
export function createCarCable(stage: Stage, parts: { person: Person }) {
  const { world } = stage
  const { person, arms } = parts.person

  const looseCable = mesh(new THREE.BufferGeometry(), mat(0x3b4452, { roughness: 0.5 }), world)
  looseCable.visible = false
  const cableEnd = new THREE.Vector3()
  function carryCable() {
    person.updateWorldMatrix(true, true)
    world.worldToLocal(arms[1]!.elbow.localToWorld(cableEnd.set(0, -0.18, 0.02)))
    const box = new THREE.Vector3(WALLBOX.x, 0.76, WALLBOX.z + 0.09)
    const sag = box.clone().lerp(cableEnd, 0.5)
    sag.y = Math.max(0.05, sag.y - 0.5)
    looseCable.geometry.dispose()
    looseCable.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(box, sag, cableEnd.clone()), 16, 0.022, 8)
    looseCable.visible = true
  }

  return { looseCable, carryCable }
}

import * as THREE from "three"
import { WALLBOX } from "../constants"
import type { Car } from "../devices/car"
import { besidePort, ROUND_ABOUT, walkTo } from "../devices/ways"
import { mat, mesh, type Stage } from "../stage"
import type { Person } from "./person"

export type CarCable = ReturnType<typeof createCarCable>
export function createCarCable(stage: Stage, parts: { person: Person; car: Car }) {
  const { world } = stage
  const { person, arms } = parts.person

  const looseCable = mesh(new THREE.BufferGeometry(), mat(0x3b4452, { roughness: 0.5 }), world)
  looseCable.visible = false
  const [boxX, boxZ] = WALLBOX.put(0, 0.09)
  const cableEnd = new THREE.Vector3()
  const { plug } = parts.car
  const track = ROUND_ABOUT ? walkTo(besidePort([plug.x, plug.z], 0.33), WALLBOX.put(0, 0.45)) : []
  function walked() {
    let [last, least] = [0, Infinity]
    for (let i = 1; i < track.length; i++) {
      const [[ax, az], [bx, bz]] = [track[i - 1]!, track[i]!]
      const [dx, dz] = [bx - ax, bz - az]
      const t = THREE.MathUtils.clamp(((person.position.x - ax) * dx + (person.position.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const away = Math.hypot(ax + dx * t - person.position.x, az + dz * t - person.position.z)
      if (away < least) [last, least] = [i, away]
    }
    return track.slice(0, last).map(([x, z]) => new THREE.Vector3(x, 0.05, z)).filter((one) => Math.hypot(one.x - cableEnd.x, one.z - cableEnd.z) > 0.25)
  }
  function carryCable() {
    person.updateWorldMatrix(true, true)
    world.worldToLocal(arms[1]!.elbow.localToWorld(cableEnd.set(0, -0.18, 0.02)))
    const box = new THREE.Vector3(boxX, 0.76, boxZ)
    const sag = box.clone().lerp(cableEnd, 0.5)
    sag.y = Math.max(0.05, sag.y - 0.5)
    looseCable.geometry.dispose()
    const lying = walked()
    looseCable.geometry = lying.length > 1
      ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3([box, ...lying, cableEnd.clone()], false, "centripetal"), 16 + lying.length * 8, 0.022, 8)
      : new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(box, sag, cableEnd.clone()), 16, 0.022, 8)
    looseCable.visible = true
  }

  return { looseCable, carryCable }
}

import * as THREE from "three"
import { box, mat, mesh, type Stage } from "../stage"
import type { Lawn } from "../world/lawn"
import { MOWER_REACH } from "../world/lawn-mowing"
import { shaftPoint, type Outing } from "./moves"
import type { Person } from "./person"

const BEFORE_MOWING = 8

export type Mowing = ReturnType<typeof createMowing>
export function createMowing(stage: Stage, parts: { lawn: Lawn; person: Person }) {
  const { world } = stage
  const { mowMap, mown } = parts.lawn
  const { person, torso, arms, reachFor } = parts.person

  const mower = new THREE.Group()
  mower.visible = false
  world.add(mower)
  {
    const body = mat(0x2f9e62, { roughness: 0.3, clearcoat: 0.7 })
    const dark = mat(0x20262e, { roughness: 0.6 })
    mesh(box(0.34, 0.08, 0.36), body, mower, 0, 0.13, 0.44)
    mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.05, 32), body, mower, 0, 0.18, 0.46)
    mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.1, 24), dark, mower, 0, 0.25, 0.46)
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20), mat(0xf59e0b, { roughness: 0.5 }), mower, 0, 0.31, 0.46)
    const bag = mesh(box(0.27, 0.17, 0.2), mat(0x39424e, { roughness: 0.95 }), mower, 0, 0.24, 0.2)
    bag.rotation.x = -0.15
    for (const side of [-1, 1]) {
      for (const [z, radius] of [[0.3, 0.075], [0.59, 0.06]] as const) {
        mesh(new THREE.CylinderGeometry(radius, radius, 0.045, 22), mat(0x15181c, { roughness: 0.9 }), mower, side * 0.19, radius, z).rotation.z = Math.PI / 2
        mesh(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, 0.05, 16), mat(0xe5e7eb), mower, side * 0.19, radius, z).rotation.z = Math.PI / 2
      }
      const bar = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.46, 8), dark, mower, side * 0.13, 0.36, 0.22)
      bar.rotation.x = -0.53
    }
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), dark, mower, 0, 0.555, 0.11).rotation.z = Math.PI / 2
  }
  const clippingMaterial = mat(0x6fae3a, { roughness: 1 })
  const clippings = Array.from({ length: 14 }, () => {
    const one = mesh(box(0.012, 0.004, 0.05), clippingMaterial, world)
    one.visible = false
    return one
  })

  function mowLawn({ lengths, pauses }: Outing, distance: number) {
    if (!mowMap || distance < pauses[0]!.at || distance > pauses[1]!.at) return
    mower.position.set(person.position.x, 0.05, person.position.z)
    mower.rotation.y = person.rotation.y
    torso.rotation.x = 0.14
    person.updateWorldMatrix(true, true)
    arms.forEach((arm, i) => reachFor(arm, shaftPoint.set(i ? 0.1 : -0.1, 0.545, 0.11)))
    const since = distance - lengths[BEFORE_MOWING]!
    if (since <= 0 || since > mowMap.length) return
    mown.value = Math.max(mown.value, since)
    const [deckX, deckZ] = [mower.position.x + Math.sin(mower.rotation.y) * MOWER_REACH, mower.position.z + Math.cos(mower.rotation.y) * MOWER_REACH]
    if (Math.abs(mowMap.whenAt(deckX, deckZ) - since) > 0.4) return
    const facing = mower.rotation.y
    clippings.forEach((one, i) => {
      const t = (distance * 2.4 + i / clippings.length) % 1
      const side = i % 2 ? 1 : -1
      const [forward, aside] = [0.44 - t * 0.12, side * (0.17 + t * 0.2)]
      one.visible = true
      one.position.set(
        mower.position.x + Math.sin(facing) * forward + Math.cos(facing) * aside,
        0.13 + Math.sin(t * Math.PI) * (0.07 + (i % 4) * 0.025),
        mower.position.z + Math.cos(facing) * forward - Math.sin(facing) * aside,
      )
      one.rotation.set(t * 9, i, t * 6)
    })
  }

  return { clippings, mower, mowLawn }
}

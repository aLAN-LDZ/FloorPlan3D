import * as THREE from "three"
import { TREES } from "../constants"
import type { Stage } from "../stage"
import type { Plants } from "./plants"
import { autumnTone, type SeasonLook } from "./season"

const FALLING = 26

export type Leaves = ReturnType<typeof createLeaves>
export function createLeaves(stage: Stage, parts: { season: SeasonLook; plants: Plants }) {
  const { world } = stage
  const { season } = parts.season
  const { leafGeometry, leafMaterial, trees } = parts.plants

  const scatterLeaves = (count: number) => {
    const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, count)
    const tone = new THREE.Color()
    for (let i = 0; i < count; i++) leaves.setColorAt(i, autumnTone(tone))
    leaves.frustumCulled = false
    world.add(leaves)
    return leaves
  }
  const leafDummy = new THREE.Object3D()

  const fallingLeaves = season === "autumn" ? scatterLeaves(FALLING) : null
  function dropLeaves({ clock: time, x, z, breeze }: { clock: number; x: number; z: number; breeze: number }) {
    if (!fallingLeaves) return
    for (let i = 0; i < FALLING; i++) {
      const t = (time * (0.09 + (i % 5) * 0.012) + i * 0.377) % 1
      const from = trees[i % (TREES.length || 1)]?.position ?? new THREE.Vector3(0, 0, -9)
      leafDummy.position.set(
        from.x + Math.sin(i * 2.4) * 0.7 + Math.sin(t * 9 + i) * 0.22 + x * t * breeze * 0.17,
        2 * (1 - t) + 0.12,
        from.z + Math.cos(i * 1.7) * 0.7 + Math.cos(t * 7 + i) * 0.2 + z * t * breeze * 0.17,
      )
      leafDummy.rotation.set(t * 11 + i, t * 7, t * 9)
      leafDummy.scale.setScalar(0.06 * stage.spread.shown(from.x, from.z))
      leafDummy.updateMatrix()
      fallingLeaves.setMatrixAt(i, leafDummy.matrix)
    }
    fallingLeaves.instanceMatrix.needsUpdate = true
  }

  return { scatterLeaves, fallingLeaves, leafDummy, dropLeaves }
}

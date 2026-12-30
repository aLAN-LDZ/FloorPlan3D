import * as THREE from "three"
import { LAND } from "../building/plan"
import { ISLAND_RADIUS, ISLAND_Z } from "../constants"
import { box, mat, mesh, type Stage } from "../stage"
import type { Leaves } from "../world/leaves"
import type { SeasonLook } from "../world/season"
import { shaftPoint, type Outing, type Spot } from "./moves"
import type { Person } from "./person"
import type { SnowClearing } from "./snow-clearing"
import { lumpyGeometry } from "./snowman"
import type { YardMemory } from "./yard"

export const LEAF_PILE: Spot = [1.15, 3.9]
const RAKE_REACH = 0.56
const PILE_EDGE = 0.44

export const SWEEPS: [Spot, Spot][] = [
  [[-0.05, 3.95], [0.3, 3.92]], [[1.2, 5.45], [1.18, 4.9]], [[3, 3.75], [2.15, 3.86]], [[1.3, 2.72], [1.23, 3]],
]
const awayFromPile = (x: number, z: number) => Math.hypot(x - LEAF_PILE[0], z - LEAF_PILE[1])

const LANE_LEAVES = 65
const FAR_LEAVES = LAND ? Math.min(Math.round(LAND.area * 2.5), 1600) : 0

const SWEEP_STARTS = [3, 6, 9, 12]

export type Raking = ReturnType<typeof createRaking>
export function createRaking(
  stage: Stage,
  parts: {
    yard: YardMemory; season: SeasonLook; leaves: Leaves; person: Person; snowClearing: SnowClearing
  },
) {
  const { world, spread } = stage
  const { lasts } = parts.yard
  const { season } = parts.season
  const { scatterLeaves, leafDummy } = parts.leaves
  const { torso, person, arms, reachFor } = parts.person
  const { swing } = parts.snowClearing

  const alreadyRaked = season === "autumn" && lasts("rake")
  const heap = { raked: alreadyRaked, burst: Number(alreadyRaked), moved: true }
  const lanes = SWEEPS.map(([[x, z]]) => {
    const length = awayFromPile(x, z)
    return { x: (x - LEAF_PILE[0]) / length, z: (z - LEAF_PILE[1]) / length, far: length - 0.3 }
  })

  const rakeAt = lanes.map((): number => (heap.raked ? PILE_EDGE : 9))

  const lyingLeaves = season === "autumn" ? scatterLeaves(700 + LANE_LEAVES * lanes.length + FAR_LEAVES) : null
  const leafSpots = Array.from({ length: lyingLeaves?.count ?? 0 }, (_, i) => {
    let x: number
    let z: number
    if (i < 700) {
      const angle = Math.random() * Math.PI * 2
      const radius = Math.sqrt(Math.random()) * (ISLAND_RADIUS - 0.2)
      ;[x, z] = [Math.cos(angle) * radius, ISLAND_Z + Math.sin(angle) * radius]
    } else if (LAND && i >= 700 + LANE_LEAVES * lanes.length) {
      const { centre: [cx, cz], radius: far } = LAND
      const [angle, away] = [Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * far]
      ;[x, z] = [cx + Math.cos(angle) * away, cz + Math.sin(angle) * away]
    } else {
      const one = lanes[i % lanes.length]!
      const [along, across] = [0.1 + Math.random() * (one.far - 0.1), (Math.random() - 0.5) * 0.8]
      ;[x, z] = [LEAF_PILE[0] + one.x * along - one.z * across, LEAF_PILE[1] + one.z * along + one.x * across]
    }
    const [dx, dz] = [x - LEAF_PILE[0], z - LEAF_PILE[1]]
    const lane = lanes.findIndex((one) => {
      const along = dx * one.x + dz * one.z
      return Math.abs(dz * one.x - dx * one.z) < 0.42 && along > 0 && along < one.far
    })
    const one = lanes[lane]
    const [turn, climb] = [Math.random() * Math.PI * 2, Math.random()]
    return {
      span: LAND && i >= 700 + LANE_LEAVES * lanes.length && LAND.inDisc(x, z) ? [2, -1] as const : spread.spanOf(x, z),
      x, z, y: 0.13 + Math.random() * 0.04, lane,
      along: one ? dx * one.x + dz * one.z : 0, across: one ? dz * one.x - dx * one.z : 0,
      tilt: [(Math.random() - 0.5) * 0.7, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.7] as const,
      size: 0.05 + Math.random() * 0.03,
      pile: [Math.cos(turn) * Math.cos(climb * 1.5) * 0.43, 0.05 + Math.sin(climb * 1.5) * 0.28, Math.sin(turn) * Math.cos(climb * 1.5) * 0.43] as const,
      thrown: Math.random() < 0.7 ? 0.35 + Math.random() * 0.75 : 0,
    }
  })
  const leafMound = mesh(lumpyGeometry(4), mat(0x8a5a22, { roughness: 1 }), world, LEAF_PILE[0], 0.07, LEAF_PILE[1])
  leafMound.visible = false
  function layLeaves() {
    if (!lyingLeaves || !heap.moved) return
    heap.moved = false
    const { clamp, lerp } = THREE.MathUtils
    const gathered = lanes.reduce((sum, { far }, i) => sum + clamp((far - rakeAt[i]!) / (far - PILE_EDGE), 0, 1), 0) / lanes.length
    const size = Math.cbrt(gathered)
    leafSpots.forEach((leaf, i) => {
      const lane = lanes[leaf.lane]
      let [x, y, z] = [leaf.x, leaf.y, leaf.z]
      let spin = 0
      if (lane) {
        const head = rakeAt[leaf.lane]!
        const swept = Math.min(leaf.along, head)
        const squeeze = 1 - 0.35 * (1 - swept / Math.max(leaf.along, 0.01))
        x = LEAF_PILE[0] + lane.x * swept - lane.z * leaf.across * squeeze
        z = LEAF_PILE[1] + lane.z * swept + lane.x * leaf.across * squeeze
        if (swept < leaf.along) {
          y += (i % 5) * 0.018
          spin = (leaf.along - swept) * 6
        }
        const inPile = leaf.along > PILE_EDGE ? clamp((0.68 - head) / 0.2 - (i % 4) * 0.05, 0, 1) : clamp(gathered * 5, 0, 1)
        const fly = clamp(heap.burst * 1.25 - (i % 6) * 0.04, 0, 1)
        const away = lerp(1, leaf.thrown ? leaf.thrown / 0.3 : 0.9, fly)
        x = lerp(x, LEAF_PILE[0] + leaf.pile[0] * size * away, inPile)
        z = lerp(z, LEAF_PILE[1] + leaf.pile[2] * size * away, inPile)
        y = lerp(y, lerp(leaf.pile[1] * size, leaf.thrown ? leaf.y : leaf.pile[1] * 0.55, fly), inPile)
        if (leaf.thrown) {
          y += Math.sin(fly * Math.PI) * (0.35 + leaf.thrown * 0.5) * inPile
          spin += fly * 9
        }
      }
      leafDummy.position.set(x, y, z)
      leafDummy.rotation.set(leaf.tilt[0] + spin, leaf.tilt[1] + spin * 0.6, leaf.tilt[2])
      leafDummy.scale.setScalar(leaf.size * spread.share(leaf.span))
      leafDummy.updateMatrix()
      lyingLeaves.setMatrixAt(i, leafDummy.matrix)
    })
    lyingLeaves.instanceMatrix.needsUpdate = true
    leafMound.visible = size > 0.05
    if (leafMound.visible) leafMound.scale.set(0.27 * size, 0.2 * size * (1 - 0.8 * heap.burst), 0.27 * size)
  }
  if (lyingLeaves) lyingLeaves.receiveShadow = true
  layLeaves()
  spread.onMove(() => { heap.moved = true })

  const rake = new THREE.Group()
  rake.visible = false
  swing.add(rake)
  mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.76, 8), mat(0xc49a5c, { roughness: 0.7 }), rake, 0, -0.21, 0)
  const rakeHead = new THREE.Group()
  rakeHead.position.y = -0.56
  rake.add(rakeHead)
  {
    const green = mat(0x2f9e62, { roughness: 0.5 })
    mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.07, 10), green, rakeHead, 0, -0.01, 0)
    for (let i = 0; i < 9; i++) {
      const angle = (i / 4 - 1) * 0.72
      const tip = new THREE.Vector3(Math.sin(angle) * 0.2, -0.13 - Math.cos(angle) * 0.03, 0.012)
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.02, 0), tip.clone().multiplyScalar(0.6), tip, tip.clone().add(new THREE.Vector3(0, -0.012, -0.03)),
      ]), 10, 0.0045, 5), green, rakeHead)
    }
    mesh(box(0.23, 0.01, 0.008), green, rakeHead, 0, -0.095, 0.008)
  }

  function rakeLeaves({ lengths }: Outing, distance: number, x: number, z: number) {
    const { smoothstep, lerp } = THREE.MathUtils
    let down = 0
    SWEEP_STARTS.forEach((first, i) => {
      const [start, end] = [lengths[first]!, lengths[first + 1]!]
      down = Math.max(down, smoothstep(distance, start - 0.25, start) * (1 - smoothstep(distance, end, end + 0.25)))
      if (distance >= start && distance <= end) rakeAt[i] = Math.min(rakeAt[i]!, awayFromPile(x, z) - RAKE_REACH)
      else if (distance > end) rakeAt[i] = Math.min(rakeAt[i]!, PILE_EDGE)
    })
    const stroke = Math.sin(distance * 17) * down
    torso.rotation.set(lerp(0.06, 0.34 + stroke * 0.07, down), 0, 0)
    rake.visible = person.visible
    rake.position.set(0, lerp(0.58, 0.55, down) + Math.max(0, stroke) * 0.02, lerp(0.17, 0.17 + stroke * 0.05, down))
    rake.rotation.x = lerp(-1.15, -0.74 - stroke * 0.05, down)
    person.updateWorldMatrix(true, true)
    arms.forEach((arm, i) => {
      reachFor(arm, person.worldToLocal(rake.localToWorld(shaftPoint.set(0, i ? 0.1 : -0.1, 0))))
    })
    heap.moved = true
  }

  return { rake, layLeaves, lyingLeaves, leafSpots, leafMound, heap, rakeAt, rakeLeaves }
}

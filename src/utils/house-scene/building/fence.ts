import * as THREE from "three"
import { WICKET } from "../constants"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import type { SeasonLook } from "../world/season"
import { BAR_GAP, GATE_HEIGHT as HEIGHT, GROUND } from "./driveway-gate"
import { FENCE_IN } from "../house/land"
import { GROUNDS, HOUSE, LAND } from "./plan"

const POST_EVERY = 1.45
const RISES = 0.55

type Run = readonly [from: THREE.Vector2, to: THREE.Vector2]

function runsOf(): Run[] {
  if (!LAND) return []
  const { ring, frontAt } = LAND
  const holes = [...GROUNDS.exits.map(({ from, to }) => [from, to]), [Math.min(WICKET[0], GROUNDS.panel[0] - 0.05), Math.max(WICKET[1], GROUNDS.panel[1] + 0.05)]]
  const lines = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    return { a, b, out: [(b[1] - a[1]) / long, (a[0] - b[0]) / long] as const }
  })
  const corners = lines.map(({ a, out }, i) => {
    const before = lines[(i + lines.length - 1) % lines.length]!.out
    const share = FENCE_IN / Math.max(1 + out[0] * before[0] + out[1] * before[1], 0.5)
    return new THREE.Vector2(a[0] - (out[0] + before[0]) * share, a[1] - (out[1] + before[1]) * share)
  })
  return lines.flatMap(({ a, b }, i): Run[] => {
    const [from, to] = [corners[i]!, corners[(i + 1) % corners.length]!]
    const at = (x: number) => (x - from.x) / (to.x - from.x)
    const cuts = Math.abs(b[0] - a[0]) < 1e-6 ? [] : holes.filter(([x0, x1]) => {
      const x = (x0! + x1!) / 2
      const front = frontAt(x)
      return (x - a[0]) * (x - b[0]) <= 0 && !!front && Math.abs(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) - front.z) < 1e-6
    }).map(([x0, x1]) => [at(x0!), at(x1!)].sort((one, two) => one - two) as [number, number]).sort((one, two) => one[0] - two[0])
    const free: [number, number][] = []
    let start = 0
    for (const [low, high] of cuts) {
      if (low > start) free.push([start, Math.min(low, 1)])
      start = Math.max(start, high)
    }
    if (start < 1) free.push([start, 1])
    return free.map(([low, high]) => [from.clone().lerp(to, low), from.clone().lerp(to, high)] as const)
  }).filter(([from, to]) => from.distanceTo(to) > 0.12)
}

export function createFence(stage: Stage, { season }: { season: SeasonLook }) {
  const kind = HOUSE.outside.plot?.fence
  if (!LAND || !kind) return
  const { world, spread, woodMap } = stage
  const fence = new THREE.Group()
  fence.visible = false
  world.add(fence)
  const dark = mat(0x4b525b, { metalness: 0.2, roughness: 0.6 })
  const wood = mat(0xf0dcc0, { map: woodMap, roughness: 0.85 })
  const hedgeTone = { spring: 0x5c8a3a, summer: 0x3f6a2c, autumn: 0x7d6a2c, winter: season.snowy ? 0xdfe8ee : 0x6a5a45 }[season.season]
  const spots: { x: number; z: number; angle: number }[] = []
  const thick = { panels: BAR_GAP * 1.7, wood: 0.105, hedge: 0.075 }[kind]
  for (const [from, to] of runsOf()) {
    const long = from.distanceTo(to)
    const angle = -Math.atan2(to.y - from.y, to.x - from.x)
    const put = (geometry: THREE.BufferGeometry, material: THREE.Material, along: number, y: number) => {
      const one = mesh(geometry, material, fence, from.x + ((to.x - from.x) * along) / long, y, from.y + ((to.y - from.y) * along) / long)
      one.rotation.y = angle
      return one
    }
    if (kind !== "hedge") {
      const posts = Math.max(1, Math.round(long / POST_EVERY))
      for (let i = 0; i <= posts; i++) put(box(0.07, HEIGHT + 0.03, 0.07), dark, (long * i) / posts, (HEIGHT + 0.03) / 2)
      const material = kind === "wood" ? wood : dark
      for (const y of kind === "wood" ? [0.16, HEIGHT - 0.14] : [GROUND + 0.07, HEIGHT - 0.024]) put(new THREE.BoxGeometry(long, 0.045, 0.04), material, long / 2, y)
    }
    const count = Math.max(1, Math.floor(long / thick))
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) / count
      spots.push({ x: from.x + (to.x - from.x) * along, z: from.y + (to.y - from.y) * along, angle })
    }
  }
  fuse(fence)
  const dummy = new THREE.Object3D()
  const tone = new THREE.Color()
  const [geometry, material] = kind === "hedge" ? [new THREE.IcosahedronGeometry(0.105, 1), new THREE.MeshLambertMaterial()]
    : kind === "wood" ? [new THREE.BoxGeometry(0.088, HEIGHT - 0.05, 0.024), wood] : [new THREE.BoxGeometry(0.034, HEIGHT - 0.1, 0.026), dark]
  const rows = kind === "hedge" ? 5 : 1
  const bars = new THREE.InstancedMesh(geometry, material, spots.length * rows)
  spots.forEach(({ x, z, angle }, i) => {
    for (let row = 0; row < rows; row++) {
      const shake = kind === "hedge" ? () => (Math.random() - 0.5) * 0.07 : () => 0
      dummy.position.set(x + shake(), kind === "hedge" ? 0.08 + row * 0.115 : HEIGHT / 2 + 0.02, z + shake())
      dummy.rotation.set(shake() * 20, angle + shake() * 40, 0)
      dummy.scale.setScalar(1 + shake() * 4)
      dummy.updateMatrix()
      bars.setMatrixAt(i * rows + row, dummy.matrix)
      if (kind === "hedge") bars.setColorAt(i * rows + row, tone.setHex(hedgeTone).offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.09 + row * 0.012))
    }
  })
  bars.castShadow = bars.receiveShadow = true
  bars.frustumCulled = false
  fence.add(bars)
  spread.onMove((value) => {
    const up = THREE.MathUtils.smoothstep(value, RISES, 1)
    fence.visible = up > 0.001
    fence.scale.y = Math.max(up, 0.001)
  })
}

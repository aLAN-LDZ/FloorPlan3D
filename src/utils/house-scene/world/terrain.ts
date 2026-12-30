import * as THREE from "three"
import { LAND } from "../building/plan"
import { ISLAND_RADIUS } from "../constants"
import type { Stage } from "../stage"
import { LARGEST } from "./spread"

const LAYERS = [[0, 0.28, 0, 0.05], [-0.27, 0.5, 0.05, 0.25], [-0.77, 0.1, 0.25, 0.4]] as const

export function createTerrain(stage: Stage, discs: readonly THREE.Mesh[], land: THREE.Texture) {
  if (!LAND) return
  const { world, spread } = stage
  const { rim } = LAND
  const ground = land.clone()
  ground.wrapS = ground.wrapT = THREE.MirroredRepeatWrapping
  stage.textures.push(ground)
  const top = new THREE.MeshLambertMaterial({ map: ground })
  const layers = LAYERS.map((layer, i) => {
    const geometry = new THREE.BufferGeometry()
    const count = rim.length
    const [caps, sides] = [i ? 0 : count, count * 4]
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]] as const) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array((caps + sides) * size), size))
    const walls = rim.flatMap((_, k) => { const at = caps + k * 4; return [at, at + 2, at + 1, at + 2, at + 3, at + 1] })
    const one = new THREE.Mesh(geometry, i ? discs[i]!.material : top)
    one.receiveShadow = true
    one.castShadow = i > 0
    one.frustumCulled = false
    one.visible = false
    world.add(one)
    return { one, geometry, caps, walls, layer }
  })
  spread.onMove((value) => {
    discs.forEach((one) => { one.visible = !value })
    for (const { one } of layers) one.visible = value > 0
    if (!value) return
    const outline = spread.outline()
    const outs = outline.map(([x, z], i) => {
      const [bx, bz] = outline[(i + 1) % outline.length]!
      const long = Math.hypot(bx - x, bz - z) || 1
      return [(bz - z) / long, (x - bx) / long] as const
    })
    const inner = outs.map(([x, z], i) => {
      const [bx, bz] = outs[(i + outs.length - 1) % outs.length]!
      const share = 1 / Math.max(1 + x * bx + z * bz, 0.5)
      return [(x + bx) * share, (z + bz) * share] as const
    })
    const thick = Math.max(LARGEST ** -value, 1)
    for (const { geometry, caps, walls, layer } of layers) {
      const [y, high, upper, lower] = layer.map((one) => one * thick) as [number, number, number, number]
      const [at, normal, uv] = ["position", "normal", "uv"].map((name) => geometry.getAttribute(name) as THREE.BufferAttribute) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute]
      const put = (index: number, x: number, h: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) => {
        at.setXYZ(index, x, h, z)
        normal.setXYZ(index, nx, ny, nz)
        uv.setXY(index, u, v)
      }
      let along = 0
      outline.forEach(([x, z], i) => {
        if (caps) put(i, x, y, z, 0, 1, 0, z / (2 * ISLAND_RADIUS) + 0.5, x / (2 * ISLAND_RADIUS) + 0.5)
        const next = (i + 1) % outline.length
        const [bx, bz] = outline[next]!
        const [ox, oz] = outs[i]!
        const [[ax, az], [cx, cz]] = [inner[i]!, inner[next]!]
        const long = Math.hypot(bx - x, bz - z)
        const k = caps + i * 4
        const [from, to] = [along / 6, (along + long) / 6].map((one) => one / thick) as [number, number]
        put(k, x - ax * upper, y, z - az * upper, ox, 0, oz, from, 1)
        put(k + 1, x - ax * lower, y - high, z - az * lower, ox, 0, oz, from, 0)
        put(k + 2, bx - cx * upper, y, bz - cz * upper, ox, 0, oz, to, 1)
        put(k + 3, bx - cx * lower, y - high, bz - cz * lower, ox, 0, oz, to, 0)
        along += long
      })
      const faces = caps ? THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), []).flatMap(([a, b, c]) => [a!, c!, b!]) : []
      geometry.setIndex([...faces, ...walls])
      for (const one of [at, normal, uv]) one.needsUpdate = true
    }
  })
}

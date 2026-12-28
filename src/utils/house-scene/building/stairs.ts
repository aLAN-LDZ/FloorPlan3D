import * as THREE from "three"
import { mesh } from "../stage"
import { CM, STAIRS, H, wx, wy, wz, type Rect } from "./plan"
import { worldUV, type Solids } from "./solids"

type Look = { material: THREE.Material; tile?: number }

export function buildStairs({ block }: Solids, parent: THREE.Object3D, { white, oak, rail, glass, skirting: trim }: Record<"white" | "oak" | "rail" | "glass" | "skirting", Look>) {
  if (!STAIRS) return
  const total = STAIRS.flights.reduce((sum, one) => sum + one.steps, 0)
  const rise = H.upper / (total + 1)
  const slab = (outline: readonly (readonly [number, number])[], low: number, high: number, { material, tile = 100 }: Look) => {
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(wx(x), -wz(z))))
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: (high - low) * CM, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, wy(low), 0)
    mesh(worldUV(geometry, tile), material, parent)
  }
  let number = 0
  for (const { over: [x0, x1, z0, z1], up, steps, outline, lip } of STAIRS.flights) {
    const [from, to] = up === "x+" ? [x0, x1] : up === "x-" ? [x1, x0] : up === "z+" ? [z0, z1] : [z1, z0]
    const tread = (to - from) / steps
    const [left, right, back, front] = lip ?? [up === "x+" ? 3 : 0, up === "x-" ? 3 : 0, up === "z+" ? 3 : 0, up === "z-" ? 3 : 0]
    for (let i = 0; i < steps; i++) {
      const at = ++number * rise
      const low = Math.max(0, at - 6 - rise)
      if (outline) {
        slab(outline, low, at - 4, white)
        slab(outline, at - 4, at, oak)
        continue
      }
      const [near, far] = [from + i * tread, from + (i + 1) * tread]
      const [a, b] = [Math.min(near, far), Math.max(near, far)]
      const [s0, s1, s2, s3]: Rect = up.startsWith("x") ? [a, b, z0, z1] : [x0, x1, a, b]
      block([s0, s1, s2, s3], low, at - 4, white)
      block([s0 - left, s1 + right, s2 - back, s3 + front], at - 4, at, oak)
    }
  }
  if (STAIRS.skirting) {
    const { x, outline } = STAIRS.skirting
    const shape = new THREE.Shape(outline.map(([z, h]) => new THREE.Vector2(-wz(z), wy(h))))
    const strip = new THREE.ExtrudeGeometry(shape, { depth: 1.2 * CM, bevelEnabled: false }).rotateY(Math.PI / 2).translate(wx(x), 0, 0)
    mesh(worldUV(strip, 100), trim.material, parent)
  }
  for (const rect of STAIRS.railings ?? []) {
    block(rect, H.upper, H.upper + 100, glass)
    block([rect[0] - 2, rect[1] + 2, rect[2] - 2, rect[3] + 2], H.upper + 100, H.upper + 103, rail)
  }
}

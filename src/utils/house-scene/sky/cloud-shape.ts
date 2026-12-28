import * as THREE from "three"
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"

type Puff = readonly [x: number, y: number, z: number, radius: number]
const SHAPES: readonly (readonly Puff[])[] = [
  [[-0.98, -0.08, 0, 0.24], [-0.62, 0.04, 0.06, 0.36], [-0.2, 0.24, -0.06, 0.44], [0.2, 0.36, 0, 0.46], [0.12, 0.02, 0.24, 0.36], [0.6, 0.12, -0.02, 0.38], [0.98, -0.06, 0.02, 0.25]],
  [[-0.95, -0.06, 0, 0.27], [-0.55, 0.2, -0.04, 0.42], [-0.1, 0.1, 0.18, 0.4], [0.28, 0.26, -0.06, 0.42], [0.66, 0.04, 0.06, 0.34], [1, -0.1, 0, 0.21]],
  [[-0.76, -0.02, 0.02, 0.31], [-0.34, 0.24, -0.04, 0.42], [0.06, 0.1, 0.16, 0.4], [0.46, 0.1, -0.04, 0.36], [0.82, -0.07, 0, 0.25]],
]
const FLOOR = -0.26
const DETAIL = 20

function random(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}
function withCurls(big: readonly Puff[], next: () => number): Puff[] {
  return [...big, ...big.flatMap(([x, y, z, r]) => Array.from({ length: 3 }, (_, i): Puff => {
    const around = (i / 3) * Math.PI * 2 + next() * 0.9
    const up = 0.15 + next() * 0.75
    const side = Math.sqrt(1 - up * up)
    return [x + Math.cos(around) * side * r * 0.82, y + up * r * 0.82, z + Math.sin(around) * side * r * 0.82, r * (0.42 + next() * 0.16)]
  }))]
}

const softMin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

const SHADE = new THREE.Color(0xb4c0d4)
const LIGHT = new THREE.Color(0xffffff)

export function cloudShapes() {
  return SHAPES.map((big, index) => {
    const puffs = withCurls(big, random(index * 97 + 11))
    const distance = (x: number, y: number, z: number) => {
      let d = Infinity
      for (const [px, py, pz, r] of puffs) {
        const dx = x - px, dy = y - py, dz = z - pz
        d = softMin(d, Math.sqrt(dx * dx + dy * dy + dz * dz) - r, 0.13)
      }
      return -softMin(-d, -(FLOOR - y), 0.16)
    }
    const ball = new THREE.IcosahedronGeometry(1, DETAIL)
    ball.deleteAttribute("uv")
    ball.deleteAttribute("normal")
    const geometry = mergeVertices(ball)
    const at = geometry.getAttribute("position") as THREE.BufferAttribute
    const normals = new Float32Array(at.count * 3)
    const colors = new Float32Array(at.count * 3)
    const ray = new THREE.Vector3()
    const point = new THREE.Vector3()
    const normal = new THREE.Vector3()
    const color = new THREE.Color()
    for (let i = 0; i < at.count; i++) {
      ray.fromBufferAttribute(at, i).multiply(point.set(1.5, 0.8, 0.8)).normalize()
      let far = 2
      for (let step = 0; step < 48; step++) {
        const d = distance(ray.x * far, ray.y * far, ray.z * far)
        if (d < 0.002) break
        far -= d * 0.8
        if (far < 0.05) break
      }
      point.copy(ray).multiplyScalar(far)
      const { x, y, z } = point
      const e = 0.012
      normal.set(
        distance(x + e, y, z) - distance(x - e, y, z), distance(x, y + e, z) - distance(x, y - e, z), distance(x, y, z + e) - distance(x, y, z - e),
      ).normalize()
      const open = THREE.MathUtils.clamp(distance(x + normal.x * 0.2, y + normal.y * 0.2, z + normal.z * 0.2) / 0.2, 0, 1)
      const high = THREE.MathUtils.smoothstep(y, FLOOR - 0.05, 0.35)
      color.lerpColors(SHADE, LIGHT, (0.3 + 0.7 * high) * (0.6 + 0.4 * open))
      at.setXYZ(i, x, y, z)
      normal.toArray(normals, i * 3)
      color.toArray(colors, i * 3)
    }
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    ball.dispose()
    return geometry
  })
}

import * as THREE from "three"
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"
import { CM } from "./plan"

export function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function cushion(w: number, h: number, d: number, { round = Math.min(w, h, d) * 0.4, puff = 0, pinch = 0, fine = 6 } = {}) {
  const raw = new THREE.BoxGeometry(2, 2, 2, fine, 4, fine)
  raw.deleteAttribute("uv")
  raw.deleteAttribute("normal")
  const geometry = mergeVertices(raw)
  const at = geometry.getAttribute("position")
  const half = [w / 2, h / 2, d / 2] as const
  const r = Math.min(round, ...half)
  const point = new THREE.Vector3()
  const inner = new THREE.Vector3()
  for (let i = 0; i < at.count; i++) {
    const [u, v, t] = [at.getX(i), at.getY(i), at.getZ(i)].map((one) => Math.sin((one * Math.PI) / 2)) as [number, number, number]
    point.set(u * half[0], v * half[1], t * half[2])
    inner.set(...half.map((one, k) => THREE.MathUtils.clamp(point.getComponent(k), r - one, one - r)) as [number, number, number])
    point.sub(inner).setLength(r).add(inner)
    const swell = (1 - u * u) * (1 - t * t)
    if (puff && v > -0.5) point.y += puff * swell * (v + 0.5) / 1.5
    if (pinch) {
      point.y *= 1 - pinch + pinch * Math.min(1, swell * 1.6 + 0.25)
      point.x *= 1 - 0.09 * (1 - t * t)
      point.z *= 1 - 0.09 * (1 - u * u)
    }
    at.setXYZ(i, point.x * CM, point.y * CM, point.z * CM)
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(at.count * 2), 2))
  geometry.computeVertexNormals()
  return geometry
}

export function tube(points: readonly (readonly [number, number, number])[], radius: number, { steps = points.length * 4, sides = 6, closed = false, tight = false } = {}) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x * CM, y * CM, z * CM)), closed, tight ? "catmullrom" : "centripetal", tight ? 0.12 : 0.5)
  return new THREE.TubeGeometry(path, steps, radius * CM, sides, closed)
}

export const lathe = (profile: readonly (readonly [number, number])[], sides = 22) =>
  new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r * CM, h * CM)), sides)

export function drapery(long: number, high: number, seed: number) {
  const random = seeded(seed)
  const folds = Math.round(long / 9)
  const [columns, rows] = [folds * 7, 3]
  const lean = Array.from({ length: folds + 1 }, () => 0.75 + random() * 0.5)
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows)
  const at = geometry.getAttribute("position")
  for (let i = 0; i < at.count; i++) {
    const [u, v] = [at.getX(i) + 0.5, at.getY(i) + 0.5]
    const fold = u * folds
    const deep = 3.1 * lean[Math.floor(fold)]! * (0.75 + 0.35 * (1 - v))
    const sway = Math.sin(fold * 1.7 + v * 2) * 0.8 * (1 - v)
    at.setXYZ(i, ((u - 0.5) * long + Math.sin(fold * Math.PI * 4) * 0.9) * CM, v * high * CM, (Math.sin(fold * Math.PI * 2) * deep + sway) * CM)
  }
  geometry.computeVertexNormals()
  return geometry
}

export function leaf(long: number, wide: number, droop: number) {
  const geometry = new THREE.PlaneGeometry(1, 1, 5, 2)
  const at = geometry.getAttribute("position")
  for (let i = 0; i < at.count; i++) {
    const [t, side] = [at.getX(i) + 0.5, at.getY(i) * 2]
    const width = Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.04) ** 0.75) * wide * 0.5
    at.setXYZ(i, t * long * CM, (Math.abs(side) * width * 0.35 - droop * t * t) * CM, side * width * CM)
  }
  geometry.computeVertexNormals()
  return geometry
}

interface Growth { tall: number; spread: number; count: number; long: number; wide: number; droop?: number; bare?: number; seed: number }
export function fronds({ tall, spread, count, long, wide, droop = long * 0.35, bare = 0, seed }: Growth) {
  const random = seeded(seed)
  const [leaves, stems]: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], []]
  for (let i = 0; i < count; i++) {
    const turn = i * 2.4 + random() * 0.6
    const up = bare + (1 - bare) * ((i + 1) / count)
    const away = spread * (1.05 - up * 0.6) * (0.7 + random() * 0.4)
    const high = tall * up * (0.85 + random() * 0.15)
    const [x, z] = [Math.cos(turn) * away, Math.sin(turn) * away]
    stems.push(tube([[0, 0, 0], [x * 0.25, high * 0.6, z * 0.25], [x, high, z]], 0.45, { steps: 5, sides: 4 }))
    const size = 0.75 + random() * 0.4
    leaves.push(leaf(long * size, wide * size, droop).rotateZ(0.35 - random() * 0.5).rotateX((random() - 0.5) * 0.6).rotateY(-turn).translate(x * CM, high * CM, z * CM))
  }
  return { leaves: mergeGeometries(leaves)!, stems: mergeGeometries(stems)! }
}
export function bush({ tall, spread, count, long, wide, bare = 0.35, seed }: Growth) {
  const random = seeded(seed)
  const leaves: THREE.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const [turn, up] = [i * 2.4, Math.sqrt(random())]
    const away = spread * Math.sin(Math.PI * (0.2 + up * 0.75)) * (0.35 + random() * 0.65)
    const high = tall * (bare + (1 - bare) * up)
    leaves.push(leaf(long, wide, long * 0.3).rotateZ(0.5 - random() * 1.1).rotateY(-turn + random() - 0.5).translate(Math.cos(turn) * away * CM, high * CM, Math.sin(turn) * away * CM))
  }
  const stems = Array.from({ length: 5 }, (_, i) => {
    const turn = i * 1.26
    return tube([[0, 0, 0], [Math.cos(turn) * 3, tall * bare, Math.sin(turn) * 3], [Math.cos(turn) * spread * 0.6, tall * 0.85, Math.sin(turn) * spread * 0.6]], 0.6, { steps: 6, sides: 5 })
  })
  return { leaves: mergeGeometries(leaves)!, stems: mergeGeometries(stems)! }
}

export function plate(outline: THREE.Shape, high: number, edge = 0.6) {
  return new THREE.ExtrudeGeometry(outline, { depth: (high - edge * 2) * CM, bevelSize: edge * CM, bevelThickness: edge * CM, bevelSegments: 2, curveSegments: 20 })
    .translate(0, 0, edge * CM).rotateX(-Math.PI / 2)
}
export function pillShape(w: number, h: number) {
  const [r, flat] = [(w / 2) * CM, (h / 2 - w / 2) * CM]
  const shape = new THREE.Shape().moveTo(-r, -flat)
  shape.absarc(0, -flat, r, Math.PI, Math.PI * 2, false)
  shape.absarc(0, flat, r, 0, Math.PI, false)
  return shape
}
export function outlined(outline: readonly (readonly [number, number])[], high: number, edge?: number, taper = 0) {
  const geometry = plate(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x * CM, -z * CM))), high, edge)
  if (!taper) return geometry
  const at = geometry.getAttribute("position")
  for (let i = 0; i < at.count; i++) {
    const down = 1 - at.getY(i) / (high * CM)
    const slim = 1 - taper * down * down
    at.setX(i, at.getX(i) * slim)
    at.setZ(i, at.getZ(i) * slim)
  }
  geometry.computeVertexNormals()
  return geometry
}
export function carved(profile: Parameters<typeof lathe>[0], sides: number | undefined, wobble: number) {
  const geometry = lathe(profile, sides)
  const at = geometry.getAttribute("position")
  for (let i = 0; i < at.count; i++) {
    const turn = Math.atan2(at.getZ(i), at.getX(i))
    const wide = 1 + (Math.sin(turn * 2 + 0.6) * 0.07 + Math.sin(turn * 3 + 2) * 0.05 + Math.sin(turn * 7) * 0.012) * wobble
    at.setXYZ(i, at.getX(i) * wide, at.getY(i) * (1 + Math.sin(turn * 2) * 0.05 * wobble), at.getZ(i) * wide)
  }
  geometry.computeVertexNormals()
  return geometry
}

import * as THREE from "three"

export type Curve = readonly (readonly [number, number])[]
type Spot = readonly [number, number]

export function line(points: Curve) {
  const last = points.length - 1
  const slope = points.slice(1).map(([x, y], i) => (y - points[i]![1]) / (x - points[i]![0]))
  const tangent = points.map((_, i) => {
    const [a, b] = [slope[i - 1] ?? slope[i]!, slope[i] ?? slope[i - 1]!]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return (x: number) => {
    if (x <= points[0]![0]) return points[0]![1]
    if (x >= points[last]![0]) return points[last]![1]
    let i = 0
    while (points[i + 1]![0] < x) i++
    const [[x0, y0], [x1, y1]] = [points[i]!, points[i + 1]!]
    const [w, t] = [x1 - x0, (x - x0) / (x1 - x0)]
    const [t2, t3] = [t * t, t * t * t]
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * w * tangent[i]! + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * w * tangent[i + 1]!
  }
}
export const range = (from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from + (to - from) * (i / steps))

export interface ShellShape {
  front: Curve
  rear: Curve
  turn: readonly [number, number]
  corner: number
  sill: number
  arch?: (z: number) => number
  wide: Curve
  flare?: (z: number, y: number) => number
  shoulder: Curve
  top: Curve
  bulge?: (x: number, z: number) => number
  stations?: number[]
  upright?: readonly [number, number]
}
export type Project = (a: number, b: number) => THREE.Vector3

export function createShell(shape: ShellShape) {
  const { sill, corner, turn: [back, fore] } = shape
  const [front, rear, wide, shoulder, top] = [line(shape.front), line(shape.rear), line(shape.wide), line(shape.shoulder), line(shape.top)]
  const { clamp } = THREE.MathUtils
  const arch = shape.arch ?? (() => sill)
  const reach = (y: number, end: number) => (end > 0 ? front(y) - fore : rear(y) + back)
  const flank = (z: number, y: number) => wide(clamp((y - sill) / (shoulder(z) - sill), 0, 1)) + (shape.flare?.(z, y) ?? 0)
  const bend = (t: number) => Math.cbrt(Math.max(0, 1 - clamp(t, 0, 1) ** corner))

  const side: Project = (z, y) => {
    const t = z > fore ? (z - fore) / reach(y, 1) : z < back ? (back - z) / reach(y, -1) : 0
    return new THREE.Vector3(flank(z, y) * bend(t), y, z)
  }
  const face = (end: number): Project => (x, y) => {
    let z = end > 0 ? fore + reach(y, 1) : back - reach(y, -1)
    for (let i = 0; i < 4; i++) {
      const t = Math.max(0, 1 - Math.min(1, Math.abs(x) / flank(z, y)) ** 3) ** (1 / corner)
      z = end > 0 ? fore + reach(y, 1) * t : back - reach(y, -1) * t
    }
    return new THREE.Vector3(x, y, z)
  }
  const above: Project = (x, z) => {
    const y = shoulder(z)
    const share = Math.min(1, Math.abs(x) / Math.max(side(z, y).x, 1e-4))
    const middle = Math.max(top(z), y)
    return new THREE.Vector3(x, middle - (middle - y) * (0.35 * share ** 2 + 0.65 * share ** 5) + (shape.bulge?.(Math.abs(x), z) ?? 0) * (1 - share ** 6), z)
  }

  function geometry(ends = 18, middle = 26, rows = 20, deck = 9) {
    const [low, high] = shape.upright ?? shape.turn
    const columns: { z?: number; t: number; end: number }[] = [
      ...range(Math.PI / 2, 0, ends).slice(0, -1).map((turn) => ({ t: Math.sin(turn), end: -1 })),
      ...[...range(low, high, middle), ...(shape.stations ?? [])].sort((a, b) => a - b).filter((z, i, all) => !i || z - all[i - 1]! > 5e-4).map((z) => ({ z, t: 0, end: 0 })),
      ...range(0, Math.PI / 2, ends).slice(1).map((turn) => ({ t: Math.sin(turn), end: 1 })),
    ]
    const position: number[] = []
    const index: number[] = []
    const ring = rows + deck + 1
    columns.forEach(({ z: fixed, t, end }, c) => {
      const zAt = (y: number) => fixed ?? (end > 0 ? high + (front(y) - high) * t : low - (rear(y) + low) * t)
      for (let r = 0; r <= rows; r++) {
        let y = sill
        for (let i = 0; i < 3; i++) y = sill + (shoulder(zAt(y)) - sill) * (r / rows)
        y = Math.max(y, arch(zAt(y)))
        position.push(...side(zAt(y), y))
      }
      const edge = position.slice(-3) as [number, number, number]
      for (let r = 1; r <= deck; r++) {
        const share = 1 - r / deck
        const middleY = Math.max(top(edge[2]), edge[1])
        const x = edge[0] * share
        position.push(x, middleY - (middleY - edge[1]) * (0.35 * share ** 2 + 0.65 * share ** 5) + (shape.bulge?.(x, edge[2]) ?? 0) * (1 - share ** 6), edge[2])
      }
      if (!c) return
      for (let r = 0; r < ring - 1; r++) {
        const [a, b] = [(c - 1) * ring + r, c * ring + r]
        index.push(a, a + 1, b, b, a + 1, b + 1)
      }
    })
    const half = surface(position, index)
    const [at, normal] = [half.getAttribute("position"), half.getAttribute("normal")]
    const point = (c: number, r: number) => new THREE.Vector3().fromBufferAttribute(at, THREE.MathUtils.clamp(c, 0, columns.length - 1) * ring + THREE.MathUtils.clamp(r, 0, ring - 1))
    for (let i = 0; i < at.count; i++) {
      const [c, r] = [Math.floor(i / ring), i % ring]
      const n = point(c, r + 1).sub(point(c, r - 1)).cross(point(c + 1, r).sub(point(c - 1, r)))
      if (n.length() < 1e-9) n.fromBufferAttribute(normal, i)
      if (at.getX(i) < 1e-4) n.x = 0
      n.normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
    return half
  }
  return { side, front: face(1), rear: face(-1), above, geometry }
}
export type Shell = ReturnType<typeof createShell>

function surface(position: number[], index: number[]) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
export function mirrored(geometry: THREE.BufferGeometry) {
  const other = geometry.index ? geometry.toNonIndexed() : geometry.clone()
  other.scale(-1, 1, 1)
  for (const name of Object.keys(other.attributes)) {
    const attribute = other.getAttribute(name) as THREE.BufferAttribute
    const { array, itemSize } = attribute
    for (let i = 0; i < attribute.count; i += 3) {
      for (let k = 0; k < itemSize; k++) {
        const [a, b] = [(i + 1) * itemSize + k, (i + 2) * itemSize + k];
        [array[a], array[b]] = [array[b]!, array[a]!]
      }
    }
  }
  return other
}

export function soft(points: readonly Spot[], radius: number, steps = 4): Spot[] {
  return points.flatMap((corner, i) => {
    const [before, after] = [points[(i + points.length - 1) % points.length]!, points[(i + 1) % points.length]!]
    const towards = (other: Spot): Spot => {
      const far = Math.hypot(other[0] - corner[0], other[1] - corner[1])
      const k = Math.min(radius / far, 0.45)
      return [corner[0] + (other[0] - corner[0]) * k, corner[1] + (other[1] - corner[1]) * k]
    }
    const [p, q] = [towards(before), towards(after)]
    return range(0, 1, steps).map((t): Spot => [
      (1 - t) ** 2 * p[0] + 2 * t * (1 - t) * corner[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * corner[1] + t * t * q[1],
    ])
  })
}
export const circle = (x: number, y: number, r: number, n = 24): Spot[] => range(0, Math.PI * 2, n).slice(0, -1).map((a) => [x + r * Math.cos(a), y + r * Math.sin(a)])

export function lifted(project: Project, a: number, b: number, lift: number) {
  const E = 0.004
  const at = project(a, b)
  const normal = project(a + E, b).sub(project(a - E, b)).cross(project(a, b + E).sub(project(a, b - E))).normalize()
  if (normal.dot(new THREE.Vector3(at.x, (at.y - 0.6) * 0.6, at.z * 0.5)) < 0) normal.negate()
  return { at: at.addScaledVector(normal, lift), normal }
}

export function patch(project: Project, outline: readonly Spot[], lift: number, grain = 0.07) {
  const flat = outline.map(([a, b]) => new THREE.Vector2(a, b))
  const points = [...flat]
  let faces = THREE.ShapeUtils.triangulateShape(flat, []) as [number, number, number][]
  const halves = new Map<string, number>()
  const half = (i: number, j: number) => {
    const key = i < j ? `${i},${j}` : `${j},${i}`
    if (!halves.has(key)) halves.set(key, points.push(points[i]!.clone().lerp(points[j]!, 0.5)) - 1)
    return halves.get(key)!
  }
  for (let round = 0; round < 12; round++) {
    let split = false
    faces = faces.flatMap(([a, b, c]) => {
      const sides = [[a, b, c], [b, c, a], [c, a, b]] as [number, number, number][]
      const [i, j, k] = sides.reduce((long, one) => (points[one[0]]!.distanceTo(points[one[1]]!) > points[long[0]]!.distanceTo(points[long[1]]!) + 1e-9 ? one : long))
      if (points[i]!.distanceTo(points[j]!) <= grain) return [[a, b, c] as [number, number, number]]
      split = true
      const m = half(i, j)
      return [[i, m, k], [m, j, k]] as [number, number, number][]
    })
    if (!split) break
  }
  const placed = points.map(({ x, y }) => lifted(project, x, y, lift))
  const [a, b, c] = faces[0]!
  const facing = placed[b]!.at.clone().sub(placed[a]!.at).cross(placed[c]!.at.clone().sub(placed[a]!.at)).dot(placed[a]!.normal)
  const geometry = surface(placed.flatMap(({ at }) => at.toArray()), faces.flatMap(([i, j, k]) => (facing > 0 ? [i, j, k] : [i, k, j])))
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(placed.flatMap(({ normal }) => normal.toArray()), 3))
  return geometry
}

export function strip(project: Project, points: readonly Spot[], radius: number, { lift = 0, closed = false, sides = 5, steps = 14 } = {}) {
  const dense = closed || points.length > 8 ? points : new THREE.SplineCurve(points.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(steps).map(({ x, y }) => [x, y] as const)
  const path = new THREE.CatmullRomCurve3(dense.map(([a, b]) => lifted(project, a, b, lift).at), closed, "centripetal")
  return new THREE.TubeGeometry(path, steps, radius, sides, closed)
}

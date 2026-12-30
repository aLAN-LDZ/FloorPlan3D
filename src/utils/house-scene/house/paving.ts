import { isInside, rimAway, type Front } from "./land"

type Spot = readonly [x: number, z: number]
export type Shape = readonly Spot[]
type Area = readonly [x0: number, x1: number, z0: number, z1: number]

const BEYOND = 60
const REACH = 0.35

export function toStreet(ring: Shape, frontAt: (x: number) => Front | null) {
  const count = ring.length
  const meets = ring.map(([x, z]) => { const front = frontAt(x); return !!front && z > front.z - REACH })
  const spans: (readonly [number, number])[] = []
  const shape = ring.flatMap(([x, z], i): Spot[] => {
    const [before, after] = [meets[(i + count - 1) % count], meets[(i + 1) % count]]
    if (!meets[i] || !(before || after)) return [[x, z]]
    if (after) spans.push([Math.min(x, ring[(i + 1) % count]![0]), Math.max(x, ring[(i + 1) % count]![0])])
    return before && after ? [[x, BEYOND]] : before ? [[x, BEYOND], [x, z]] : [[x, z], [x, BEYOND]]
  })
  return { shape, span: spans.length ? [Math.min(...spans.map(([a]) => a)), Math.max(...spans.map(([, b]) => b))] as const : null }
}
export const onShapes = (shapes: readonly Shape[], x: number, z: number) => shapes.some((one) => isInside(one, x, z))
export const clearOf = (shapes: readonly Shape[], x: number, z: number, room: number) => shapes.every((one) => !isInside(one, x, z) && rimAway(one, x, z) > room)
export function covers(shapes: readonly Shape[], [x0, x1, z0, z1]: Area) {
  let count = 0
  for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) if (onShapes(shapes, x0 + ((x1 - x0) * (i + 0.5)) / 5, z0 + ((z1 - z0) * (k + 0.5)) / 5)) count++
  return count / 25
}

const cross = (a: Spot, b: Spot, x: number, z: number) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])
const facing = (shape: Shape): Shape => (cross(shape[0]!, shape[1]!, ...shape[2]!) < 0 ? [...shape].reverse() : shape)
function meet(subject: Shape, clip: Shape): Shape {
  let left = subject
  for (let i = 0; i < clip.length && left.length; i++) {
    const [a, b] = [clip[i]!, clip[(i + 1) % clip.length]!]
    const sides = left.map(([x, z]) => cross(a, b, x, z))
    left = left.flatMap((one, k): Spot[] => {
      const next = (k + 1) % left.length
      const [now, then] = [sides[k]!, sides[next]!]
      const cut: Spot[] = now >= 0 !== then >= 0 ? [[one[0] + ((left[next]![0] - one[0]) * now) / (now - then), one[1] + ((left[next]![1] - one[1]) * now) / (now - then)]] : []
      return now >= 0 ? [one, ...cut] : cut
    })
  }
  return left
}
export function besideStrip(shape: Shape, [x0, x1, z0]: readonly [number, number, number], triangulate: Triangulate): Shape[] {
  const far = 2 * BEYOND
  const box = (a: number, b: number, c: number, d: number): Shape => [[a, c], [b, c], [b, d], [a, d]]
  const parts = [box(-far, x0, -far, far), box(x1, far, -far, far), box(x0, x1, -far, z0)]
  return triangulate(shape).map(facing).flatMap((one) => parts.map((part) => meet(one, facing(part)))).filter((one) => one.length > 2)
}
const bounds = (shape: Shape) => { const [xs, zs] = [shape.map(([x]) => x), shape.map(([, z]) => z)]; return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] as const }
export type Triangulate = (shape: Shape) => Shape[]
export function slab(shape: Shape, region: Shape, triangulate: Triangulate) {
  const pieces: Shape[] = []
  const tiles = triangulate(region).map(facing).map((one) => ({ one, box: bounds(one) }))
  for (const part of triangulate(shape).map(facing)) {
    const [x0, x1, z0, z1] = bounds(part)
    for (const { one, box } of tiles) {
      if (box[0] > x1 || box[1] < x0 || box[2] > z1 || box[3] < z0) continue
      const piece = meet(part, one)
      if (piece.length > 2) pieces.push(piece)
    }
  }
  const positions: number[] = []
  const put = (...spots: (readonly [number, number, number])[]) => { for (const one of spots) positions.push(...one) }
  for (const piece of pieces) {
    for (let i = 2; i < piece.length; i++) put([piece[0]![0], 1, piece[0]![1]], [piece[i]![0], 1, piece[i]![1]], [piece[i - 1]![0], 1, piece[i - 1]![1]])
    piece.forEach((a, i) => {
      const b = piece[(i + 1) % piece.length]!
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 1e-4) return
      const [x, z] = [(a[0] + b[0]) / 2 + ((b[1] - a[1]) / long) * 0.004, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / long) * 0.004]
      if (isInside(shape, x, z) && isInside(region, x, z)) return
      put([a[0], 0, a[1]], [a[0], 1, a[1]], [b[0], 1, b[1]], [a[0], 0, a[1]], [b[0], 1, b[1]], [b[0], 0, b[1]])
    })
  }
  return positions
}

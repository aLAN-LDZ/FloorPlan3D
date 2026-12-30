import type { Point } from "./format"

type Spot = readonly [x: number, z: number]
export interface Rim { from: Spot; to: Spot; out: Spot }
export interface Front { z: number; angle: number }
export type LandProblem = "few" | "cross" | "house"
export type Land = NonNullable<ReturnType<typeof landOf>>

const STEP = Math.PI / 90
const LONGEST = 0.6

const cross = (a: Spot, b: Spot, c: Spot) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
export const areaOf = (ring: readonly Spot[]) => ring.reduce((sum, [x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]!; return sum + x * b - a * z }, 0) / 2
const touch = (a: Spot, b: Spot, c: Spot, d: Spot) => cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0
export function crosses(ring: readonly Spot[]) {
  const side = (i: number) => [ring[i]!, ring[(i + 1) % ring.length]!] as const
  return ring.some((_, i) => ring.some((__, k) => k > i + 1 && (i || k < ring.length - 1) && touch(...side(i), ...side(k))))
}
export function isInside(ring: readonly Spot[], x: number, z: number) {
  let inside = false
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]!
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) inside = !inside
  })
  return inside
}
export function rimAway(ring: readonly Spot[], x: number, z: number) {
  let least = Infinity
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]!
    const [dx, dz] = [bx - ax, bz - az]
    const t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1)
    least = Math.min(least, Math.hypot(ax + dx * t - x, az + dz * t - z))
  })
  return least
}
export function landProblem(ring: readonly Spot[], corners: readonly Spot[]): LandProblem | null {
  if (ring.length < 3) return "few"
  if (crosses(ring)) return "cross"
  if (Math.abs(areaOf(ring)) < 1) return "few"
  return corners.every(([x, z]) => isInside(ring, x, z)) ? null : "house"
}
function around(points: readonly Spot[]) {
  let [x, z] = points[0]!
  const far = () => points.reduce((best, one) => (Math.hypot(one[0] - x, one[1] - z) > Math.hypot(best[0] - x, best[1] - z) ? one : best))
  for (let i = 1; i <= 400; i++) {
    const [fx, fz] = far()
    x += (fx - x) / (i + 1)
    z += (fz - z) / (i + 1)
  }
  const [fx, fz] = far()
  return { x, z, radius: Math.hypot(fx - x, fz - z) }
}

export function landOf(points: readonly Point[] | undefined, corners: readonly Spot[], disc: { radius: number; middle: number }) {
  if (!points || landProblem(points, corners)) return null
  const ring: readonly Spot[] = areaOf(points) > 0 ? points : [...points].reverse()
  const inDisc = (x: number, z: number, edge = 0) => Math.hypot(x, z - disc.middle) < disc.radius - edge
  const within = (x: number, z: number, edge = 0) => isInside(ring, x, z) && (!edge || rimAway(ring, x, z) >= edge)
  const mean = (k: 0 | 1) => corners.reduce((sum, one) => sum + one[k], 0) / Math.max(corners.length, 1)
  const pivot: Spot = within(0, disc.middle, 0.3) || !corners.length ? [0, disc.middle] : [mean(0), mean(1)]
  const toDisc = (dx: number, dz: number) => {
    const [px, pz] = [pivot[0], pivot[1] - disc.middle]
    const along = px * dx + pz * dz
    return -along + Math.sqrt(Math.max(along ** 2 - px ** 2 - pz ** 2 + disc.radius ** 2, 0))
  }
  const crossings = (dx: number, dz: number) => ring.flatMap(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]!
    const [ex, ez] = [bx - ax, bz - az]
    const under = dx * ez - dz * ex
    if (Math.abs(under) < 1e-9) return []
    const [px, pz] = [ax - pivot[0], az - pivot[1]]
    const [far, share] = [(px * ez - pz * ex) / under, (px * dz - pz * dx) / under]
    return far > 0 && share >= -1e-6 && share <= 1 + 1e-6 ? [far] : []
  })
  const angleAt = ([x, z]: Spot) => Math.atan2(x - pivot[0], z - pivot[1])
  const rim: Rim[] = ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length]!
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const out: Spot = [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
    const turn = Math.abs(Math.atan2(Math.sin(angleAt(b) - angleAt(a)), Math.cos(angleAt(b) - angleAt(a))))
    const count = Math.max(1, Math.ceil(turn / STEP), Math.min(Math.ceil(long / LONGEST), 60))
    return Array.from({ length: count }, (_, k): Rim => {
      const to: Spot = [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count]
      const far = Math.hypot(to[0] - pivot[0], to[1] - pivot[1]) || 1
      const [dx, dz] = [(to[0] - pivot[0]) / far, (to[1] - pivot[1]) / far]
      const reach = toDisc(dx, dz)
      return { from: [pivot[0] + dx * reach, pivot[1] + dz * reach], to, out }
    })
  })
  const outline = (spread: number): Spot[] => rim.map(({ from, to }) => [from[0] + (to[0] - from[0]) * spread, from[1] + (to[1] - from[1]) * spread])
  function spanOf(x: number, z: number): readonly [from: number, to: number] {
    const [disced, owned] = [inDisc(x, z), within(x, z)]
    if (disced === owned) return disced ? [-1, 2] : [2, -1]
    const far = Math.hypot(x - pivot[0], z - pivot[1]) || 1
    const [dx, dz] = [(x - pivot[0]) / far, (z - pivot[1]) / far]
    const [circle, sides] = [toDisc(dx, dz), crossings(dx, dz)]
    const edge = sides.length ? (owned ? Math.max(...sides) : Math.min(...sides)) : circle
    const at = Math.min(Math.max((far - circle) / (edge - circle || 1), 0), 1)
    return owned ? [at, 2] : [-1, at]
  }
  function frontAt(x: number): Front | null {
    let best: Front | null = null
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length]!
      if (Math.abs(bx - ax) < 1e-6 || (x - ax) * (x - bx) > 0) return
      const z = az + ((bz - az) * (x - ax)) / (bx - ax)
      const steep = Math.atan2(bz - az, bx - ax)
      if (!best || z > best.z) best = { z, angle: -Math.atan(Math.tan(steep)) }
    })
    return best
  }
  const whole = around(ring)
  return { ring, rim, outline, spanOf, frontAt, within, inDisc, centre: [whole.x, whole.z] as Spot, radius: whole.radius, area: Math.abs(areaOf(ring)), away: (x: number, z: number) => rimAway(ring, x, z) * (isInside(ring, x, z) ? -1 : 1) }
}

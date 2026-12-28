import type { Point, Rect } from "./format"

const unique = (at: readonly number[]) => [...new Set(at)].sort((a, b) => a - b)
export const boundsOf = (ring: readonly Point[]): Rect => [Math.min(...ring.map(([x]) => x)), Math.max(...ring.map(([x]) => x)), Math.min(...ring.map(([, z]) => z)), Math.max(...ring.map(([, z]) => z))]
export const cornersOf = ([x0, x1, z0, z1]: Rect): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
export function inRing(ring: readonly Point[], x: number, z: number) {
  let inside = false
  ring.forEach(([ax, az], i) => {
    const [, bz] = ring[(i + 1) % ring.length]!
    if (az > z !== bz > z && ax > x) inside = !inside
  })
  return inside
}
export function rectsOfRing(ring: readonly Point[]): Rect[] {
  const [xs, zs] = [unique(ring.map(([x]) => x)), unique(ring.map(([, z]) => z))]
  const done: Rect[] = []
  for (let k = 1; k < zs.length; k++) {
    const row: Rect[] = []
    for (let i = 1; i < xs.length; i++) {
      if (!inRing(ring, (xs[i - 1]! + xs[i]!) / 2, (zs[k - 1]! + zs[k]!) / 2)) continue
      const last = row.at(-1)
      if (last && last[1] === xs[i - 1]) row[row.length - 1] = [last[0], xs[i]!, last[2], last[3]]
      else row.push([xs[i - 1]!, xs[i]!, zs[k - 1]!, zs[k]!])
    }
    for (const one of row) {
      const above = done.findIndex((old) => old[0] === one[0] && old[1] === one[1] && old[3] === one[2])
      if (above < 0) done.push(one)
      else done[above] = [one[0], one[1], done[above]![2], one[3]]
    }
  }
  return done
}
function straight(ring: readonly Point[]): Point[] {
  return ring.filter(([x, z], i) => {
    const [[ax, az], [bx, bz]] = [ring[(i + ring.length - 1) % ring.length]!, ring[(i + 1) % ring.length]!]
    return !((ax === x && x === bx) || (az === z && z === bz))
  })
}
export function ringsOf(path: readonly Point[], walls: readonly Rect[]): Point[][] {
  if (path.length < 3) return []
  const lines = (k: 0 | 1) => { const at = unique([...path.map((one) => one[k]), ...walls.flatMap((one) => [one[2 * k]!, one[2 * k + 1]!])]); return [at[0]! - 100, ...at, at.at(-1)! + 100] }
  const [xs, zs] = [lines(0), lines(1)]
  const [w, h] = [xs.length - 1, zs.length - 1]
  const mid = (at: number[], i: number) => (at[i]! + at[i + 1]!) / 2
  const cells = Array.from({ length: w * h }, (_, n) => [mid(xs, n % w), mid(zs, Math.floor(n / w))] as const)
  const free = cells.map(([x, z]) => !walls.some(([a, b, c, d]) => x > a && x < b && z > c && z < d))
  const drawn = path.slice(1).map((to, i) => [path[i]!, to] as const)
  const barred = (from: number, to: number) => {
    const [[ax, az], [bx, bz]] = [cells[from]!, cells[to]!]
    return drawn.some(([p, q]) => (az === bz
      ? p[0] === q[0] && (p[0] - ax) * (p[0] - bx) < 0 && az > Math.min(p[1], q[1]) && az < Math.max(p[1], q[1])
      : p[1] === q[1] && (p[1] - az) * (p[1] - bz) < 0 && ax > Math.min(p[0], q[0]) && ax < Math.max(p[0], q[0])))
  }
  const spread = (first: number, seen: Set<number>, stops: boolean) => {
    const group = new Set([first])
    seen.add(first)
    for (const n of group) for (const next of [n % w ? n - 1 : -1, n % w < w - 1 ? n + 1 : -1, n - w, n + w]) {
      if (next < 0 || next >= w * h || seen.has(next) || !free[next] || (stops && barred(n, next))) continue
      seen.add(next)
      group.add(next)
    }
    return group
  }
  const open = spread(0, new Set(), false)
  const seen = new Set<number>()
  spread(0, seen, true)
  const rings: Point[][] = []
  for (let n = 0; n < w * h; n++) if (free[n] && open.has(n) && !seen.has(n)) {
    const ring = outlineOf(spread(n, seen, true), xs, zs, w)
    if (ring.length > 3 && rectsOfRing(ring).reduce((sum, [a, b, c, d]) => sum + (b - a) * (d - c), 0) >= 2500) rings.push(ring)
  }
  return rings
}
function outlineOf(cells: ReadonlySet<number>, xs: readonly number[], zs: readonly number[], w: number): Point[] {
  const next = new Map<string, Point[]>()
  const edge = (from: Point, to: Point) => { const key = from.join(); next.set(key, [...(next.get(key) ?? []), to]) }
  for (const n of cells) {
    const [i, k] = [n % w, Math.floor(n / w)]
    const [x0, x1, z0, z1] = [xs[i]!, xs[i + 1]!, zs[k]!, zs[k + 1]!]
    if (!cells.has(n - w)) edge([x0, z0], [x1, z0])
    if (i === w - 1 || !cells.has(n + 1)) edge([x1, z0], [x1, z1])
    if (!cells.has(n + w)) edge([x1, z1], [x0, z1])
    if (!i || !cells.has(n - 1)) edge([x0, z1], [x0, z0])
  }
  const start = [...next.keys()].map((key) => key.split(",").map(Number) as unknown as Point).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]!
  const ring: Point[] = []
  let [at, way] = [start, [0, 0]]
  do {
    ring.push(at)
    const ways = next.get(at.join()) ?? []
    const turn = (to: Point) => way[0]! * (to[1] - at[1]) - way[1]! * (to[0] - at[0])
    const to = ways.length > 1 ? [...ways].sort((a, b) => turn(b) - turn(a))[0]! : ways[0]
    if (!to) return []
    next.set(at.join(), ways.filter((one) => one !== to))
    way = [Math.sign(to[0] - at[0]), Math.sign(to[1] - at[1])]
    at = to
  } while (at.join() !== start.join())
  return straight(ring)
}
export function moveSide(ring: readonly Point[], side: number, value: number, least = 20): Point[] {
  const many = ring.length
  const [a, b, before, after] = [ring[side]!, ring[(side + 1) % many]!, ring[(side + many - 1) % many]!, ring[(side + 2) % many]!]
  const k = a[0] === b[0] ? 0 : 1
  let at = value
  for (const far of [before, after]) at = far[k] < a[k] ? Math.max(at, far[k] + least) : Math.min(at, far[k] - least)
  return ring.map((one, i): Point => (i === side || i === (side + 1) % many ? (k ? [one[0], at] : [at, one[1]]) : [...one] as Point))
}

type Spot = readonly [x: number, z: number]
export interface Way { points: Spot[]; length: number; reversed: boolean; cost: number }
export interface Exit { x: number; z: number; angle: number }

const CELL = 0.2
const LEAD = 0.9
const BEFORE = 1.3
export const AFTER = 2.2
const STEP = 0.08
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const

export function wayOut(start: Spot, turn: number, exit: Exit, costAt: (x: number, z: number) => number): Way | null {
  const out: Spot = [Math.sin(exit.angle), Math.cos(exit.angle)]
  const goal: Spot = [exit.x - out[0] * BEFORE, exit.z - out[1] * BEFORE]
  const ways = [false, true].flatMap((reversed) => {
    const angle = turn + (reversed ? Math.PI : 0)
    const lead: Spot = [start[0] + Math.sin(angle) * LEAD, start[1] + Math.cos(angle) * LEAD]
    const found = costAt(...lead) < Infinity ? search(lead, goal, costAt) : null
    return found ? [{ reversed, cost: found.cost + (reversed ? 0.4 : 0), points: [start, ...found.points, [exit.x + out[0] * AFTER, exit.z + out[1] * AFTER] as Spot] }] : []
  }).sort((a, b) => a.cost - b.cost)
  const best = ways[0]
  if (!best) return null
  const points = soften(even(best.points))
  return { points, length: lengthOf(points), reversed: best.reversed, cost: best.cost }
}
export function pathTo(from: Spot, to: Spot, costAt: (x: number, z: number) => number): Spot[] | null {
  const near = ([a, b]: Spot, x: number, z: number) => Math.hypot(a - x, b - z) < CELL
  return search(from, to, (x, z) => (near(from, x, z) || near(to, x, z) ? 1 : costAt(x, z)))?.points ?? null
}
const lengthOf = (points: readonly Spot[]) => points.reduce((sum, one, i) => (i ? sum + Math.hypot(one[0] - points[i - 1]![0], one[1] - points[i - 1]![1]) : 0), 0)

function search(from: Spot, to: Spot, costAt: (x: number, z: number) => number) {
  const key = (i: number, k: number) => `${i} ${k}`
  const at = (i: number, k: number): Spot => [from[0] + i * CELL, from[1] + k * CELL]
  const [ti, tk] = [Math.round((to[0] - from[0]) / CELL), Math.round((to[1] - from[1]) / CELL)]
  const best = new Map<string, { cost: number; came: string | null; i: number; k: number; done: boolean }>([[key(0, 0), { cost: 0, came: null, i: 0, k: 0, done: false }]])
  const heap: [number, string][] = [[0, key(0, 0)]]
  const push = (one: [number, string]) => {
    heap.push(one)
    for (let i = heap.length - 1; i;) { const up = (i - 1) >> 1; if (heap[up]![0] <= heap[i]![0]) break; [heap[up], heap[i]] = [heap[i]!, heap[up]!]; i = up }
  }
  const pull = () => {
    const [top, last] = [heap[0]!, heap.pop()!]
    if (heap.length) {
      heap[0] = last
      for (let i = 0; ;) { const [l, r] = [2 * i + 1, 2 * i + 2]; let low = i; if (l < heap.length && heap[l]![0] < heap[low]![0]) low = l; if (r < heap.length && heap[r]![0] < heap[low]![0]) low = r; if (low === i) break; [heap[low], heap[i]] = [heap[i]!, heap[low]!]; i = low }
    }
    return top[1]
  }
  const target = key(ti, tk)
  while (heap.length && best.size < 60_000) {
    const now = pull()
    const one = best.get(now)!
    if (one.done) continue
    one.done = true
    if (now === target) break
    for (const [di, dk] of NEXT) {
      const [i, k] = [one.i + di, one.k + dk]
      const price = costAt(...at(i, k))
      if (price === Infinity) continue
      const cost = one.cost + price * CELL * Math.hypot(di, dk)
      const known = best.get(key(i, k))
      if (known && known.cost <= cost) continue
      best.set(key(i, k), { cost, came: now, i, k, done: false })
      push([cost, key(i, k)])
    }
  }
  const last = best.get(target)
  if (!last?.done) return null
  const chain: { spot: Spot; cost: number }[] = []
  for (let one: typeof last | undefined = last; one; one = one.came === null ? undefined : best.get(one.came)) chain.unshift({ spot: at(one.i, one.k), cost: one.cost })
  const line = (a: Spot, b: Spot) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const count = Math.max(1, Math.ceil(long / (CELL / 2)))
    let sum = 0
    for (let i = 0; i < count; i++) sum += costAt(a[0] + ((b[0] - a[0]) * (i + 0.5)) / count, a[1] + ((b[1] - a[1]) * (i + 0.5)) / count)
    return (sum / count) * long
  }
  const points: Spot[] = [from]
  for (let i = 0; i < chain.length - 1;) {
    let next = i + 1
    for (let k = chain.length - 1; k > next; k--) if (line(chain[i]!.spot, chain[k]!.spot) <= chain[k]!.cost - chain[i]!.cost + 0.05) { next = k; break }
    points.push(chain[next]!.spot)
    i = next
  }
  return { cost: last.cost, points: [...points.slice(0, -1), to] }
}
function even(points: readonly Spot[]): Spot[] {
  return points.flatMap((a, i): Spot[] => {
    const b = points[i + 1]
    if (!b) return [a]
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP))
    return Array.from({ length: count }, (_, k): Spot => [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count])
  })
}
function soften(points: Spot[]): Spot[] {
  let now = points
  for (let round = 0; round < 3; round++) {
    const before = now
    now = before.map((one, i): Spot => {
      const reach = Math.min(6, i, before.length - 1 - i)
      if (!reach) return one
      let [x, z] = [0, 0]
      for (let k = -reach; k <= reach; k++) { x += before[i + k]![0]; z += before[i + k]![1] }
      return [x / (2 * reach + 1), z / (2 * reach + 1)]
    })
  }
  return now
}
export function alongWay({ points, length }: Way, share: number) {
  let left = Math.min(Math.max(share, 0), 1) * length
  let i = 1
  const long = (k: number) => Math.hypot(points[k]![0] - points[k - 1]![0], points[k]![1] - points[k - 1]![1])
  while (i < points.length - 1 && left > long(i)) left -= long(i++)
  const [a, b] = [points[i - 1]!, points[i]!]
  const t = Math.min(left / (long(i) || 1), 1)
  const [from, to] = [points[Math.max(i - 3, 0)]!, points[Math.min(i + 2, points.length - 1)]!]
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, angle: Math.atan2(to[0] - from[0], to[1] - from[1]) }
}

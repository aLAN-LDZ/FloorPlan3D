import { DEEPER, ISLAND_RADIUS, ISLAND_Z, LEFTER, WIDER } from "../constants"

type Spot = [number, number]
export type Obstacle = readonly [number, number, number]

export const MOWER_REACH = 0.42
const EDGE = ISLAND_RADIUS - 0.2
const CLEARANCE = 0.27
const ROW = 0.5
const CELL = 0.1
const GRID = 4 + 2 * Math.round(ISLAND_RADIUS / CELL)
const HALF_GRID = (GRID * CELL) / 2

const reach = (across: number) => Math.sqrt(Math.max(0, EDGE ** 2 - (Math.abs(across) + 0.18) ** 2)) - 0.6

function row(axis: "x" | "z", across: number, from: number, to: number, obstacles: readonly Obstacle[]): Spot[] {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 0.2))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const along = from + ((to - from) * i) / steps
    let side = across
    for (const [x, z, radius] of obstacles) {
      const [near, off] = axis === "x" ? [along - x, z] : [along - z, x]
      const room = radius + CLEARANCE
      if (Math.abs(near) >= room) continue
      const bow = Math.sqrt(room ** 2 - near ** 2)
      if (Math.abs(side - off) < bow) side = off + (across >= off ? bow : -bow)
    }
    return axis === "x" ? [along, side] : [side, along]
  })
}

export function mowingRoute(obstacles: readonly Obstacle[]): Spot[] {
  const route: Spot[] = []
  const sweep = (axis: "x" | "z", rows: number[], span: (across: number) => [number, number], forward: boolean) => {
    for (const across of rows) {
      const [low, high] = span(across)
      if (high - low < 0.3) continue
      route.push(...(forward ? row(axis, across, low, high, obstacles) : row(axis, across, high, low, obstacles)))
      forward = !forward
    }
  }
  const rows = (from: number, count: number, step = ROW) => Array.from({ length: count }, (_, i) => from + i * step)
  const wide = (z: number) => reach(z - ISLAND_Z)
  sweep("x", rows(2.88, 9, 0.455), (z) => [z < 5.2 ? 0.12 : -1.3, wide(z)], true)
  const count = (length: number) => Math.max(Math.floor(length / ROW + 1.001), 1)
  sweep("z", rows(4.2 + WIDER, count(ISLAND_RADIUS - 5.4 - WIDER)), (x) => [Math.max(-9.5 - DEEPER, ISLAND_Z - reach(x)), Math.min(2.4, ISLAND_Z + reach(x))], false)
  sweep("x", rows(-9.9 - DEEPER, count(2 * ISLAND_RADIUS - 17.8 - DEEPER), -ROW), (z) => [-wide(z), wide(z)], false)
  sweep("z", rows(1 - ISLAND_RADIUS, count(ISLAND_RADIUS - 6.4 - LEFTER)), (x) => [Math.max(-9.5 - DEEPER, ISLAND_Z - reach(x)), ISLAND_Z + reach(x)], true)
  return aroundObstacles(route, obstacles)
}

function aroundObstacles(route: Spot[], obstacles: readonly Obstacle[]): Spot[] {
  return route.flatMap((spot, i): Spot[] => {
    const next = route[i + 1]
    if (!next) return [spot]
    const steps = Math.ceil(Math.hypot(next[0] - spot[0], next[1] - spot[1]) / 0.12)
    return Array.from({ length: Math.max(1, steps) }, (_, step): Spot => {
      const t = step / Math.max(1, steps)
      const at: Spot = [spot[0] + (next[0] - spot[0]) * t, spot[1] + (next[1] - spot[1]) * t]
      for (const [x, z, radius] of obstacles) {
        const away = Math.hypot(at[0] - x, at[1] - z)
        const room = radius + CLEARANCE
        if (away >= room || away < 1e-6) continue
        at[0] = x + ((at[0] - x) / away) * room
        at[1] = z + ((at[1] - z) / away) * room
      }
      return at
    })
  })
}

export function mowingMap(route: readonly Spot[]) {
  const when = new Float32Array(GRID * GRID).fill(Infinity)
  const way = new Int8Array(GRID * GRID)
  const distance = new Float32Array(GRID * GRID).fill(Infinity)
  const DECK = 0.27
  const stamp = (x: number, z: number, at: number, direction: number) => {
    const [ci, cj] = [Math.floor((x + HALF_GRID) / CELL), Math.floor((z - ISLAND_Z + HALF_GRID) / CELL)]
    for (let j = Math.max(0, cj - 3); j <= Math.min(GRID - 1, cj + 3); j++) {
      for (let i = Math.max(0, ci - 3); i <= Math.min(GRID - 1, ci + 3); i++) {
        const away = Math.hypot((i + 0.5) * CELL - HALF_GRID - x, (j + 0.5) * CELL - HALF_GRID + ISLAND_Z - z)
        const cell = j * GRID + i
        if (away > DECK || distance[cell]! <= DECK) continue
        distance[cell] = away
        when[cell] = at
        way[cell] = direction
      }
    }
  }
  let passed = 0
  for (let i = 1; i < route.length; i++) {
    const [[ax, az], [bx, bz]] = [route[i - 1]!, route[i]!]
    const length = Math.hypot(bx - ax, bz - az)
    if (length < 1e-6) continue
    const [dx, dz] = [(bx - ax) / length, (bz - az) / length]
    const direction = (Math.abs(dx) > Math.abs(dz) ? dx : dz) > 0 ? 1 : -1
    for (let s = 0; s < length; s += 0.07) {
      stamp(ax + dx * (s + MOWER_REACH), az + dz * (s + MOWER_REACH), passed + s, direction)
    }
    passed += length
  }
  const covered = when.slice()
  for (let round = 0; round < 12; round++) {
    const before = when.slice()
    for (let j = 1; j < GRID - 1; j++) {
      for (let i = 1; i < GRID - 1; i++) {
        const cell = j * GRID + i
        if (before[cell] !== Infinity) continue
        for (const next of [cell - 1, cell + 1, cell - GRID, cell + GRID]) {
          if (before[next]! >= when[cell]!) continue
          when[cell] = before[next]!
          way[cell] = way[next]!
        }
      }
    }
  }
  const cellAt = (x: number, z: number) => {
    const [i, j] = [Math.floor((x + HALF_GRID) / CELL), Math.floor((z - ISLAND_Z + HALF_GRID) / CELL)]
    return i < 0 || j < 0 || i >= GRID || j >= GRID ? -1 : j * GRID + i
  }
  return {
    length: passed,
    whenAt: (x: number, z: number) => when[cellAt(x, z)] ?? Infinity,
    wayAt: (x: number, z: number) => way[cellAt(x, z)] ?? 1,
    underDeck: (x: number, z: number) => (covered[cellAt(x, z)] ?? Infinity) !== Infinity,
  }
}

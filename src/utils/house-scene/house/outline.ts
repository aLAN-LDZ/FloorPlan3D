import type { House, LevelSpec, Rect, WallSpec } from "./format"

export function rectOf({ from, to, thick }: Pick<WallSpec, "from" | "to" | "thick">): Rect {
  const half = thick / 2
  return [Math.min(from[0], to[0]) - half, Math.max(from[0], to[0]) + half, Math.min(from[1], to[1]) - half, Math.max(from[1], to[1]) + half]
}
export const has = ([x0, x1, z0, z1]: Rect, x: number, z: number) => x > x0 && x < x1 && z > z0 && z < z1
export function minus([x0, x1, z0, z1]: Rect, all: readonly Rect[]): Rect[] {
  const holes = all.filter(([a, b, c, d]) => a < x1 && b > x0 && c < z1 && d > z0)
  const cuts = (from: number, to: number, at: number[]) => [...new Set([from, ...at.filter((one) => one > from && one < to), to])].sort((a, b) => a - b)
  const xs = cuts(x0, x1, holes.flatMap((one) => [one[0], one[1]]))
  const zs = cuts(z0, z1, holes.flatMap((one) => [one[2], one[3]]))
  return xs.slice(1).flatMap((right, i) => zs.slice(1).flatMap((front, k): Rect[] => {
    const [left, back] = [xs[i]!, zs[k]!]
    const [mx, mz] = [(left + right) / 2, (back + front) / 2]
    return holes.some(([a, b, c, d]) => mx > a && mx < b && mz > c && mz < d) ? [] : [[left, right, back, front]]
  }))
}
export function closed(solid: readonly Rect[]): boolean {
  if (solid.length < 3) return false
  const lines = (at: number[]) => [...new Set([Math.min(...at) - 50, ...at, Math.max(...at) + 50])].sort((a, b) => a - b)
  const [xs, zs] = [lines(solid.flatMap((r) => [r[0], r[1]])), lines(solid.flatMap((r) => [r[2], r[3]]))]
  const [w, h] = [xs.length - 1, zs.length - 1]
  const free = Array.from({ length: w * h }, (_, n) => {
    const [i, k] = [n % w, Math.floor(n / w)]
    return !solid.some((rect) => has(rect, (xs[i]! + xs[i + 1]!) / 2, (zs[k]! + zs[k + 1]!) / 2))
  })
  const queue = [0]
  while (queue.length) {
    const n = queue.pop()!
    if (!free[n]) continue
    free[n] = false
    if (n % w) queue.push(n - 1)
    if (n % w < w - 1) queue.push(n + 1)
    queue.push(...[n - w, n + w].filter((next) => next >= 0 && next < w * h))
  }
  return free.some((one, n) => one && (xs[(n % w) + 1]! - xs[n % w]!) > 20 && (zs[Math.floor(n / w) + 1]! - zs[Math.floor(n / w)]!) > 20)
}
export const stands = ({ walls, rooms }: LevelSpec) => rooms.length > 0 || closed(walls.map(rectOf))
export function standing(house: House): House {
  const upper = house.levels.find(({ id }) => id === "upper")
  const { stairs, ...rest } = house
  if (upper && stands(upper)) return stairs?.room ? house : rest
  if (!upper) return rest
  const { upper: _, upperCeiling: __, upperCut: ___, ...heights } = house.heights
  return { ...rest, heights, levels: house.levels.filter((one) => one !== upper), buttons: house.buttons?.filter(({ level }) => level !== "upper"), parts: house.parts?.filter(({ level }) => level !== "upper"), roofs: house.roofs?.filter(({ level }) => level !== "upper"), kitchen: house.kitchen?.filter(({ level }) => level !== "upper") }
}

import * as THREE from "three"

export type Spot = readonly [x: number, z: number]

const WALK_SPEED = 0.85

export type Doing = "water" | "play" | "fire" | "toss" | "grab" | "plug" | "hitch" | "pack" | "heave" | "place" | "dress" | "leap" | "shake" | "cheer"
export interface Stop { at: Spot; doing?: Doing; seconds?: number }

export function planOuting(stops: Stop[], dogBeside: ((x: number) => Spot) | null, speed = WALK_SPEED) {
  const lengths = [0]
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1]!.at, stops[i]!.at]
    lengths.push(lengths[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const pauses = stops.flatMap(({ doing, seconds }, i) => (doing ? [{ doing, at: lengths[i]!, seconds: seconds! }] : []))
  const length = lengths.at(-1)!
  return { stops, lengths, length, pauses, dogBeside, speed, seconds: length / speed + pauses.reduce((sum, one) => sum + one.seconds, 0) }
}
export type Outing = ReturnType<typeof planOuting>
export const there = (...spots: Spot[]): Stop[] => spots.map((at) => ({ at }))

export function along({ stops, lengths, length }: Outing, distance: number): [number, number] {
  const d = THREE.MathUtils.clamp(distance, 0, length)
  let i = 1
  while (i < stops.length - 1 && lengths[i]! < d) i++
  const [a, b] = [stops[i - 1]!.at, stops[i]!.at]
  const t = (d - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]! || 1)
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

export function progressOf({ pauses, length, speed }: Outing, t: number) {
  let walking = Math.max(t, 0)
  for (const { doing, at, seconds } of pauses) {
    const since = walking - at / speed
    if (since < 0) break
    if (since < seconds) return { distance: at, doing, since }
    walking -= seconds
  }
  return { distance: Math.min(walking * speed, length), doing: null, since: 0 }
}

export function turnTo(o: THREE.Object3D, angle: number, dt: number) {
  const gap = Math.atan2(Math.sin(angle - o.rotation.y), Math.cos(angle - o.rotation.y))
  o.rotation.y += gap * Math.min(1, dt * 9)
}

export const between = (a: readonly number[], b: readonly number[], t: number): [number, number] =>
  [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t]

export const shaftPoint = new THREE.Vector3()

import type { Point, Rect, RoofArea, RoofSide } from "./format"

type Height = (x: number, z: number) => number
export interface Slope { side: RoofSide; over: Height; under: Height; area: Point[] }
export interface Roof { spec: RoofArea; over: Rect; reach: Rect; slopes: Slope[]; seams: [Point, Point][]; base: number; low: number; top: number; pitch: number }
export const THICK = 30
export const OVERHANG = 40
export const PITCH_OF = { 1: 12, 2: 35, 4: 25 } as const

export const cornersOf = ([x0, x1, z0, z1]: Rect): Point[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
export function clip(area: readonly Point[], keep: Height): Point[] {
  const out: Point[] = []
  area.forEach((a, i) => {
    const b = area[(i + 1) % area.length]!
    const [da, db] = [keep(...a), keep(...b)]
    if (da >= -1e-6) out.push(a)
    if ((da > 1e-6 && db < -1e-6) || (da < -1e-6 && db > 1e-6)) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  })
  return Math.abs(sizeOf(out)) < 1 ? [] : out
}
export const sizeOf = (area: readonly Point[]) => area.reduce((sum, [x, z], i) => { const [a, b] = area[(i + 1) % area.length]!; return sum + (x * b - a * z) / 2 }, 0)
export const within = (area: readonly Point[], [x0, x1, z0, z1]: Rect) => [(x: number) => x - x0, (x: number) => x1 - x, (_: number, z: number) => z - z0, (_: number, z: number) => z1 - z].reduce<Point[]>((left, keep) => clip(left, keep), [...area])
export const boxOf = (area: readonly Point[]): Rect => [Math.min(...area.map(([x]) => x)), Math.max(...area.map(([x]) => x)), Math.min(...area.map(([, z]) => z)), Math.max(...area.map(([, z]) => z))]

export const ridgeOf = ({ over: [x0, x1, z0, z1], ridge }: Pick<RoofArea, "over" | "ridge">) => ridge ?? (x1 - x0 >= z1 - z0 ? "x" : "z")
export function sidesOf(spec: Pick<RoofArea, "over" | "slopes" | "ridge" | "low">): RoofSide[] {
  if (spec.slopes === 4) return ["x-", "x+", "z-", "z+"]
  if (spec.slopes === 2) return ridgeOf(spec) === "z" ? ["x-", "x+"] : ["z-", "z+"]
  return spec.slopes === 1 ? [spec.low ?? "z-"] : []
}
export function roofOf(spec: RoofArea, base: number): Roof {
  const pitch = ((spec.pitch ?? PITCH_OF[(spec.slopes || 2) as 2]) * Math.PI) / 180
  const [tan, drop, out] = [Math.tan(pitch), THICK / Math.cos(pitch), spec.overhang ?? OVERHANG]
  const [x0, x1, z0, z1] = spec.over
  const reach: Rect = [x0 - out, x1 + out, z0 - out, z1 + out]
  const inward: Record<RoofSide, Height> = { "x-": (x) => x - x0, "x+": (x) => x1 - x, "z-": (_, z) => z - z0, "z+": (_, z) => z1 - z }
  const faces = sidesOf(spec).map((side) => ({ side, under: (x: number, z: number) => base + inward[side](x, z) * tan, over: (x: number, z: number) => base + drop + inward[side](x, z) * tan }))
  const slopes = faces.map((one): Slope => ({ ...one, area: faces.reduce<Point[]>((left, other) => (other === one ? left : clip(left, (x, z) => other.over(x, z) - one.over(x, z))), cornersOf(reach)) })).filter(({ area }) => area.length > 2)
  const seams: [Point, Point][] = []
  const near = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1
  for (const { area } of slopes) area.forEach((a, i) => {
    const b = area[(i + 1) % area.length]!
    const edge = ([0, 1] as const).some((k) => [reach[2 * k]!, reach[2 * k + 1]!].some((line) => Math.abs(a[k] - line) < 0.5 && Math.abs(b[k] - line) < 0.5))
    if (!edge && !near(a, b) && !seams.some(([c, d]) => (near(a, c) && near(b, d)) || (near(a, d) && near(b, c)))) seams.push([a, b])
  })
  const heights = slopes.flatMap(({ area, over }) => area.map((at) => over(...at)))
  return { spec, over: spec.over, reach, slopes, seams, base, low: Math.min(...heights), top: Math.max(...heights), pitch }
}
export const overOf = ({ slopes }: Roof, x: number, z: number) => Math.min(...slopes.map(({ over }) => over(x, z)))
export const underOf = ({ slopes }: Roof, x: number, z: number) => Math.min(...slopes.map(({ under }) => under(x, z)))

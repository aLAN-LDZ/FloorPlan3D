import type { House, PanelField, Point, Rect, RoofArea, RoofSide } from "./format"
import { boxOf, cornersOf, roofOf, sizeOf } from "./roofs"

export const PANEL = { w: 113, d: 172, gap: 2 } as const
export const OUT: Record<RoofSide, readonly [number, number]> = { "x-": [-1, 0], "x+": [1, 0], "z-": [0, -1], "z+": [0, 1] }
export const TILT = (18 * Math.PI) / 180
const AISLE = 90
const EDGE = 5

export interface Laid { spec: PanelField; roof: RoofArea; side: RoofSide; flat: boolean; wide: number; long: number; spots: Point[]; cells: Rect[]; covered: Rect[] }
type Lie = Pick<Laid, "side" | "flat" | "wide" | "long"> & { area: Point[]; run: number; step: number }

function lieOf(roof: RoofArea, at: Point, turned = false, face: RoofSide = "z+"): Lie | null {
  const shape = roof.slopes ? roofOf(roof, 0) : null
  const slope = shape?.slopes.find(({ area }) => inside(area, at, 0))
  if (shape && !slope) return null
  const [wide, long] = !shape === turned ? [PANEL.w, PANEL.d] : [PANEL.d, PANEL.w]
  const run = long * Math.cos(shape?.pitch ?? TILT)
  return { side: slope?.side ?? face, flat: !shape, wide, long, area: slope?.area ?? cornersOf(roof.over), run, step: shape ? run + PANEL.gap * Math.cos(shape.pitch) : run + AISLE }
}
function inside(area: readonly Point[], [x, z]: Point, margin: number) {
  const way = Math.sign(sizeOf(area))
  return area.every(([ax, az], i) => {
    const [bx, bz] = area[(i + 1) % area.length]!
    return (way * ((bx - ax) * (z - az) - (bz - az) * (x - ax))) / (Math.hypot(bx - ax, bz - az) || 1) >= margin
  })
}
const rectAt = ([x, z]: Point, sideways: boolean, wide: number, run: number): Rect => (sideways ? [x - run / 2, x + run / 2, z - wide / 2, z + wide / 2] : [x - wide / 2, x + wide / 2, z - run / 2, z + run / 2])

export function laidOf(house: Pick<House, "roofs" | "panels">, holes: readonly Rect[] = []): Laid[] {
  return (house.panels ?? []).flatMap((spec): Laid[] => {
    const roof = house.roofs?.find(({ id }) => id === spec.roof)
    const lie = roof && lieOf(roof, spec.at, spec.turned, spec.face)
    if (!lie) return []
    const [dx, dz] = OUT[lie.side]
    const sideways = !!dx
    const above = roof.level === "ground" ? holes : []
    const spots: Point[] = []
    const cells: Rect[] = []
    for (let row = 0; row < spec.rows; row++) for (let column = 0; column < spec.columns; column++) {
      const [along, down] = [(column - (spec.columns - 1) / 2) * (lie.wide + PANEL.gap), (row - (spec.rows - 1) / 2) * lie.step]
      const spot: Point = [spec.at[0] + dx * down + (sideways ? 0 : along), spec.at[1] + dz * down + (sideways ? along : 0)]
      const cell = rectAt(spot, sideways, lie.wide, lie.run)
      if (!cornersOf(cell).every((corner) => inside(lie.area, corner, EDGE)) || above.some(([a, b, c, d]) => a < cell[1] && b > cell[0] && c < cell[3] && d > cell[2])) continue
      spots.push(spot)
      cells.push(cell)
    }
    if (!spots.length) return []
    const grown = (one: Rect): Rect => [one[0] - 3, one[1] + 3, one[2] - 3, one[3] + 3]
    return [{ spec, roof, side: lie.side, flat: lie.flat, wide: lie.wide, long: lie.long, spots, cells, covered: spots.length === spec.rows * spec.columns ? [grown(boxOf(cells.flatMap(cornersOf)))] : cells.map(grown) }]
  })
}
const REACH = 90
export function snapField(house: Pick<House, "roofs" | "panels">, holes: readonly Rect[], field: Omit<PanelField, "id">, own?: string): Omit<PanelField, "id"> {
  const laid = (one: Omit<PanelField, "id">) => laidOf({ roofs: house.roofs, panels: [{ ...one, id: "draft" }] }, holes)[0]
  const free = laid(field)
  if (!free) return field
  const others = laidOf({ roofs: house.roofs, panels: house.panels?.filter(({ id }) => id !== own) }, holes).filter(({ roof }) => roof.id === field.roof)
  const box = boxOf(free.cells.flatMap(cornersOf))
  const near = others.filter(({ side, flat }) => flat || side === free.side).flatMap((one) => one.cells.map((cell) => ({ one, gap: Math.hypot(Math.max(cell[0] - box[1], box[0] - cell[1], 0), Math.max(cell[2] - box[3], box[2] - cell[3], 0)) }))).sort((a, b) => a.gap - b.gap)[0]
  if (!near || near.gap > REACH) return field
  const { one: { spec, spots, side, wide } } = near
  const like = { ...field, turned: spec.turned, face: spec.face }
  if (own && (!!field.turned !== !!spec.turned || free.side !== side)) return field
  const step = lieOf(free.roof, spec.at, spec.turned, spec.face)!.step
  const k = OUT[side][0] ? 1 : 0
  const pitch = [wide + PANEL.gap, step] as const
  const sign = OUT[side][1 - k]!
  const first = [field.at[k]! - ((field.columns - 1) / 2) * pitch[0], field.at[1 - k]! - sign * ((field.rows - 1) / 2) * pitch[1]] as const
  const from = [spots[0]![k]!, spots[0]![1 - k]!] as const
  const [i, j] = [Math.round((first[0] - from[0]) / pitch[0]), Math.round((first[1] - from[1]) / pitch[1])]
  const best = [-2, -1, 0, 1, 2].flatMap((a) => [-2, -1, 0, 1, 2].map((b) => {
    const [along, down] = [from[0] + (i + a) * pitch[0] + ((field.columns - 1) / 2) * pitch[0], from[1] + (j + b) * pitch[1] + sign * ((field.rows - 1) / 2) * pitch[1]]
    const at: Point = k ? [down, along] : [along, down]
    return { at: at.map((one) => Math.round(one * 10) / 10) as unknown as Point, far: Math.hypot(at[0] - field.at[0], at[1] - field.at[1]) }
  })).sort((a, b) => a.far - b.far).find(({ at }) => {
    const there = laid({ ...like, at })
    return there && there.side === side && there.cells.length >= Math.min(free.cells.length, field.columns * field.rows) && !there.cells.some((cell) => others.some(({ cells }) => cells.some(([a, b, c, d]) => a < cell[1] - 1 && b > cell[0] + 1 && c < cell[3] - 1 && d > cell[2] + 1)))
  })
  return best ? { ...like, at: best.at } : field
}
export function fieldIn(roof: RoofArea, [x0, x1, z0, z1]: Rect): Omit<PanelField, "id"> | null {
  const at: Point = [Math.round((x0 + x1) / 2), Math.round((z0 + z1) / 2)]
  const lie = lieOf(roof, at)
  if (!lie) return null
  const [along, down] = OUT[lie.side][0] ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0]
  return { roof: roof.id, at, columns: Math.max(1, Math.floor((along + PANEL.gap) / (lie.wide + PANEL.gap))), rows: Math.max(1, Math.floor((down + lie.step - lie.run) / lie.step)) }
}

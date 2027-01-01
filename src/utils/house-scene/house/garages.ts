import type { GarageSpec, Point } from "./format"

export const GARAGE_HEIGHT = 262
export const ROOF_HEIGHT = 34
export const GABLE = 0.62
const LEAST = 230
export const mostDoors = ({ size }: Pick<GarageSpec, "size">) => Math.max(1, Math.min(4, Math.floor(size[0] / LEAST)))
const countOf = (one: GarageSpec) => Math.min(1 + (one.more?.length ?? 0), mostDoors(one))
export const widestDoor = (one: GarageSpec) => (countOf(one) === 1 ? one.size[0] - 40 : Math.floor(one.size[0] / countOf(one)) - 30)
export const doorWide = (one: GarageSpec) => Math.min(one.door ?? (one.size[0] > 520 && countOf(one) === 1 ? 480 : 250), widestDoor(one))
export const doorKey = (id: string, index: number) => `${id}:${index}`
export const doorsOf = (one: GarageSpec) => {
  const [count, wide] = [countOf(one), doorWide(one)]
  return Array.from({ length: count }, (_, i) => ({ key: doorKey(one.id, i), x: (i - (count - 1) / 2) * (one.size[0] / count), wide, button: i ? one.more![i - 1]!.button : one.button }))
}
export const fromGarage = ({ at, turn = 0 }: Pick<GarageSpec, "at" | "turn">, x: number, z: number): Point => {
  const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
  return [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]
}
export const cornersOf = (one: Pick<GarageSpec, "at" | "size" | "turn">): Point[] => {
  const [w, d] = [one.size[0] / 2, one.size[1] / 2]
  return ([[-w, -d], [w, -d], [w, d], [-w, d]] as const).map(([x, z]) => fromGarage(one, x, z))
}
export const inGarage = ({ at, size, turn = 0 }: Pick<GarageSpec, "at" | "size" | "turn">, [x, z]: Point, more = 0) => {
  const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
  const [dx, dz] = [x - at[0], z - at[1]]
  return Math.abs(dx * cos - dz * sin) < size[0] / 2 + more && Math.abs(dx * sin + dz * cos) < size[1] / 2 + more
}

import type { ButtonSpec, CameraSpec, House, Point, SightSpec } from "./format"
import { has, rectOf } from "./outline"

const SAME_CAMERA = 150
const STEP = 3
const radians = (degrees: number) => degrees * Math.PI / 180

export const watches = ({ sight, kind, entity, does }: ButtonSpec): boolean => !!sight && !does && (kind ? kind === "camera" : !!entity?.startsWith("camera."))

/** Model kamery na domu, przy którym stoi ten przycisk. */
export function cameraBy(house: Pick<House, "outside">, { level, at: [x, , z] }: Pick<ButtonSpec, "level" | "at">): CameraSpec | undefined {
  if (level !== "ground") return
  const away = ({ button }: CameraSpec) => Math.hypot(button[0] - x, button[2] - z)
  const near = [...house.outside.cameras ?? []].sort((a, b) => away(a) - away(b))[0]
  return near && away(near) < SAME_CAMERA ? near : undefined
}

/** Od czego zacząć: model bez `look` widzi dookoła, a zwykły patrzy tam, gdzie jest zwrócony. */
export function firstSight(house: Pick<House, "outside">, button: Pick<ButtonSpec, "level" | "at">, round?: boolean): SightSpec {
  const model = cameraBy(house, button)
  const turn = model?.look ? Math.round(Math.atan2(model.look[0] - model.at[0], model.look[1] - model.at[2]) * 180 / Math.PI + 360) % 360 : 0
  return (round ?? (!!model && !model.look)) ? { turn, angle: 360, reach: 800 } : { turn, angle: 100, reach: 1000 }
}

export function eyeOf(house: Pick<House, "outside">, button: Pick<ButtonSpec, "level" | "at">): Point {
  const model = cameraBy(house, button)
  return model ? [model.at[0], model.at[2]] : [button.at[0], button.at[2]]
}

/** Jak daleko od `eye` promień wchodzi w prostokąt; Infinity, gdy go mija. */
function hits([x, z]: Point, [dx, dz]: Point, [x0, x1, z0, z1]: readonly [number, number, number, number]) {
  let [enter, leave] = [0, Infinity]
  for (const [from, by, low, high] of [[x, dx, x0, x1], [z, dz, z0, z1]] as const) {
    if (Math.abs(by) < 1e-9) {
      if (from <= low || from >= high) return Infinity
      continue
    }
    const [a, b] = [(low - from) / by, (high - from) / by]
    enter = Math.max(enter, Math.min(a, b))
    leave = Math.min(leave, Math.max(a, b))
  }
  return enter < leave ? enter : Infinity
}

/** Co kamera widzi na planie: końce promieni po kolei. Ściany tego piętra zasłaniają, poza tą, w której wisi kamera. */
export function sightRays(house: Pick<House, "outside" | "levels">, button: ButtonSpec) {
  const eye = eyeOf(house, button)
  const { turn, angle, reach } = button.sight!
  const walls = (house.levels.find(({ id }) => id === button.level)?.walls ?? []).map(rectOf).filter((rect) => !has(rect, ...eye))
  const count = Math.max(Math.ceil(angle / STEP), 2)
  const ends = Array.from({ length: count + 1 }, (_, i): Point => {
    const way = radians(turn - angle / 2 + (angle * i) / count)
    const to: Point = [Math.sin(way), Math.cos(way)]
    const far = Math.min(reach, ...walls.map((rect) => hits(eye, to, rect)))
    return [eye[0] + to[0] * far, eye[1] + to[1] * far]
  })
  return { eye, ends, round: angle >= 360 }
}

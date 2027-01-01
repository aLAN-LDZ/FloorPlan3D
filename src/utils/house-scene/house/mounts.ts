import type { House, Mount, Mounted, Point } from "./format"
import { fromGarage, inGarage } from "./garages"
import { has, rectOf } from "./outline"

const HALF: Record<Mounted, number> = { heatPump: 55, powerBox: 40, wallbox: 20, water: 20 }
export const MOUNTED = Object.keys(HALF) as Mounted[]
const STEP = 5
const GAP = 5
const OUT = 12

interface Face { from: Point; turn: number; long: number; holes: (readonly [number, number])[] }

const groundOf = (house: House) => house.levels.find(({ id }) => id === "ground")
export const onMount = ({ at, turn }: Mount, along: number, out: number): Point => fromGarage({ at, turn }, along, out)

export function mountOf({ levels, equipment }: Pick<House, "levels" | "equipment">, key: Mounted): Mount {
  const own = equipment.mounts?.[key]
  if (own) return own
  if (key === "wallbox" || key === "water") return { at: equipment[key], turn: 0 }
  return { at: [Math.max(...(levels.find(({ id }) => id === "ground")?.walls ?? []).map((one) => rectOf(one)[1])), equipment[key]], turn: 90 }
}

function facesOf(house: House): Face[] {
  const ground = groundOf(house)
  const walls = (ground?.walls ?? []).flatMap((wall): Face[] => {
    const [x0, x1, z0, z1] = rectOf(wall)
    const flat = wall.from[1] === wall.to[1]
    const k = flat ? 0 : 1
    const way = Math.sign(wall.to[k] - wall.from[k]) || 1
    const holes = ground!.openings.filter((one) => one.wall === wall.id).map(({ at, width }) => [wall.from[k] + way * at, wall.from[k] + way * (at + width)].sort((a, b) => a - b) as [number, number])
    const ahead = (from: number) => holes.map(([a, b]) => [a - from, b - from] as const)
    const back = (from: number) => holes.map(([a, b]) => [from - b, from - a] as const)
    return flat
      ? [{ from: [x0, z1], turn: 0, long: x1 - x0, holes: ahead(x0) }, { from: [x1, z0], turn: 180, long: x1 - x0, holes: back(x1) }]
      : [{ from: [x1, z1], turn: 90, long: z1 - z0, holes: back(z1) }, { from: [x0, z0], turn: 270, long: z1 - z0, holes: ahead(z0) }]
  })
  const garages = house.kind === "apartment" ? [] : (house.outside.garages ?? []).flatMap((one): Face[] => {
    const [w, d] = [one.size[0] / 2, one.size[1] / 2]
    return ([[w, d, 90, d], [w, -d, 180, w], [-w, -d, 270, d]] as const).map(([x, z, turn, half]) => ({ from: fromGarage(one, x, z), turn: ((one.turn ?? 0) + turn) % 360, long: half * 2, holes: [] }))
  })
  return [...walls, ...garages]
}

export function mountAt(house: House, key: Mounted, point: Point): Mount | null {
  const half = HALF[key]
  const ground = groundOf(house)
  const solid = [...(ground?.walls ?? []).map(rectOf), ...(ground?.rooms ?? []).flatMap(({ inside }) => inside)]
  const garages = house.kind === "apartment" ? [] : house.outside.garages ?? []
  const others = MOUNTED.filter((one) => one !== key && (!house.devices || house.devices.includes(one))).map((one) => ({ ...mountOf(house, one), half: HALF[one] }))
  const free = (mount: Mount) => [-half + 2, 0, half - 2].every((along) => {
    const [x, z] = onMount(mount, along, OUT)
    return !solid.some((rect) => has(rect, x, z)) && !garages.some((one) => inGarage(one, [x, z]))
  }) && others.every((one) => {
    if (one.turn !== mount.turn) return true
    const [x, z] = [one.at[0] - mount.at[0], one.at[1] - mount.at[1]]
    const [sin, cos] = [Math.sin((mount.turn * Math.PI) / 180), Math.cos((mount.turn * Math.PI) / 180)]
    return Math.abs(x * sin + z * cos) > 30 || Math.abs(x * cos - z * sin) >= half + one.half
  })
  let best: Mount | null = null
  let least = Infinity
  for (const { from, turn, long, holes } of facesOf(house)) {
    if (long < half * 2) continue
    const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
    const near = Math.min(Math.max((point[0] - from[0]) * cos - (point[1] - from[1]) * sin, half), long - half)
    for (let i = 0; i <= (long / STEP) * 2; i++) {
      const s = near + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * STEP
      if (s < half || s > long - half) continue
      const at = fromGarage({ at: from, turn }, s, 0)
      const away = Math.hypot(at[0] - point[0], at[1] - point[1])
      if (away >= least) continue
      if (holes.some(([a, b]) => s > a - half - GAP && s < b + half + GAP) || !free({ at, turn })) continue
      best = { at: [Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10], turn }
      least = away
    }
  }
  return best
}

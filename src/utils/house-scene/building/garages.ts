import * as THREE from "three"
import { fuse } from "../fuse"
import type { GarageSpec } from "../house/format"
import { doorsOf, GABLE, GARAGE_HEIGHT, ROOF_HEIGHT } from "../house/garages"
import { mat, mesh, type Stage } from "../stage"
import type { SeasonLook } from "../world/season"
import { CM, HOUSE, wx, wz } from "./plan"
import { worldUV } from "./solids"

const SECONDS = 12
const DOOR_HIGH = 215
const THICK = 24
const SEGMENTS = 5
const RADIUS = 30
const FLOOR = 12

export const GARAGES = HOUSE.kind === "apartment" ? [] : HOUSE.outside.garages ?? []
export type Garages = ReturnType<typeof createGarages>
export function createGarages(stage: Stage, parts: { season: SeasonLook }) {
  const all = GARAGES.flatMap((one) => createGarage(stage, parts, one))
  return {
    moveGarages: (dt: number, needed: (id: string) => boolean, leap = false) => all.forEach((one) => one.move(dt, needed(one.key), leap)),
    doorsLook: () => all.reduce((sum, { at }, i) => sum + at.open * (1 + i * 0.37), 0),
    opening: () => all.some(({ at }) => at.riding),
    openAt: (key: string) => all.find((one) => one.key === key)?.at.open ?? 1,
    doorParts: all.map(({ door }) => door),
  }
}
function createGarage(stage: Stage, { season: { snowy, snowMaterial } }: { season: SeasonLook }, spec: GarageSpec) {
  const { spread, shared, options, plasterBump, texture } = stage
  const [x, z] = [wx(spec.at[0]), wz(spec.at[1])]
  const garage = new THREE.Group()
  garage.position.set(x, 0, z)
  garage.rotation.y = ((spec.turn ?? 0) * Math.PI) / 180
  spread.patchAt(x, z).add(garage)
  const [w, d] = spec.size
  const [doors, front, high] = [doorsOf(spec), d / 2, GARAGE_HEIGHT]
  const still = new THREE.Group()
  garage.add(still)
  const tileBump = texture(256, [1, 1], (g, s) => {
    for (let i = 0; i < 4; i++) {
      const shade = g.createLinearGradient(0, (i * s) / 4, 0, ((i + 1) * s) / 4)
      shade.addColorStop(0, "#fff")
      shade.addColorStop(1, "#777")
      g.fillStyle = shade
      g.fillRect(0, (i * s) / 4, s, s / 4)
      g.fillStyle = "#000"
      g.fillRect(0, (i * s) / 4, s, 5)
      for (let k = 0; k < 4; k++) g.fillRect(((k + (i % 2) / 2) * s) / 4, (i * s) / 4, 3, s / 4)
    }
  }, false)
  const colour = (value: string | undefined, usual: number) => (value ? new THREE.Color(value).getHex() : usual)
  const plaster = mat(colour(spec.wall, 0xf4f2ee), { roughness: 0.95, bumpMap: plasterBump, bumpScale: 1.2, side: THREE.DoubleSide })
  const roofing = mat(colour(spec.color, 0x24282d), { roughness: 0.8, bumpMap: tileBump, bumpScale: 1.6 })
  const trim = mat(colour(spec.color, 0x20262e), { metalness: 0.2, roughness: 0.5 })
  const concrete = mat(0x9b9fa3, { roughness: 0.95, bumpMap: plasterBump, bumpScale: 1.5 })
  const put = (material: THREE.Material, tile: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    mesh(worldUV(new THREE.BoxGeometry((x1 - x0) * CM, (y1 - y0) * CM, (z1 - z0) * CM).translate(((x0 + x1) / 2) * CM, ((y0 + y1) / 2) * CM, ((z0 + z1) / 2) * CM), tile), material, still)
  put(concrete, 200, -w / 2 - 6, w / 2 + 6, 0, FLOOR, -front - 6, front + 6)
  for (const side of [-1, 1]) {
    const outer = (side * w) / 2
    put(plaster, 300, Math.min(outer, outer - side * THICK), Math.max(outer, outer - side * THICK), FLOOR, high, -front, front)
  }
  put(plaster, 300, -w / 2 + THICK, w / 2 - THICK, FLOOR, high, -front, -front + THICK)
  const edges = [-w / 2 + THICK, ...doors.flatMap(({ x: middle, wide }) => [middle - wide / 2, middle + wide / 2]), w / 2 - THICK]
  for (let i = 0; i < edges.length; i += 2) if (edges[i + 1]! > edges[i]!) put(plaster, 300, edges[i]!, edges[i + 1]!, FLOOR, high, front - THICK, front)
  for (const { x: middle, wide } of doors) put(plaster, 300, middle - wide / 2, middle + wide / 2, DOOR_HIGH + FLOOR, high, front - THICK, front)
  const frame = mat(0x20262e, { metalness: 0.4, roughness: 0.45 })
  for (const { x: middle, wide } of doors) {
    for (const [from, to] of [[-wide / 2 - 5, -wide / 2], [wide / 2, wide / 2 + 5]] as const) put(frame, 100, middle + from, middle + to, FLOOR, DOOR_HIGH + FLOOR + 5, front - 2, front + 3)
    put(frame, 100, middle - wide / 2, middle + wide / 2, DOOR_HIGH + FLOOR, DOOR_HIGH + FLOOR + 5, front - 2, front + 3)
  }
  if (spec.roof === "gable") {
    const [out, rise, thick] = [28, (w / 2) * GABLE, 14]
    const gable = new THREE.Shape([[-w / 2, high], [w / 2, high], [0, high + rise]].map(([a, b]) => new THREE.Vector2(a! * CM, b! * CM)))
    mesh(worldUV(new THREE.ExtrudeGeometry(gable, { depth: d * CM, bevelEnabled: false }).translate(0, 0, -front * CM), 300), plaster, still)
    const low = high - out * GABLE
    for (const side of [-1, 1]) {
      const sheet = (from: number, to: number, more: number) => {
        const shape = new THREE.Shape([[side * (w / 2 + out + more), low + from - more * GABLE], [0, high + rise + from], [0, high + rise + to], [side * (w / 2 + out + more), low + to - more * GABLE]].map(([a, b]) => new THREE.Vector2(a! * CM, b! * CM)))
        return worldUV(new THREE.ExtrudeGeometry(shape, { depth: (d + 2 * out + 2 * more) * CM, bevelEnabled: false }).translate(0, 0, (-front - out - more) * CM), 132)
      }
      mesh(sheet(0, thick, 0), roofing, still)
      if (snowy) mesh(sheet(thick, thick + 9, -5), snowMaterial, still)
    }
  } else {
    put(trim, 200, -w / 2 - 10, w / 2 + 10, high, high + ROOF_HEIGHT, -front - 10, front + 10)
    if (snowy) put(snowMaterial, 200, -w / 2 - 2, w / 2 + 2, high + ROOF_HEIGHT, high + ROOF_HEIGHT + 9, -front - 2, front + 2)
  }
  fuse(still)

  return doors.map((one) => createDoor(garage, front, one, { shared, options }))
}
function createDoor(garage: THREE.Group, front: number, { key, x, wide, button }: ReturnType<typeof doorsOf>[number], { shared, options }: Pick<Stage, "shared" | "options">) {
  const door = new THREE.Group()
  door.position.x = x * CM
  garage.add(door)
  const [skin, groove] = [mat(0x343a42, { metalness: 0.35, roughness: 0.5 }), mat(0x1a1e23, { roughness: 0.7 })]
  const [track, bend, tall] = [front - THICK + 4, DOOR_HIGH - 2, (DOOR_HIGH + 4) / SEGMENTS]
  const segments = Array.from({ length: SEGMENTS }, () => {
    const segment = new THREE.Group()
    door.add(segment)
    const part = (height: number, depth: number, y: number, material: THREE.Material) => mesh(new THREE.BoxGeometry((wide + 6) * CM, height * CM, depth * CM).translate(0, y * CM, 0), material, segment)
    part(tall, 3, tall / 2, groove)
    for (const half of [0, 1]) part(tall / 2 - 1.4, 4.6, ((half + 0.5) * tall) / 2, skin)
    fuse(segment)
    return segment
  })
  const onTrack = (s: number): [number, number] => {
    if (s < bend) return [FLOOR + s, track]
    const turn = (s - bend) / RADIUS
    if (turn < Math.PI / 2) return [FLOOR + bend + RADIUS * Math.sin(turn), track - RADIUS * (1 - Math.cos(turn))]
    return [FLOOR + bend + RADIUS, track - RADIUS - (s - bend - (RADIUS * Math.PI) / 2)]
  }
  const at = { open: 0, fresh: true, riding: false }
  let shown = -1
  function show() {
    if (Math.abs(at.open - shown) < 1e-4) return
    shown = at.open
    segments.forEach((segment, i) => {
      const from = at.open * tall * SEGMENTS + i * tall
      const [[h0, z0], [h1, z1]] = [onTrack(from), onTrack(from + tall)]
      segment.position.set(0, h0 * CM, z0 * CM)
      segment.rotation.x = Math.atan2(z1 - z0, h1 - h0)
    })
  }
  show()
  function move(dt: number, needed: boolean, leap: boolean) {
    const state = button ? shared.state.gates?.[button] : undefined
    let goal = state?.available ? (state.moving ? Number(state.moving === "opening") : state.level ?? Number(state.on)) : state ? at.open : 0
    if (needed) goal = 1
    const step = leap || options.reducedMotion || (at.fresh && !needed) ? 1 : dt / (needed ? SECONDS / 3 : SECONDS)
    at.riding = Math.abs(goal - at.open) > 1e-3
    at.open += THREE.MathUtils.clamp(goal - at.open, -step, step)
    if (!state || state.available) at.fresh = false
    show()
  }
  return { key, move, at, door }
}

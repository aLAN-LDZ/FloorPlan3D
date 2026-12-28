import * as THREE from "three"
import type { Point, RoofSide } from "../house/format"
import { boxOf, clip, cornersOf, type Roof, sizeOf, underOf, within } from "../house/roofs"
import { OUT, TILT } from "../house/panels"
import { mesh } from "../stage"
import { AREA, FIELDS, FLATS, PIECES, ROOFS, roofsOver, SKIN, type Skin, WALL_TOP, wx, wy, wz, type Level, type Rect } from "./plan"
import { minus, snug, type Solids } from "./solids"

type Look = { material: THREE.Material; tile?: number }
type Height = (x: number, z: number) => number
const TILE = 6

function shell(area: readonly Point[], low: Height, high: Height, { material, tile = 100 }: Look, parent: THREE.Object3D, lie?: { side: RoofSide; pitch: number }) {
  const ring = sizeOf(area) > 0 ? [...area].reverse() : [...area]
  const [at, uv]: [number[], number[]] = [[], []]
  const put = ([x, z]: Point, h: number, u: number, v: number) => { at.push(wx(x), wy(h), wz(z)); uv.push(u / tile, v / tile) }
  const flat = ([x, z]: Point): [number, number] => {
    if (!lie) return [x, z]
    return lie.side[0] === "x" ? [z, (x * (lie.side[1] === "-" ? 1 : -1)) / Math.cos(lie.pitch)] : [x, (z * (lie.side[1] === "-" ? 1 : -1)) / Math.cos(lie.pitch)]
  }
  for (let i = 1; i < ring.length - 1; i++) {
    for (const p of [ring[0]!, ring[i]!, ring[i + 1]!]) put(p, high(...p), ...flat(p))
    for (const p of [ring[0]!, ring[i + 1]!, ring[i]!]) put(p, low(...p), ...flat(p))
  }
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!
    const [ua, ub] = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? [a[0], b[0]] : [a[1], b[1]]
    const [la, ha, lb, hb] = [low(...a), high(...a), low(...b), high(...b)]
    for (const [p, h, u] of [[a, la, ua], [b, lb, ub], [b, hb, ub], [a, la, ua], [b, hb, ub], [a, ha, ua]] as const) put(p, h, u, h)
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  return mesh(geometry, material, parent)
}

export function createCapped(home: THREE.Object3D, { block }: Solids) {
  return (rect: Rect, low: number, high: number, look: Look, level: Level, roofs = roofsOver(level)): { rect: Rect; mesh: THREE.Mesh }[] => {
    const out: { rect: Rect; mesh: THREE.Mesh }[] = []
    const plain = (one: Rect) => { if (Number.isFinite(high) && high > low) out.push({ rect: one, mesh: block(snug(one), low, high, look) }) }
    let left = [rect]
    for (const roof of roofs) {
      const next: Rect[] = []
      for (const one of left) {
        const area = within(cornersOf(one), roof.over)
        if (!area.length) { next.push(one); continue }
        next.push(...minus(one, [roof.over]))
        const mine = boxOf(area)
        if (cornersOf(mine).every((p) => underOf(roof, ...p) >= high)) { plain(mine); continue }
        for (const slope of roof.slopes) {
          const part = within(slope.area, mine)
          const full = Number.isFinite(high) ? clip(part, (x, z) => slope.under(x, z) - high) : []
          const cut = clip(clip(part, (x, z) => high - slope.under(x, z)), (x, z) => slope.under(x, z) - low)
          if (full.length) shell(full, () => low, () => high, look, home)
          if (cut.length) shell(cut, () => low, slope.under, look, home)
        }
      }
      left = next
    }
    left.forEach(plain)
    return out
  }
}

export function createRoofs(home: THREE.Object3D, solids: Solids, looks: { skins: Record<Skin, Look>; trim: (color?: string) => Look; tiles: (color?: string) => Look }) {
  const capped = createCapped(home, solids)
  const holesOf = ({ spec }: Roof) => (spec.level === "ground" ? AREA.upper : [])
  const pieces = (area: Point[], holes: readonly Rect[]) => (holes.length ? minus(boxOf(area), holes).map((one) => within(area, one)).filter((one) => one.length > 2) : [area])
  for (const roof of ROOFS) {
    const { level } = roof.spec
    const tiles = looks.tiles(roof.spec.color)
    const trim = looks.trim(roof.spec.color)
    for (const { area, over, under, side } of roof.slopes) for (const part of pieces(area, holesOf(roof))) {
      shell(part, under, (x, z) => over(x, z) - TILE, looks.skins.plaster, home)
      shell(part, (x, z) => over(x, z) - TILE, over, tiles, home, { side, pitch: roof.pitch })
    }
    for (const [a, b] of roof.seams) {
      const [from, to] = [a, b].map(([x, z]) => new THREE.Vector3(wx(x), wy(Math.min(...roof.slopes.map(({ over }) => over(x, z)))), wz(z))) as [THREE.Vector3, THREE.Vector3]
      if (holesOf(roof).some(([x0, x1, z0, z1]) => [a, b].some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1))) continue
      const cap = mesh(new THREE.BoxGeometry(0.2, 0.06, from.distanceTo(to)), trim.material, home)
      cap.position.copy(from).add(to).multiplyScalar(0.5)
      cap.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(to, from, new THREE.Vector3(0, 1, 0)))
    }
    for (const { side } of roof.slopes) {
      const [x0, x1, z0, z1] = roof.reach
      const edge = ({ "x-": [x0 - 4, x0, z0, z1], "x+": [x1, x1 + 4, z0, z1], "z-": [x0, x1, z0 - 4, z0], "z+": [x0, x1, z1, z1 + 4] } as const)[side]
      for (const one of minus(edge, holesOf(roof))) solids.block(one, roof.low - 10, roof.low + 1, trim)
    }
    const [x0, x1, z0, z1] = roof.over
    const strips: Rect[] = [[x0, x1, z0, z0 + SKIN], [x0, x1, z1 - SKIN, z1], [x0, x0 + SKIN, z0 + SKIN, z1 - SKIN], [x1 - SKIN, x1, z0 + SKIN, z1 - SKIN]]
    const base = WALL_TOP[level]
    for (const strip of strips) {
      const own = PIECES[level].filter(({ skin }) => skin)
      for (const { rect, skin } of own) { const part = within(cornersOf(strip), rect); if (part.length) capped(boxOf(part), base, Infinity, looks.skins[skin!], level, [roof]) }
      for (const rest of minus(strip, own.map(({ rect }) => rect))) {
        if (AREA[level].some(([a, b, c, d]) => (rest[0] + rest[1]) / 2 > a && (rest[0] + rest[1]) / 2 < b && (rest[2] + rest[3]) / 2 > c && (rest[2] + rest[3]) / 2 < d)) capped(rest, base, Infinity, looks.skins.plaster, level, [roof])
      }
    }
  }
  const layFields = (parts: { module: (wide: number, long: number) => THREE.BufferGeometry; row: (geometries: THREE.BufferGeometry[], group: THREE.Group, size: readonly [wide: number, long: number]) => void; rack: (group: THREE.Group, wide: number, long: number, back: number) => void }) => {
    return FIELDS.flatMap(({ roof: { id }, side, flat, spots, wide, long }) => {
      const roof = ROOFS.find(({ spec }) => spec.id === id)
      const over = roof?.slopes.find((one) => one.side === side)?.over
      const top = FLATS.find((one) => one.id === id)?.top
      if (flat ? top === undefined : !over) return []
      const group = new THREE.Group()
      home.add(group)
      const [dx, dz] = OUT[side]
      const pitch = flat ? TILT : roof!.pitch
      const [sin, cos] = [Math.sin(pitch), Math.cos(pitch)]
      const [down, out] = [new THREE.Vector3(dx * cos, -sin, dz * cos), new THREE.Vector3(dx * sin, cos, dz * sin)]
      group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(down, out, down.clone().cross(out)))
      const at = (p: Point) => new THREE.Vector3(wx(p[0]), wy(flat ? top! + 9 + (long * sin) / 2 : over!(...p)), wz(p[1]))
      group.position.copy(at(spots[0]!))
      const back = group.quaternion.clone().invert()
      const placed = spots.map((p) => at(p).sub(group.position).applyQuaternion(back))
      parts.row(placed.map(({ x, y, z }) => parts.module(wide, long).translate(x, y, z)), group, [wide, long])
      const racks = flat ? spots.map((p) => {
        const rack = new THREE.Group()
        rack.position.set(wx(p[0]), wy(top!), wz(p[1]))
        rack.rotation.y = Math.atan2(dx, dz)
        home.add(rack)
        parts.rack(rack, wide, long * cos, long * sin)
        return rack
      }) : []
      return [group, ...racks]
    })
  }
  const snowOn = (look: Look) => {
    for (const roof of ROOFS) for (const { area, over, side } of roof.slopes) {
      const covered = FIELDS.filter((one) => one.roof.id === roof.spec.id && one.side === side).flatMap((one) => one.covered)
      for (const part of pieces(area, [...holesOf(roof), ...covered])) shell(part, over, (x, z) => over(x, z) + 9, look, home)
    }
  }
  return { layFields, snowOn }
}

import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import items from "#library"
import { toneOf, type Item, type LookSpec, type PartSpec, type Triple } from "../house/item"
import { mat, mesh, type Stage } from "../stage"
import type { createFinishes } from "./finishes"
import type { Surface } from "./interior"
import { CM, CUT, ITEM, ITEMS, KITCHEN_ITEMS, roomOf, wx, wy, wz, yardAt, type Level, type Rect } from "./plan"
import { bush, carved, cushion, drapery, fronds, lathe, outlined, tube } from "./shapes"
import { worldUV } from "./solids"

export const LIBRARY: Record<string, Item> = { ...(items as unknown as Record<string, Item>), ...KITCHEN_ITEMS }

export interface Solid { id: string; room: string; shape: THREE.BufferGeometry; boxes: THREE.Box3[]; place: THREE.Matrix4 }
export interface Live { room: string; place: THREE.Matrix4; at: Triple; size: Triple; round?: boolean }

const scaled = ([x, h, z]: Triple) => [x * CM, h * CM, z * CM] as const
function shapeOf(part: PartSpec): THREE.BufferGeometry {
  switch (part.shape) {
    case "box": return new THREE.BoxGeometry(...scaled(part.size))
    case "soft": return cushion(...(part.size as [number, number, number]), { round: part.round, puff: part.puff, pinch: part.pinch, fine: part.fine })
    case "sphere": return new THREE.SphereGeometry(part.radius * CM, 14, 10)
    case "ring": return new THREE.TorusGeometry(part.radius * CM, part.thick * CM, 8, 32)
    case "lathe": return part.wobble ? carved(part.profile, part.sides, part.wobble) : lathe(part.profile, part.sides)
    case "plate": return outlined(part.outline, part.height, part.edge, part.taper)
    case "pipe": return tube(part.points, part.radius, { steps: part.steps, sides: part.sides, closed: part.closed, tight: part.tight })
    case "cylinder": {
      const geometry = new THREE.CylinderGeometry(part.radius * CM, (part.foot ?? part.radius) * CM, part.height * CM, part.sides ?? 24)
      return part.axis === "x" ? geometry.rotateZ(Math.PI / 2) : part.axis === "z" ? geometry.rotateX(Math.PI / 2) : geometry
    }
    case "picture": {
      const [w, h, bend = 0] = [part.size[0] * CM, part.size[1] * CM, part.bend]
      const geometry = new THREE.PlaneGeometry(w, h, bend ? 14 : 1, 1)
      if (!bend) return geometry
      const at = geometry.getAttribute("position")
      for (let i = 0; i < at.count; i++) at.setZ(i, (at.getX(i) / w) ** 2 * 4 * bend * CM)
      geometry.computeVertexNormals()
      return geometry
    }
    case "drape": return drapery(part.size[0], part.size[1], part.seed)
    case "plant": return new THREE.BufferGeometry()
  }
}

const TOUCH = 5
function solidOf(groups: THREE.Group[], item: Item) {
  const meshes = groups.flatMap((group) => group.children).filter((one): one is THREE.Mesh => one instanceof THREE.Mesh)
  const standing = meshes.filter(({ material }) => (material as THREE.Material).userData.whole)
  const shapes = (standing.length ? standing : meshes).map((one) => {
    one.updateMatrix()
    const plain = one.geometry.index ? one.geometry.toNonIndexed() : one.geometry
    return new THREE.BufferGeometry().setAttribute("position", plain.getAttribute("position").clone()).applyMatrix4(one.matrix)
  })
  const live = item.parts.flatMap((part) => (part.shape === "mirror" || part.shape === "fire" || part.shape === "screen" ? [new THREE.BoxGeometry(...scaled(part.size)).toNonIndexed().translate(...scaled(part.at))] : []))
  for (const one of live) for (const name of ["normal", "uv"]) one.deleteAttribute(name)
  const all = [...shapes, ...live]
  const boxes = all.map((one) => { one.computeBoundingBox(); return one.boundingBox!.clone().expandByScalar(TOUCH * CM) })
  return { shape: mergeGeometries(all) ?? new THREE.BufferGeometry(), boxes }
}

export function placeItems({ parent, trifles, yard, patchAt, surface: indoors, finishes }: { patchAt: Stage["spread"]["patchAt"]; yard: THREE.Object3D; parent: THREE.Object3D; trifles: THREE.Object3D; surface: Surface; finishes: ReturnType<typeof createFinishes> }) {
  const materials = new Map<string, THREE.Material>()
  const materialOf = (look: LookSpec, whole: boolean, outside: boolean) => {
    const surface: Surface = outside ? mat : indoors
    const { tile: _, ...rest } = look
    const key = JSON.stringify(rest) + whole + outside
    let one = materials.get(key)
    if (!one) {
      one = surface(new THREE.Color(look.color).getHex(), {
        roughness: look.rough ?? 0.75, metalness: look.metal ?? 0, clearcoat: look.gloss ?? 0,
        ...(look.map ? { map: finishes[look.map] } : {}), ...(look.bump ? { bumpMap: finishes[look.bump], bumpScale: look.relief ?? 1 } : {}), ...(look.thin ? { side: THREE.DoubleSide } : {}),
      })
      one.userData.whole = whole
      materials.set(key, one)
    }
    return one
  }
  const pane = new THREE.MeshPhysicalMaterial({ color: 0x1a1c1e, transparent: true, opacity: 0.24, roughness: 0.04, clearcoat: 1, depthWrite: false })
  pane.userData.whole = true
  const glows = new Map<string, Record<"whole" | "built", THREE.MeshPhysicalMaterial>>()
  const glowOf = (room: string, built: boolean) => {
    if (!glows.has(room)) {
      const [whole, cut] = [0, 1].map(() => mat(0xbdb8ae, { emissive: 0xffd2a0, emissiveIntensity: 0, roughness: 0.5 }))
      whole!.userData.whole = true
      glows.set(room, { whole: whole!, built: cut! })
    }
    return glows.get(room)![built ? "built" : "whole"]
  }
  const mirrors: Live[] = []
  const fires: Live[] = []
  const screens: Live[] = []
  const touchables: Solid[] = []
  const sections: Record<Level, { rect: Rect; color: number }[]> = { ground: [], upper: [] }

  for (const { id: own, item: id, room, at: [x, z], turn = 0, entities } of ITEMS) {
    const item = LIBRARY[id]
    if (!item) { console.warn(`FloorPlan3D: nie ma przedmiotu „${id}”`); continue }
    const { level = "ground", base = 0 } = roomOf(room) ?? {}
    const place = () => {
      const group = new THREE.Group()
      group.position.set(wx(x), room ? wy(base) : yardAt(x, z), wz(z))
      group.rotation.y = (turn * Math.PI) / 180
      return group
    }
    const [whole, small] = [place(), place()]
    const outdoors = room ? yard : patchAt(wx(x), wz(z), yard)
    ;(room ? parent : outdoors).add(whole)
    ;(room ? trifles : outdoors).add(small)
    whole.updateMatrix()
    for (const part of item.parts) {
      if (part.shape === "mirror" || part.shape === "fire" || part.shape === "screen") {
        if (!room) continue
        const live = { room, place: whole.matrix.clone(), at: part.at, size: part.size, round: part.shape === "mirror" && part.round }
        ;({ mirror: mirrors, fire: fires, screen: screens })[part.shape].push(live)
        continue
      }
      if (part.shape === "glass") {
        mesh(new THREE.BoxGeometry(...scaled(part.size)), pane, whole, ...scaled(part.at)).castShadow = false
        continue
      }
      const put = (geometry: THREE.BufferGeometry, name: string) => {
        const look = item.looks[name]
        if (!look) throw new Error(`Przedmiot ${id}: nie ma wyglądu „${name}”`)
        const one = mesh(look.tile ? worldUV(geometry, look.tile) : geometry, look.light ? glowOf(room, !!part.built) : materialOf(look, !room || !part.built, !room), part.detail ? small : whole, ...scaled(part.at))
        if (part.turn) one.rotation.set(...(part.turn.map(THREE.MathUtils.degToRad) as [number, number, number]))
        if (part.scale) one.scale.set(...part.scale)
      }
      if (part.shape === "plant") {
        const { leaves, stems } = (part.kind === "bush" ? bush : fronds)(part)
        put(leaves, part.look)
        put(stems, part.stem)
      } else put(shapeOf(part), part.look)
      if (!room || !part.built || part.shape !== "box" || part.turn) continue
      const [[w, high, d], [px, ph, pz]] = [part.size, part.at]
      if (base + ph - high / 2 >= CUT[level] || base + ph + high / 2 <= CUT[level]) continue
      const [cos, sin] = [Math.round(Math.cos((turn * Math.PI) / 180)), Math.round(Math.sin((turn * Math.PI) / 180))]
      const [cx, cz] = [x + px * cos + pz * sin, z - px * sin + pz * cos]
      const [hx, hz] = cos ? [w / 2, d / 2] : [d / 2, w / 2]
      sections[level].push({ rect: [cx - hx, cx + hx, cz - hz, cz + hz], color: new THREE.Color(toneOf(item.looks[part.look]!)).getHex() })
    }
    if (entities?.length || id === "recuperator") touchables.push({ id: ITEM + own, room, place: whole.matrix.clone(), ...solidOf([whole, small], item) })
  }
  return { mirrors, fires, screens, glows, sections, touchables }
}

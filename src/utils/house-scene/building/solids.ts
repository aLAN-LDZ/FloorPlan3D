import * as THREE from "three"
import { mesh } from "../stage"
import { CM, CUT, PITCH, ROOF, underAt, wx, wy, wz, type Rect } from "./plan"

export { CUT }

export function worldUV(geometry: THREE.BufferGeometry, tile: number) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry
  const [at, normal] = [flat.getAttribute("position"), flat.getAttribute("normal")]
  const uv = new Float32Array(at.count * 2)
  const scale = 1 / (tile * CM)
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
    const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))]
    const [u, v] = ny > 0.95 ? [x, z] : ny > 0.4 ? (nx > nz ? [z, x / Math.cos(PITCH)] : [x, z / Math.cos(PITCH)]) : nx > nz ? [z, y] : [x, y]
    uv.set([u * scale, v * scale], i * 2)
  }
  flat.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  return flat
}

export const snug = ([x0, x1, z0, z1]: Rect): Rect => [x0 - 0.15, x1 + 0.15, z0 - 0.15, z1 + 0.15]

export function tuckEnds(parts: readonly { mesh: THREE.Mesh; rect: Rect }[], hidden: THREE.Material) {
  for (const { mesh: one, rect: [x0, x1, z0, z1] } of parts) {
    const covered = ([a, b, c, d]: Rect, side: boolean) => parts.some(({ mesh: other, rect: [e, f, g, h] }) =>
      other !== one && e < b && f > a && g < d && h > c && (side ? g <= c && h >= d : e <= a && f >= b))
    const buried = [[0, [x1, x1 + 0.5, z0, z1]], [1, [x0 - 0.5, x0, z0, z1]], [4, [x0, x1, z1, z1 + 0.5]], [5, [x0, x1, z0 - 0.5, z0]]] as const
    const faces: number[] = buried.filter(([face, strip]) => covered([...strip], face < 2)).map(([face]) => face)
    if (!faces.length) continue
    const whole = one.geometry
    const pick = (keep: (face: number) => boolean) => {
      const part = new THREE.BufferGeometry()
      for (const name of ["position", "normal", "uv"] as const) {
        const { array, itemSize } = whole.getAttribute(name)
        part.setAttribute(name, new THREE.BufferAttribute(Float32Array.from(array).filter((_, i) => keep(Math.floor(i / itemSize / 6))), itemSize))
      }
      return part
    }
    const ends = one.clone()
    ends.geometry = pick((face) => faces.includes(face))
    ends.material = hidden
    one.geometry = pick((face) => !faces.includes(face))
    one.parent!.add(ends)
    whole.dispose()
  }
}

export { minus } from "../house/outline"

type Look = { material: THREE.Material; tile?: number; cap?: number }
export type Solids = ReturnType<typeof createSolids>
export function createSolids(parent: THREE.Object3D) {
  const sections: Record<keyof typeof CUT, { rect: Rect; color: number }[]> = { ground: [], upper: [] }
  const remember = (rect: Rect, low: number, high: number, color: number) => {
    for (const level of ["ground", "upper"] as const) {
      if (low < CUT[level] && high > CUT[level]) sections[level].push({ rect, color })
    }
  }
  const WALL_CAP = 0xc9c3b8

  const block = (rect: Rect, low: number, high: number, { material, tile = 100, cap = WALL_CAP }: Look, to = parent) => {
    const [x0, x1, z0, z1] = rect
    if (!material.userData.whole) remember(rect, low, high, cap)
    const geometry = new THREE.BoxGeometry((x1 - x0) * CM, (high - low) * CM, (z1 - z0) * CM)
      .translate((wx(x0) + wx(x1)) / 2, (wy(low) + wy(high)) / 2, (wz(z0) + wz(z1)) / 2)
    return mesh(worldUV(geometry, tile), material, to)
  }
  const prism = (outline: readonly (readonly [u: number, h: number])[], [from, to]: readonly [number, number], { material, tile = 100 }: Look, to_ = parent) => {
    const sideways = ROOF?.ridge === "x"
    const at = sideways ? wz : wx
    const points = outline.map(([u, h]) => new THREE.Vector2(at(u), wy(h)))
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: (to - from) * CM, bevelEnabled: false })
    if (sideways) geometry.rotateY(-Math.PI / 2).translate(wx(to), 0, 0)
    else geometry.translate(0, 0, wz(from))
    return mesh(worldUV(geometry, tile), material, to_)
  }
  const prismX = (outline: readonly (readonly [x: number, h: number])[], [from, to]: readonly [number, number], { material, tile = 100 }: Look, to_ = parent) => {
    const shape = new THREE.Shape(outline.map(([x, h]) => new THREE.Vector2(wx(x), wy(h))))
    return mesh(worldUV(new THREE.ExtrudeGeometry(shape, { depth: (to - from) * CM, bevelEnabled: false }).translate(0, 0, wz(from)), tile), material, to_)
  }
  const underRoof = (rect: Rect, low: number, look: Look, high = Infinity, spare = 0) => {
    if (!ROOF) return block(rect, low, Math.min(high, 1000), look)
    const sideways = ROOF.ridge === "x"
    const [u0, u1, w0, w1] = sideways ? [rect[2], rect[3], rect[0], rect[1]] : rect
    const top = (u: number) => Math.max(low, Math.min(underAt(u) - spare, high))
    const breaks = [u0, u1, ROOF.middle]
    for (const level of [high, low]) {
      if (level === Infinity) continue
      const half = (underAt(ROOF.middle) - level - spare) / Math.tan(PITCH)
      if (half > 0) breaks.push(ROOF.middle - half, ROOF.middle + half)
    }
    const us = [...new Set(breaks.filter((u) => u >= u0 && u <= u1))].sort((a, b) => a - b)
    if (!look.material.userData.whole) remember(rect, low, Math.min(top(u0), top(u1)), look.cap ?? WALL_CAP)
    return prism([[u0, low], [u1, low], ...us.reverse().map((u) => [u, top(u)] as const).filter(([, h]) => h > low)], [w0, w1], look)
  }
  const cylinder = (x: number, z: number, radius: number, low: number, high: number, { material }: Look, foot = radius) =>
    mesh(new THREE.CylinderGeometry(radius * CM, foot * CM, (high - low) * CM, 32), material, parent, wx(x), (wy(low) + wy(high)) / 2, wz(z))

  return { block, prism, prismX, underRoof, cylinder, sections }
}

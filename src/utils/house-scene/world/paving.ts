import * as THREE from "three"
import { LAND } from "../building/plan"
import { ISLAND_RADIUS, ISLAND_Z } from "../constants"
import { slab, type Shape } from "../house/paving"
import { mesh, type Stage } from "../stage"

const RIM = 0.1
const DISC: Shape = Array.from({ length: 72 }, (_, i) => { const angle = (i / 72) * Math.PI * 2; return [Math.sin(angle) * (ISLAND_RADIUS - RIM), ISLAND_Z + Math.cos(angle) * (ISLAND_RADIUS - RIM)] as const })
export const triangulate = (shape: Shape): Shape[] => THREE.ShapeUtils.triangulateShape(shape.map(([x, z]) => new THREE.Vector2(x, z)), []).map((all) => all.map((i) => shape[i]!))

export function layPaving({ world, spread }: Stage, shapes: readonly Shape[], material: THREE.Material, y: number, thick: number) {
  const build = (value: number) => {
    const [cx, cz] = spread.centre()
    const region = value && LAND ? LAND.outline(value).map(([x, z]) => { const far = Math.hypot(x - cx, z - cz) || 1; return [x - ((x - cx) / far) * RIM, z - ((z - cz) / far) * RIM] as const }) : DISC
    const positions = shapes.flatMap((shape) => slab(shape, region, triangulate))
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions.map((one, i) => (i % 3 === 1 ? one * thick : one)), 3))
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: (positions.length / 3) * 2 }, (_, i) => positions[Math.floor(i / 2) * 3 + (i % 2) * 2]!), 2))
    geometry.computeVertexNormals()
    return geometry
  }
  const one = mesh(build(0), material, world, 0, y, 0)
  if (LAND) spread.onMove((value) => {
    one.geometry.dispose()
    one.geometry = build(value)
  })
  return one
}

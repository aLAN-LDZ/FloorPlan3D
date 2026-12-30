import * as THREE from "three"
import { WASTE, WASTE_KINDS } from "~/utils/waste"
import { GATE_RADIUS, ISLAND_RADIUS, WICKET, gateZ } from "../constants"
import { fuse } from "../fuse"
import { GROUNDS, LAND } from "./plan"
import { box, mat, mesh, type Stage } from "../stage"

const [WIDE, HIGH, DEEP] = [0.25, 0.46, 0.27]
const GAP = 0.32
const BESIDE = WICKET[1] + 0.36
const FIRST = Math.min(GROUNDS.exits.flatMap(({ from, to, disc }) => [{ from, to }, ...(disc ? [disc] : [])]).concat({ from: GROUNDS.wicket[0], to: GROUNDS.wicket[1] }).filter(({ to }) => to > WICKET[1]).sort((a, b) => a.from - b.from).reduce((at, { from, to }) => (from < at + 5 * GAP && to > at - 0.3 ? to + 0.3 : at), BESIDE), ISLAND_RADIUS - 1.2 - 4 * GAP)
const SECONDS = 0.6

export type Bins = ReturnType<typeof createBins>
export function createBins({ spread, world, shared, options }: Stage) {
  const rubber = mat(0x111214, { roughness: 0.8 })
  const all = WASTE_KINDS.map((kind) => {
    const bin = new THREE.Group()
    const paint = mat(WASTE[kind].color, { roughness: 0.55 })
    const body = box(WIDE, HIGH, DEEP).clone()
    const at = body.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < at.count; i++) {
      const narrow = THREE.MathUtils.lerp(0.78, 1, at.getY(i) / HIGH + 0.5)
      at.setXYZ(i, at.getX(i) * narrow, at.getY(i), at.getZ(i) * narrow)
    }
    body.computeVertexNormals()
    mesh(body, paint, bin, 0, HIGH / 2 + 0.03, 0)
    mesh(box(WIDE + 0.03, 0.03, DEEP + 0.03), paint, bin, 0, HIGH + 0.03, 0.005)
    const lid = mesh(box(WIDE + 0.02, 0.04, DEEP + 0.03), paint, bin, 0, HIGH + 0.068, 0.005)
    lid.rotation.x = 0.07
    mesh(box(WIDE - 0.04, 0.025, 0.03), paint, bin, 0, HIGH + 0.045, -DEEP / 2 - 0.035)
    for (const side of [-1, 1]) mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 18).rotateZ(Math.PI / 2), rubber, bin, side * (WIDE / 2 - 0.02), 0.055, -DEEP / 2 + 0.01)
    fuse(bin)
    bin.visible = false
    world.add(bin)
    return { kind, bin, size: 0 }
  })

  let fresh = true
  function moveBins(dt: number) {
    const out = shared.state.waste ?? []
    const step = options.reducedMotion || fresh ? 1 : dt / SECONDS
    fresh = false
    for (const one of all) {
      const place = out.indexOf(one.kind)
      one.size += THREE.MathUtils.clamp(Number(place >= 0) - one.size, -step, step)
      one.bin.visible = one.size > 0.01
      if (place >= 0) {
        const x = FIRST + place * GAP
        const value = spread.uniform.value
        const flat = Math.asin(x / GATE_RADIUS)
        one.bin.position.set(x, 0, value ? spread.rimZ(x) - 0.14 : gateZ(x))
        one.bin.rotation.y = value ? THREE.MathUtils.lerp(flat, LAND?.frontAt(x)?.angle ?? flat, value) : flat
      }
      if (one.bin.visible) one.bin.scale.setScalar(one.size + Math.sin(one.size * Math.PI) * 0.15)
    }
  }
  const binsLook = () => all.reduce((sum, { bin, size }, i) => sum + (size ? size * 2 ** i + bin.position.x * 0.37 * (i + 1) : 0), 0)
  return { moveBins, binsLook }
}

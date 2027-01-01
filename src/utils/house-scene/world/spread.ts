import * as THREE from "three"
import { GROUNDS, LAND } from "../building/plan"
import { edgeZ, ISLAND_RADIUS, ISLAND_Z, WORLD_SCALE } from "../constants"

const SECONDS = 1.6
const SHARE = 0.18
export const LARGEST = LAND ? Math.min(ISLAND_RADIUS / LAND.radius, 1) : 1
const RIM = 0.1
export const GATE_IN = 0.24

type Aslant = { at: readonly [number, number]; angle: number }
type Span = readonly [from: number, to: number]
const shareOf = ([from, to]: Span, spread: number) => {
  const { clamp } = THREE.MathUtils
  return Math.min(from < 0 ? 1 : from > 1 ? 0 : clamp((spread * (1 + SHARE) - from) / SHARE, 0, 1), to > 1 ? 1 : 1 - clamp((spread * (1 + SHARE) - to) / SHARE, 0, 1))
}
const INSTANCED = `
float grown = min(landSpan.x < 0.0 ? 1.0 : clamp((uSpread * ${(1 + SHARE).toFixed(2)} - landSpan.x) / ${SHARE.toFixed(2)}, 0.0, 1.0), landSpan.y > 1.0 ? 1.0 : 1.0 - clamp((uSpread * ${(1 + SHARE).toFixed(2)} - landSpan.y) / ${SHARE.toFixed(2)}, 0.0, 1.0));
transformed *= grown;`

export type Spread = ReturnType<typeof createSpread>
export function createSpread(world: THREE.Group, wide: () => boolean, still: boolean, quick: boolean) {
  const uniform = { value: 0 }
  const patches: { patch: THREE.Group; x: number; z: number; span: Span }[] = []
  const listeners: ((spread: number) => void)[] = []
  let progress = 0
  let first = quick
  let outline: readonly (readonly [number, number])[] = []

  const spanOf = (x: number, z: number): Span => LAND?.spanOf(x, z) ?? [-1, 2]
  const shown = (x: number, z: number) => (LAND ? shareOf(spanOf(x, z), uniform.value) : 1)
  function patchAt(x: number, z: number, usual: THREE.Object3D = world): THREE.Object3D {
    const span = spanOf(x, z)
    if (span[0] < 0 && span[1] > 1) return usual
    const patch = new THREE.Group()
    world.add(patch)
    patches.push({ patch, x, z, span })
    settle(patches.at(-1)!)
    return patch
  }
  function settle({ patch, x, z, span }: (typeof patches)[number]) {
    const share = shareOf(span, uniform.value)
    patch.visible = share > 0.001
    const size = Math.max(share, 0.001)
    patch.scale.setScalar(size)
    patch.position.set(x * (1 - size), 0, z * (1 - size))
  }
  function whereIs(key: "septic" | "station") {
    const { disc, land } = GROUNDS.outposts[key]
    return [THREE.MathUtils.lerp(disc[0], land[0], uniform.value), THREE.MathUtils.lerp(disc[1], land[1], uniform.value)] as const
  }
  function outpost(key: "septic" | "station", group: THREE.Object3D) {
    world.add(group)
    const settle = () => { [group.position.x, group.position.z] = whereIs(key) }
    settle()
    listeners.push(settle)
  }
  const growing = (shader: { vertexShader: string; uniforms: Record<string, unknown> }) => {
    if (!LAND) return
    shader.uniforms.uSpread = uniform
    shader.vertexShader = `uniform float uSpread;\nattribute vec2 landSpan;\n${shader.vertexShader}`.replace("#include <project_vertex>", `${INSTANCED}\n#include <project_vertex>`)
  }
  function rimAt(x: number) {
    let best = -Infinity
    outline.forEach(([ax, az], i) => {
      const [bx, bz] = outline[(i + 1) % outline.length]!
      if ((x - ax) * (x - bx) <= 0 && Math.abs(bx - ax) > 1e-9) best = Math.max(best, az + ((bz - az) * (x - ax)) / (bx - ax))
    })
    return best === -Infinity ? null : best
  }
  function rimZ(x: number) {
    const rim = uniform.value ? rimAt(x) : null
    return rim === null ? edgeZ(x) : rim - RIM
  }
  function frontage(x: number, built: number, wider: number) {
    const before = Math.asin(THREE.MathUtils.clamp(built / (ISLAND_RADIUS - GATE_IN), -1, 1))
    const front = LAND?.frontAt(x)
    return { x, built, wider, before, z: ISLAND_Z + Math.cos(before) * (ISLAND_RADIUS - GATE_IN), end: front?.z ?? 0, after: front?.angle ?? before, present: !LAND || !!front }
  }
  const moved: { group: THREE.Group; at: ReturnType<typeof frontage>; aslant: Aslant | null }[] = []
  const [lean, turn, stretch, back] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]
  function frontGroup(x: number, built = x, wider = 1, aslant: Aslant | null = null) {
    const group = new THREE.Group()
    world.add(group)
    if (!LAND) return group
    group.matrixAutoUpdate = false
    moved.push({ group, at: frontage(x, built, wider), aslant })
    return group
  }
  function unbend(group: THREE.Group) {
    const own = moved.find((one) => one.group === group)
    if (!own) return
    const { before } = own.at
    const round = ISLAND_RADIUS - GATE_IN
    const [toGroup, toLocal, spot, flat] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()]
    const outOf = new THREE.Matrix4()
    const straight = (at: THREE.Vector3, to: THREE.Vector3) => {
      const angle = Math.atan2(at.x, at.z - ISLAND_Z)
      const [along, away] = [(angle - before) * round, Math.hypot(at.x, at.z - ISLAND_Z)]
      to.set(Math.sin(before) * away + Math.cos(before) * along, at.y, ISLAND_Z + Math.cos(before) * away - Math.sin(before) * along)
      return before - angle
    }
    group.updateWorldMatrix(true, true)
    outOf.copy(group.matrixWorld).invert()
    const upright = new THREE.Vector3(0, 1, 0)
    const steps: ((spread: number) => void)[] = []
    group.traverse((one) => {
      if (one instanceof THREE.Sprite) {
        const from = one.position.clone()
        const to = new THREE.Vector3()
        straight(from, to)
        steps.push((spread) => { one.position.lerpVectors(from, to, spread) })
      }
      if (!(one instanceof THREE.Mesh)) return
      const geometry: THREE.BufferGeometry = one.geometry = one.geometry.clone()
      toGroup.multiplyMatrices(outOf, one.matrixWorld)
      toLocal.copy(toGroup).invert()
      const [position, normal] = [geometry.getAttribute("position"), geometry.getAttribute("normal")] as [THREE.BufferAttribute, THREE.BufferAttribute]
      const bent = [position.array.slice(), normal.array.slice()] as const
      const ends = [position.array.slice(), normal.array.slice()] as const
      for (let i = 0; i < position.count; i++) {
        const turned = straight(spot.fromBufferAttribute(position, i).applyMatrix4(toGroup), flat)
        flat.applyMatrix4(toLocal).toArray(ends[0], i * 3)
        spot.fromBufferAttribute(normal, i).transformDirection(toGroup).applyAxisAngle(upright, turned).transformDirection(toLocal).toArray(ends[1], i * 3)
      }
      steps.push((spread) => [position, normal].forEach((attribute, k) => {
        for (let i = 0; i < attribute.array.length; i++) attribute.array[i] = bent[k]![i]! + (ends[k]![i]! - bent[k]![i]!) * spread
        attribute.needsUpdate = true
      }))
    })
    listeners.push((spread) => steps.forEach((step) => step(spread)))
  }
  function placeFront({ group, at, aslant }: (typeof moved)[number]) {
    const spread = uniform.value
    group.visible = at.present || !!aslant || spread < 0.5
    if (spread && aslant) {
      const { lerp } = THREE.MathUtils
      lean.makeTranslation(lerp(at.built, aslant.at[0], spread), 0, lerp(at.z, aslant.at[1], spread))
      turn.makeRotationY(lerp(at.before, aslant.angle, spread))
      stretch.makeScale(lerp(1, at.wider, spread), 1, 1)
      back.makeRotationY(-at.before).multiply(new THREE.Matrix4().makeTranslation(-at.built, 0, -at.z))
      group.matrix.copy(lean).multiply(turn).multiply(stretch).multiply(back)
    } else if (!spread || !at.present) group.matrix.identity()
    else {
      const angle = THREE.MathUtils.lerp(at.before, at.after, spread)
      const x = THREE.MathUtils.lerp(at.built, at.x, spread)
      const long = at.wider === 1 ? THREE.MathUtils.clamp(Math.cos(at.before) / Math.cos(angle), 0.6, 1.8) : THREE.MathUtils.lerp(1, THREE.MathUtils.clamp(at.wider / Math.cos(at.after), 0.3, 3), spread)
      lean.makeTranslation(x, 0, (rimAt(x) ?? THREE.MathUtils.lerp(at.z + GATE_IN, at.end, spread)) - GATE_IN / Math.max(Math.cos(angle), 0.5))
      turn.makeRotationY(angle)
      stretch.makeScale(long, 1, 1)
      back.makeRotationY(-at.before).multiply(new THREE.Matrix4().makeTranslation(-at.built, 0, -at.z))
      group.matrix.copy(lean).multiply(turn).multiply(stretch).multiply(back)
    }
    group.matrixWorldNeedsUpdate = true
  }
  function place(spread: number) {
    uniform.value = spread
    outline = LAND && spread ? LAND.outline(spread) : []
    patches.forEach(settle)
    moved.forEach(placeFront)
    listeners.forEach((one) => one(spread))
  }
  function move(dt: number) {
    if (!LAND) return false
    const goal = Number(wide())
    if (progress === goal) {
      first = false
      return false
    }
    const step = still || first ? 1 : dt / SECONDS
    first = false
    progress += THREE.MathUtils.clamp(goal - progress, -step, step)
    place(THREE.MathUtils.smootherstep(progress, 0, 1))
    return true
  }
  const between = (share: number) => {
    const [x, z] = LAND?.centre ?? [0, ISLAND_Z]
    return [x * share, THREE.MathUtils.lerp(ISLAND_Z, z, share)] as const
  }
  let size = 1
  const lookers: ((size: number) => void)[] = []
  const centre = (zoom = size) => between(LARGEST < 1 ? THREE.MathUtils.clamp((1 - zoom) / (1 - LARGEST), 0, 1) : 0)
  function look(zoom: number) {
    const now = Math.min(zoom, 1)
    if (now === size) return false
    size = now
    world.scale.setScalar(WORLD_SCALE * size)
    lookers.forEach((one) => one(size))
    return true
  }
  function reach() {
    if (!LAND) return 0
    const [x, z] = centre()
    return (LAND.radius + Math.hypot(LAND.centre[0] - x, LAND.centre[1] - z)) * WORLD_SCALE * size
  }
  return {
    share: (span: Span) => (LAND ? shareOf(span, uniform.value) : 1),
    uniform, spanOf, shown, patchAt, whereIs, outpost, growing, rimZ, frontGroup, unbend, move, centre, look, reach, middle: () => between(uniform.value),
    onMove: (one: (spread: number) => void) => { listeners.push(one) },
    onLook: (one: (size: number) => void) => { lookers.push(one) },
    outline: () => outline,
    wide: () => !!LAND && wide(),
    busy: () => !!LAND && progress !== Number(wide()),
  }
}

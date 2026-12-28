import * as THREE from "three"
import { fuse } from "../fuse"
import { mesh, type Stage } from "../stage"
import { type Looks } from "./looks"
import { CM, DOORS, H, under, wx, wy, wz, type Door } from "./plan"
import { tube } from "./shapes"
import { CUT, worldUV } from "./solids"

const SECONDS = 1.1
const THICK = 4

export interface Leaf { id: string; group: THREE.Group; move: (open: number) => void }

export function capOf(parent: THREE.Object3D, w: number, d: number, x: number, z: number, h: number, color: number) {
  const cap = mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }), parent, x, wy(h - 0.2), z)
  cap.castShadow = false
  cap.userData.loose = true
}

export function createLeaves(parent: THREE.Object3D, looks: Looks, upstairs: THREE.Material): Leaf[] {
  const build = ({ id, level, width, look, tall: own }: Door & { width: number }, hingeX: number, hingeZ: number) => {
    const group = new THREE.Group()
    parent.add(group)
    const base = level === "ground" ? 0 : H.upper
    const top = own ? base + own - 1 : level === "ground" ? (look === "veneer" ? 206.9 : 204) : Math.min(base + 204, under(hingeX, hingeZ) - 6)
    const skin = level === "upper" ? { material: upstairs } : look === "veneer" ? looks.veneer : look === "graphite" ? looks.graphite : looks.cream
    const color = level === "upper" ? 0xe9e6e0 : look === "veneer" ? 0x877158 : look === "graphite" ? 0x353b42 : 0xe4dccf
    const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, h: number, z = 0) => mesh(geometry, material, group, x * CM, wy(base + h), z * CM)
    const slab = (w: number, h: number, d: number, material: THREE.Material, x: number, at: number, z = 0) => put(new THREE.BoxGeometry(w * CM, h * CM, d * CM), material, x, at, z)
    const tall = top - base
    const body = new THREE.BoxGeometry(width * CM, (tall - 1) * CM, THICK * CM)
    put(look === "veneer" ? worldUV(body, 130) : body, skin.material, width / 2, (tall + 1) / 2)
    const { black, bronze, greige } = looks
    if (look === "veneer") {
      put(new THREE.SphereGeometry(2.6 * CM, 14, 10), bronze.material, width - 8, 100, -5.5)
      put(new THREE.CylinderGeometry(1.2 * CM, 1.2 * CM, 4 * CM, 10).rotateX(Math.PI / 2), bronze.material, width - 8, 100, -3)
    } else {
      for (const side of [-1, 1]) {
        const face = side * (THICK / 2 + 0.2)
        if (look !== "graphite" && tall > 190) for (const h of [172, 178]) slab(width - 24, 1, 0.7, greige.material, width / 2, h, face)
        for (const h of [102, 92]) put(new THREE.CylinderGeometry(2.6 * CM, 2.6 * CM, 1.4 * CM, 18).rotateX(Math.PI / 2), black.material, width - 7, h, face + side * 0.5)
        put(tube([[0, 0, 0], [0, 0, side * 4.5], [-3, 0, side * 5], [-12, 0, side * 5]], 0.9, { steps: 10 }), black.material, width - 7, 102, face)
      }
    }
    fuse(group)
    capOf(group, width * CM, THICK * CM, width / 2 * CM, 0, CUT[level], color)
    group.traverse((o) => { o.userData.loose = true })
    return { id, group }
  }
  return DOORS.flatMap((door): Leaf[] => {
    if (door.swing) {
      const { at: [x, z], width, shut, open } = door.swing
      const leaf = build({ ...door, width }, x, z)
      leaf.group.position.set(wx(x), 0, wz(z))
      return [{ ...leaf, move: (t) => { leaf.group.rotation.y = THREE.MathUtils.lerp(shut, open, t) } }]
    }
    if (door.pocket) {
      const { at: [x, z], width, by, along } = door.pocket
      const leaf = build({ ...door, width }, x, z)
      const far = by > 0 ? width : 0
      leaf.group.rotation.y = (along === "x" ? 0 : -Math.PI / 2) + (far ? Math.PI : 0)
      leaf.group.position.set(wx(along === "x" ? x + far : x), 0, wz(along === "z" ? z + far : z))
      const start = leaf.group.position.clone()
      return [{ ...leaf, move: (t) => { leaf.group.position[along] = start[along] + by * t * CM } }]
    }
    return []
  })
}

export function createDoors({ shared, options }: Stage, leaves: readonly Leaf[]) {
  const all = DOORS.map((door) => ({ door, leaf: leaves.find(({ id }) => id === door.id), open: 0, fresh: true }))
  function moveDoors(dt: number) {
    let moving = false
    for (const one of all) {
      const sensed = shared.state.doors?.[one.door.id]
      if (one.leaf && one.door.optional) one.leaf.group.visible = sensed !== undefined
      const goal = Number(sensed ?? false)
      if (!one.fresh && one.open === goal) continue
      const step = options.reducedMotion || one.fresh ? 1 : dt / SECONDS
      one.fresh = false
      one.open += THREE.MathUtils.clamp(goal - one.open, -step, step)
      one.leaf?.move(THREE.MathUtils.smoothstep(one.open, 0, 1))
      moving = true
    }
    return moving
  }
  const lightThrough = (id: string) => {
    const one = all.find(({ door }) => door.id === id)
    return !one || (one.door.optional && shared.state.doors?.[id] === undefined) ? 1 : THREE.MathUtils.smoothstep(one.open, 0, 1)
  }
  return { moveDoors, lightThrough, doorOpen: (id: string) => THREE.MathUtils.smoothstep(all.find(({ door }) => door.id === id)?.open ?? 0, 0, 1) }
}

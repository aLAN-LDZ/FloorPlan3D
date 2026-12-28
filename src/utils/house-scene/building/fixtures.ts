import * as THREE from "three"
import { mesh } from "../stage"
import { CM, wx, wy, wz } from "./plan"

export interface Fitting {
  parent: THREE.Object3D
  x: number
  z: number
  top: number
  metal: THREE.Material
  pale: THREE.Material
  bulb: THREE.Material
}

const put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, h: number, z: number) =>
  mesh(geometry, material, parent, wx(x), wy(h), wz(z))
const tube = (radius: number, high: number, segments = 28) => new THREE.CylinderGeometry(radius * CM, radius * CM, high * CM, segments)
const cube = (w: number, h: number, d: number) => new THREE.BoxGeometry(w * CM, h * CM, d * CM)

const downlight = ({ parent, x, z, top, pale, bulb }: Fitting) => {
  put(parent, tube(9, 1.5), pale, x, top - 0.7, z)
  put(parent, tube(7, 1), bulb, x, top - 1.8, z)
}

type Build = (fitting: Fitting) => void
export const FIXTURES: Partial<Record<string, { first: Build; rest: Build; drop?: number }>> = {
  dome: { first: ({ parent, x, z, top, pale, bulb }) => {
    put(parent, tube(32, 20, 40), bulb, x, top - 11, z)
    put(parent, tube(32.5, 1.5, 40), pale, x, top - 1, z)
  }, rest: downlight },
  globes: { drop: 95, first: ({ parent, x, z, top, metal, bulb }) => {
    put(parent, tube(7, 3), metal, x, top - 1.5, z)
    put(parent, tube(0.8, 88, 8), metal, x, top - 46, z)
    put(parent, new THREE.SphereGeometry(13 * CM, 24, 16), bulb, x, top - 100, z)
    for (let i = 0; i < 5; i++) {
      const turn = (i * Math.PI * 2) / 5 + 0.3
      const [away, r] = [15, 7]
      const arc = put(parent, new THREE.TorusGeometry(away * CM, 0.7 * CM, 6, 20, Math.PI), metal, x + Math.cos(turn) * away, top - 52, z + Math.sin(turn) * away)
      arc.rotation.y = -turn
      put(parent, tube(0.7, 46, 6), metal, x + Math.cos(turn) * away * 2, top - 75, z + Math.sin(turn) * away * 2)
      put(parent, new THREE.SphereGeometry(r * CM, 18, 12), bulb, x + Math.cos(turn) * away * 2, top - 104, z + Math.sin(turn) * away * 2)
    }
  }, rest: downlight },
  bar: { drop: 110, first: ({ parent, x, z, top, metal, bulb }) => {
    put(parent, cube(6, 6, 62), metal, x, top - 3, z)
    for (const side of [-26, 26]) put(parent, tube(0.25, 110, 5), metal, x, top - 58, z + side)
    put(parent, cube(4, 5, 126), metal, x, top - 115, z)
    put(parent, cube(2.6, 1, 124), bulb, x, top - 118, z)
  }, rest: downlight },
  tubes: { first: ({ parent, x, z, top, pale, bulb }) => {
    for (const at of [z - 100, z + 100]) {
      put(parent, tube(5.5, 14), pale, x, top - 7, at)
      put(parent, tube(4.4, 1), bulb, x, top - 14.4, at)
    }
  }, rest: downlight },
  spot: { first: downlight, rest: downlight },
  small: { first: ({ parent, x, z, top, pale, bulb }) => {
    put(parent, tube(14, 8), pale, x, top - 4, z)
    put(parent, tube(12, 1), bulb, x, top - 8.4, z)
  }, rest: downlight },
}

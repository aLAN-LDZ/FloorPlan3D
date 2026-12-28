import * as THREE from "three"
import { mat, mesh } from "../stage"
import { CAMERAS, CM, wx, wy, wz } from "./plan"

export function hangCameras(home: THREE.Object3D) {
  const black = mat(0x14161a, { roughness: 0.45, metalness: 0.3 })
  const glass = mat(0x05070a, { roughness: 0.08, metalness: 0.6 })
  const tube = (radius: number, high: number, foot = radius) => new THREE.CylinderGeometry(radius * CM, foot * CM, high * CM, 24)
  for (const { at: [x, high, z], look } of CAMERAS) {
    const one = new THREE.Group()
    one.position.set(wx(x), wy(high), wz(z))
    home.add(one)
    if (!look) {
      mesh(tube(9, 5, 8), black, one, 0, -2.5 * CM, 0)
      mesh(new THREE.SphereGeometry(4.5 * CM, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glass, one, 0, -4.8 * CM, 0)
      continue
    }
    mesh(tube(5, 3), black, one, 0, -1.5 * CM, 0)
    mesh(tube(1.6, 9), black, one, 0, -6 * CM, 0)
    const body = new THREE.Group()
    body.position.y = -13 * CM
    body.rotation.set(0.32, Math.atan2(look[0] - x, look[1] - z), 0, "YXZ")
    one.add(body)
    mesh(tube(5.5, 20).rotateX(Math.PI / 2), black, body, 0, 0, 3 * CM)
    mesh(tube(4.2, 0.6).rotateX(Math.PI / 2), glass, body, 0, 0, 13.2 * CM)
  }
}

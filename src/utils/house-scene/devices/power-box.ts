import * as THREE from "three"
import { MOUNTS, POWER_BOX } from "../constants"
import { fuse } from "../fuse"
import { box, ghostable, mat, mesh, type Stage } from "../stage"
import type { SeasonLook } from "../world/season"

export type PowerBox = ReturnType<typeof createPowerBox>
export function createPowerBox(stage: Stage, parts: { season: SeasonLook }) {
  const { world, texture } = stage
  const { width, height, depth, y } = POWER_BOX
  const [x, z] = MOUNTS.powerBox.put(0, depth / 2)

  const powerBox = new THREE.Group()
  powerBox.position.set(x, y, z)
  powerBox.rotation.y = MOUNTS.powerBox.turn
  world.add(powerBox)
  const casing = mat(0x59626c, { roughness: 0.5, metalness: 0.25, clearcoat: 0.25 })
  const dark = mat(0x1b2026, { roughness: 0.6 })
  mesh(box(width, height, depth), casing, powerBox)
  mesh(box(width + 0.05, 0.03, depth + 0.05), dark, powerBox, 0, height / 2 + 0.008, 0.012)
  mesh(box(width - 0.05, height - 0.07, 0.014), mat(0x69737e, { roughness: 0.45, metalness: 0.25, clearcoat: 0.3 }), powerBox, 0, -0.008, depth / 2 + 0.004)
  const front = depth / 2 + 0.012
  mesh(box(0.17, 0.1, 0.012), mat(0x0b1016, { roughness: 0.12, clearcoat: 1 }), powerBox, 0, height * 0.24, front)
  mesh(box(0.022, 0.075, 0.018), dark, powerBox, width / 2 - 0.055, -0.02, front)
  for (const side of [-1, 1]) mesh(box(0.014, 0.05, 0.016), dark, powerBox, -width / 2 + 0.03, side * height * 0.3, front)
  const warning = texture(128, [1, 1], (g, s) => {
    const draw = (points: readonly (readonly [number, number])[], color: string) => {
      g.fillStyle = color
      g.beginPath()
      points.forEach(([x, y], i) => (i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)))
      g.fill()
    }
    draw([[0.5, 0.04], [0.98, 0.9], [0.02, 0.9]], "#111418")
    draw([[0.5, 0.15], [0.89, 0.85], [0.11, 0.85]], "#facc15")
    draw([[0.55, 0.3], [0.37, 0.6], [0.49, 0.6], [0.43, 0.81], [0.64, 0.52], [0.52, 0.52]], "#111418")
  })
  mesh(new THREE.PlaneGeometry(0.15, 0.15), mat(0xffffff, { map: warning, alphaTest: 0.5, roughness: 0.5 }), powerBox, 0, -height * 0.16, front + 0.002).castShadow = false
  for (const side of [-1, 1]) mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.05, 16), dark, powerBox, side * POWER_BOX.apart, -height / 2 - 0.015, 0)
  parts.season.snowCap(powerBox, width + 0.03, 0.03, depth + 0.03, 0, height / 2 + 0.035, 0.012)
  fuse(powerBox)
  return { powerBox, fadePowerBox: ghostable(powerBox) }
}

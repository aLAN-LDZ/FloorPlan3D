import * as THREE from "three"
import { mat, type Stage } from "../stage"
import type { YardZone } from "./plan"

export const GLASS_NIGHT = new THREE.Color(0x18222f)
export const GLASS_DAY = new THREE.Color(0x7fa6c9)
export const WINDOW_WARM = new THREE.Color(0xffb65c)
export const WINDOW_SKY = new THREE.Color(0xa9d2f5)

export type Windows = ReturnType<typeof createWindows>
export function createWindows(stage: Stage) {
  const { texture } = stage

  const windowMaterials: THREE.MeshStandardMaterial[] = []
  const panes: THREE.Mesh[] = []
  const yardLamps: { zone: YardZone; material: THREE.MeshStandardMaterial }[] = []

  const glassMap = texture(128, [1, 1], (g, s) => {
    const sky = g.createLinearGradient(0, 0, 0, s)
    sky.addColorStop(0, "#ffffff")
    sky.addColorStop(1, "#8f8f8f")
    g.fillStyle = sky
    g.fillRect(0, 0, s, s)
    g.fillStyle = "rgba(255,255,255,0.45)"
    for (const [x, width] of [[0.18, 0.2], [0.46, 0.08]] as const) {
      g.beginPath()
      g.moveTo(x * s + s * 0.3, 0)
      g.lineTo((x + width) * s + s * 0.3, 0)
      g.lineTo((x + width) * s - s * 0.1, s)
      g.lineTo(x * s - s * 0.1, s)
      g.fill()
    }
  })
  function glassPane() {
    const material = mat(0x18222f, {
      emissive: 0xffb65c, emissiveMap: glassMap, emissiveIntensity: 0, roughness: 0.06, metalness: 0.2,
      transparent: true, opacity: 0.45, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.04,
    })
    windowMaterials.push(material)
    return material
  }

  return { glassPane, yardLamps, windowMaterials, panes }
}

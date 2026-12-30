import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Home } from "../building/home"
import { H, POWER_ID, roomOf, wy } from "../building/plan"
import { AMBER, EQUIPMENT, GREEN } from "../constants"
import { fuse } from "../fuse"
import { box, ghostable, mat, mesh, type Stage } from "../stage"

export const casing = () => mat(0xf1f3f5, { roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 })
export const graphite = () => mat(0x262c34, { roughness: 0.45, metalness: 0.35 })
export const blackGlass = () => mat(0x05080d, { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04 })

export const shell = (w: number, h: number, d: number, radius = 0.06) => new RoundedBoxGeometry(w, h, d, 5, radius)

export type Inverter = ReturnType<typeof createInverter>
export function createInverter(stage: Stage, parts: { home: Home }) {
  const { world, plasterBump, texture, glowSprite } = stage

  const equipment = new THREE.Group()
  equipment.position.set(EQUIPMENT.x, wy(roomOf(POWER_ID)?.base ?? H.ground), EQUIPMENT.z)
  equipment.rotation.y = EQUIPMENT.turn
  equipment.scale.setScalar(EQUIPMENT.scale)
  equipment.userData.cut = equipment.userData.whole = true
  world.add(equipment)
  const lightByRoom = (group: THREE.Object3D) => group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshPhysicalMaterial) parts.home.roomLight.light(o.material)
  })

  const inverter = new THREE.Group()
  inverter.position.set(0, 0.16, 0.21)
  equipment.add(inverter)

  const concrete = () => mat(0x8d939b, { roughness: 0.95, bumpMap: plasterBump, bumpScale: 1.5 })

  {
    const fins = Array.from({ length: 15 }, (_, i) => new THREE.BoxGeometry(0.018, 0.84, 0.14).translate((i - 7) * 0.05, 1.06, -0.13))
    mesh(mergeGeometries(fins)!, mat(0x9aa5b1, { metalness: 0.85, roughness: 0.35 }), inverter)
    fins.forEach((g) => g.dispose())
  }
  mesh(shell(0.84, 0.96, 0.24), casing(), inverter, 0, 1.05, 0.05)
  mesh(shell(0.86, 0.25, 0.26, 0.05), graphite(), inverter, 0, 0.69, 0.05)
  mesh(box(0.85, 0.02, 0.255), mat(AMBER, { roughness: 0.4 }), inverter, 0, 0.83, 0.05)
  const screenMap = texture(256, [1, 1], (g, s) => {
    g.fillStyle = "#04140f"
    g.fillRect(0, 0, s, s)
    g.strokeStyle = "rgba(52,211,153,0.22)"
    g.lineWidth = 2
    for (const y of [0.3, 0.5, 0.7]) g.strokeRect(s * 0.08, s * y, s * 0.84, 0)
    g.beginPath()
    g.moveTo(s * 0.08, s * 0.82)
    g.bezierCurveTo(s * 0.32, s * 0.8, s * 0.34, s * 0.2, s * 0.5, s * 0.2)
    g.bezierCurveTo(s * 0.66, s * 0.2, s * 0.68, s * 0.8, s * 0.92, s * 0.82)
    g.strokeStyle = "#fbbf24"
    g.lineWidth = 10
    g.stroke()
    g.fillStyle = "rgba(251,191,36,0.3)"
    g.fill()
    g.fillStyle = "#34d399"
    for (let i = 0; i < 7; i++) g.fillRect(s * (0.1 + i * 0.12), s * 0.88, s * 0.07, s * 0.05)
  })
  mesh(box(0.58, 0.4, 0.03), blackGlass(), inverter, 0, 1.24, 0.168)
  const screen = mat(0x000000, { emissive: 0xffffff, emissiveMap: screenMap, emissiveIntensity: 0, roughness: 0.2 })
  mesh(new THREE.PlaneGeometry(0.5, 0.32), screen, inverter, 0, 1.24, 0.185)
  const statusLed = mat(GREEN, { emissive: GREEN, emissiveIntensity: 0 })
  for (let i = 0; i < 4; i++) {
    mesh(new THREE.SphereGeometry(0.018, 12, 12), statusLed, inverter, -0.23 + i * 0.07, 0.95, 0.172)
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 16), graphite(), inverter, 0.06 + i * 0.06, 0.95, 0.174).rotation.x = Math.PI / 2
  }
  mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24), mat(0xfacc15, { roughness: 0.5 }), inverter, -0.27, 0.69, 0.185).rotation.x = Math.PI / 2
  mesh(box(0.035, 0.11, 0.05), mat(0xdc2626, { roughness: 0.4 }), inverter, -0.27, 0.69, 0.21)
  for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) {
    mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.09, 16), graphite(), inverter, x, 0.54, 0.02)
  }
  fuse(inverter)
  lightByRoom(inverter)
  const fadeInverter = ghostable(inverter)
  const inverterGlow = glowSprite(AMBER, 2.6, inverter, 0, 1.05, -0.12)

  return { equipment, lightByRoom, concrete, fadeInverter, inverter, screen, statusLed, inverterGlow }
}

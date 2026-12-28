import * as THREE from "three"
import { CM } from "../building/plan"
import { EQUIPMENT, GREEN } from "../constants"
import { fuse } from "../fuse"
import { box, ghostable, mat, mesh, type Stage } from "../stage"
import { blackGlass, casing, graphite, shell, type Inverter } from "./inverter"

const MODULE_H = 0.215

export type Battery = ReturnType<typeof createBattery>
export function createBattery(stage: Stage, parts: { inverter: Inverter }) {
  const { texture } = stage
  const { concrete, equipment, lightByRoom } = parts.inverter

  const battery = new THREE.Group()
  battery.position.set((EQUIPMENT.battery - EQUIPMENT.inverter) * CM / EQUIPMENT.scale, 0, 0.36)
  equipment.add(battery)
  mesh(box(1.02, 0.1, 0.66), concrete(), battery, 0, 0.05, 0)
  mesh(box(0.8, 1.3, 0.42), graphite(), battery, 0, 0.75, 0)

  const chargeLevels = Array.from({ length: 5 }, (_, i) => {
    const y = 0.225 + i * (MODULE_H + 0.022)
    mesh(shell(0.88, MODULE_H, 0.5, 0.04), casing(), battery, 0, y, 0)
    for (const side of [-1, 1]) mesh(box(0.03, 0.05, 0.22), graphite(), battery, side * 0.435, y + 0.02, 0)
    mesh(box(0.62, 0.075, 0.02), blackGlass(), battery, 0, y, 0.25)
    const level = mat(0x0b3b2b, { emissive: GREEN, emissiveIntensity: 0 })
    mesh(box(0.54, 0.032, 0.02), level, battery, 0, y, 0.256)
    return level
  })
  mesh(shell(0.88, 0.2, 0.5, 0.05), graphite(), battery, 0, 1.415, 0)
  mesh(box(0.885, 0.018, 0.505), mat(GREEN, { roughness: 0.4 }), battery, 0, 1.31, 0)
  const boltMap = texture(128, [1, 1], (g, s) => {
    g.fillStyle = "#000000"
    g.fillRect(0, 0, s, s)
    g.fillStyle = "#34d399"
    g.beginPath()
    ;([[0.58, 0.08], [0.22, 0.56], [0.46, 0.56], [0.4, 0.92], [0.78, 0.42], [0.53, 0.42]] as const)
      .forEach(([x, y], k) => (k ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)))
    g.fill()
  })
  mesh(box(0.3, 0.14, 0.02), blackGlass(), battery, 0, 1.415, 0.25)
  const bolt = mat(0x000000, { emissive: 0xffffff, emissiveMap: boltMap, emissiveIntensity: 0 })
  mesh(new THREE.PlaneGeometry(0.11, 0.11), bolt, battery, 0, 1.415, 0.263)
  fuse(battery)
  lightByRoom(battery)
  const fadeBattery = ghostable(battery)

  return { fadeBattery, battery, bolt, chargeLevels }
}

import * as THREE from "three"
import { mat, mesh, type Stage } from "../stage"
import type { HeatPump } from "./heat-pump"

const MELT_MS = 8 * 60_000
const LEAST = 0.3
const PUFFS = 18

export type Defrost = ReturnType<typeof createDefrost>
export function createDefrost(stage: Stage, parts: { heatPump: HeatPump; smokeTexture: THREE.Texture }) {
  const { shared, options, texture } = stage
  const { heatPump } = parts.heatPump

  const patches = texture(256, [1, 1], (g, s) => {
    g.fillStyle = "#dcdcdc"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 300; i++) {
      const [x, y, r] = [Math.random() * s, Math.random() * s, 4 + Math.random() * 22]
      const spot = g.createRadialGradient(x, y, 0, x, y, r)
      const tone = Math.random() > 0.35 ? 255 : 70
      spot.addColorStop(0, `rgba(${tone},${tone},${tone},0.45)`)
      spot.addColorStop(1, `rgba(${tone},${tone},${tone},0)`)
      g.fillStyle = spot
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
  }, false)
  const frost = mat(0xf2f9ff, { roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.35, transparent: true, opacity: 0, alphaMap: patches, bumpMap: patches, bumpScale: 3 })
  const clear = mat(0xdff1ff, { roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.8 })
  const ice = new THREE.Group()
  heatPump.add(ice)
  mesh(new THREE.BoxGeometry(0.975, 0.68, 0.425), frost, ice, 0, 0.415, 0)
  mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.03, 40), frost, ice, -0.14, 0.41, 0.236).rotation.x = Math.PI / 2
  const icicles = new THREE.Group()
  ice.add(icicles)
  for (let i = 0; i < 26; i++) {
    const long = 0.05 + ((i * 7) % 11) / 11 * 0.13
    const front = i < 17
    const cone = new THREE.ConeGeometry(0.011 + (i % 3) * 0.003, long, 7).rotateX(Math.PI).translate(0, -long / 2, 0)
    const [x, y, z] = front ? [-0.44 + i * 0.055, i % 3 ? 0.13 : 0.735, 0.215] : [i % 2 ? 0.485 : -0.485, 0.735, -0.17 + (i - 17) * 0.043]
    mesh(cone, clear, icicles, x, y, z)
  }
  ice.visible = false

  const steam = Array.from({ length: PUFFS }, (_, i) => {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: parts.smokeTexture, color: 0xf4f8fc, transparent: true, depthWrite: false, opacity: 0, rotation: i * 2.1 }))
    puff.visible = false
    heatPump.add(puff)
    return puff
  })

  const now = { ice: 0, steam: 0 }
  const toward = (from: number, to: number, step: number) => from + THREE.MathUtils.clamp(to - from, -step, step)
  function defrost(time: number, dt: number, outdoors: number) {
    const since = shared.state.defrost
    const on = since != null
    const melted = on ? THREE.MathUtils.clamp((Date.now() - since) / MELT_MS, 0, 1) : 1
    const still = options.reducedMotion
    now.ice = toward(now.ice, on ? 1 - melted * (1 - LEAST) : 0, still ? 1 : dt / (on ? 2.5 : 8))
    now.steam = toward(now.steam, Number(on), still ? 1 : dt / 4)
    ice.visible = now.ice > 0.01
    frost.opacity = Math.min(now.ice * 1.15, 1)
    for (const one of icicles.children) one.scale.setScalar(Math.max(now.ice, 0.01))
    clear.opacity = 0.8 * Math.min(now.ice * 2, 1)
    steam.forEach((puff, i) => {
      const t = (time * 0.28 + i / PUFFS) % 1
      const strength = now.steam * outdoors
      puff.visible = strength > 0.01
      if (!puff.visible) return
      const side = Math.sin(i * 2.4)
      puff.position.set(side * 0.4 + Math.sin(t * 5 + i) * 0.08, 0.35 + (i % 3) * 0.18 + t * 1.5, 0.26 + t * 0.45 + Math.cos(i * 1.7) * 0.06)
      puff.scale.setScalar(0.28 + t * 0.95)
      puff.material.opacity = strength * THREE.MathUtils.smoothstep(t, 0, 0.12) * (1 - t) ** 1.3 * 0.75
    })
    return 1 - now.steam
  }
  return { defrost }
}

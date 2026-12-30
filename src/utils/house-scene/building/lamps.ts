import * as THREE from "three"
import { fuse } from "../fuse"
import { mat, mesh, type Stage } from "../stage"
import { GROUNDS, PATIO_TOP, SOFFIT_LAMPS, YARD, wx, wy, wz, type YardZone } from "./plan"
import type { SeasonLook } from "../world/season"
import type { Windows } from "./windows"

const POOL = 0xffb35c
const GLOW = 0xffc27a
const FADE_SECONDS = 0.35

export type Lamps = ReturnType<typeof createLamps>
export function createLamps(stage: Stage, parts: { season: SeasonLook; windows: Windows }) {
  const { world, glowTexture, glowSprite, shared, options, spread } = stage
  const { snowy, snowMaterial } = parts.season
  const { yardLamps } = parts.windows

  const lampGlows: { zone: YardZone; material: THREE.MeshBasicMaterial | THREE.SpriteMaterial; strength: number }[] = []
  const poolGeometry = new THREE.PlaneGeometry(1.7, 1.7)
  poolGeometry.rotateX(-Math.PI / 2)
  const pool = (zone: YardZone, x: number, y: number, z: number, strength: number, parent: THREE.Object3D = world) => {
    const material = new THREE.MeshBasicMaterial({ map: glowTexture, color: POOL, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    const one = mesh(poolGeometry, material, parent, x, y, z)
    one.castShadow = one.receiveShadow = false
    lampGlows.push({ zone, material, strength })
  }
  for (const { zone, x, z } of SOFFIT_LAMPS) if (zone === "taras") pool(zone, wx(x), wy(PATIO_TOP) + 0.012, wz(z), 0.45)
  const usual = new THREE.Group()
  world.add(usual)
  for (const [x, z] of GROUNDS.lamps) {
    const posts = spread.patchAt(x, z, usual)
    const metal = mat(0x20262e, { metalness: 0.6, roughness: 0.35 })
    mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.03, 20), metal, posts, x, 0.015, z)
    mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.32, 14), metal, posts, x, 0.18, z)
    mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.025, 20), metal, posts, x, 0.35, z)
    const lamp = mat(0xfff1d6, { emissive: 0xffc27a, emissiveIntensity: 0, roughness: 0.3 })
    yardLamps.push({ zone: "lampki_ogrodowe", material: lamp })
    mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.11, 20), lamp, posts, x, 0.415, z).castShadow = false
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.4
      mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 6), metal, posts, x + Math.cos(angle) * 0.045, 0.415, z + Math.sin(angle) * 0.045)
    }
    mesh(new THREE.ConeGeometry(0.075, 0.05, 24), metal, posts, x, 0.495, z)
    mesh(new THREE.SphereGeometry(0.012, 10, 8), metal, posts, x, 0.525, z)
    if (snowy) mesh(new THREE.SphereGeometry(0.066, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), snowMaterial, posts, x, 0.49, z).scale.y = 0.6
    pool("lampki_ogrodowe", x, 0.125, z, 0.6, spread.patchAt(x, z))
    lampGlows.push({ zone: "lampki_ogrodowe", material: glowSprite(GLOW, 0.75, spread.patchAt(x, z), x, 0.42, z).material, strength: 0.6 })
  }

  fuse(usual)

  const zones = Object.fromEntries(YARD.map(({ id }) => [id, { level: 0, color: null as THREE.Color | null }])) as Record<YardZone, { level: number; color: THREE.Color | null }>
  function lightYard(built: number, sun: number, dt: number) {
    for (const { id } of YARD) {
      const zone = zones[id]
      const lights = shared.state.rooms?.[id] ?? []
      const on = lights.filter((one) => one.on)
      const goal = lights.length ? Math.sqrt(on.reduce((sum, one) => sum + Math.max(one.level ?? 1, 0.08), 0) / lights.length) * built : 0
      const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
      zone.level += THREE.MathUtils.clamp(goal - zone.level, -step, step)
      const color = on.find((one) => one.color !== undefined)?.color
      zone.color = color === undefined ? null : (zone.color ?? new THREE.Color()).setHex(color)
    }
    for (const { zone, material } of yardLamps) {
      material.emissiveIntensity = zones[zone].level * 2.4
      material.emissive.copy(zones[zone].color ?? tone.setHex(GLOW))
    }
    for (const { zone, material, strength } of lampGlows) {
      material.opacity = zones[zone].level * strength * (1 - sun)
      material.color.copy(zones[zone].color ?? tone.setHex(material instanceof THREE.SpriteMaterial ? GLOW : POOL))
    }
    return zones.przed_domem
  }
  const tone = new THREE.Color()

  return { lightYard }
}

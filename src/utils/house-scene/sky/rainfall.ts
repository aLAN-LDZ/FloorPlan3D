import * as THREE from "three"
import type { Stage } from "../stage"
import type { Lawn } from "../world/lawn"

const SKY_TOP = 4.6
const NEAR = 5.5

export type Rainfall = ReturnType<typeof createRainfall>
export function createRainfall(stage: Stage, parts: { lawn: Lawn }) {
  const { glowTexture, scene, spread } = stage
  const { coarse } = parts.lawn

  const WIDEST = Math.max(NEAR, Math.min(spread.reach(), 14))
  const DROPS = Math.round((coarse ? 260 : 480) * (WIDEST / NEAR) ** 2)

  const drops = Array.from({ length: DROPS }, () => {
    const angle = Math.random() * Math.PI * 2
    const radius = Math.sqrt(Math.random()) * WIDEST
    return { radius, x: Math.cos(angle) * radius, y: Math.random() * SKY_TOP, z: Math.sin(angle) * radius, pace: 0.8 + Math.random() * 0.4 }
  })
  const buffer = (perDrop: number) =>
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * perDrop * 3), 3))
  const rainfall = new THREE.LineSegments(buffer(2), new THREE.LineBasicMaterial({ color: 0xa9c8ea, transparent: true, opacity: 0, depthWrite: false }))
  const snowfall = new THREE.Points(buffer(1), new THREE.PointsMaterial({
    map: glowTexture, color: 0xffffff, size: 0.13, transparent: true, opacity: 0, depthWrite: false,
  }))
  rainfall.frustumCulled = snowfall.frustumCulled = false
  scene.add(rainfall, snowfall)
  function precipitate(clock: number, rain: number, snow: number, leanX: number, leanZ: number) {
    const edge = THREE.MathUtils.lerp(NEAR, THREE.MathUtils.clamp(spread.reach(), NEAR, WIDEST), spread.uniform.value)
    const falling = drops.filter(({ radius }) => radius <= edge)
    rainfall.visible = rain > 0.01
    snowfall.visible = snow > 0.01
    if (rainfall.visible) {
      const at = rainfall.geometry.getAttribute("position") as THREE.BufferAttribute
      falling.forEach(({ x, y, z, pace }, i) => {
        const height = SKY_TOP - ((clock * 7 * pace + y) % SKY_TOP)
        const fallen = SKY_TOP - height
        at.setXYZ(i * 2, x + leanX * fallen, height, z + leanZ * fallen)
        at.setXYZ(i * 2 + 1, x + leanX * (fallen - 0.2), height + 0.2, z + leanZ * (fallen - 0.2))
      })
      at.needsUpdate = true
      rainfall.geometry.setDrawRange(0, Math.round(falling.length * rain) * 2)
      rainfall.material.opacity = 0.55 * Math.min(1, rain * 4)
    }
    if (snowfall.visible) {
      const at = snowfall.geometry.getAttribute("position") as THREE.BufferAttribute
      falling.forEach(({ x, y, z, pace }, i) => {
        const height = SKY_TOP - ((clock * 0.6 * pace + y) % SKY_TOP)
        at.setXYZ(i, x + Math.sin(clock * 0.9 + i) * 0.22 + leanX * (SKY_TOP - height), height, z + Math.cos(clock * 0.7 + i * 2) * 0.22 + leanZ * (SKY_TOP - height))
      })
      at.needsUpdate = true
      snowfall.geometry.setDrawRange(0, Math.round(falling.length * snow))
      snowfall.material.opacity = 0.95 * Math.min(1, snow * 4)
    }
  }

  return { precipitate }
}

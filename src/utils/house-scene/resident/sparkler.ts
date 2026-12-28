import * as THREE from "three"
import { mat, mesh, type Stage } from "../stage"
import type { Person } from "./person"

const TIP = 0.3

export type Sparkler = ReturnType<typeof createSparkler>
export function createSparkler(stage: Stage, parts: { person: Person }) {
  const { glowSprite } = stage
  const { arms } = parts.person

  const sparkler = new THREE.Group()
  sparkler.position.set(0, -0.17, 0.02)
  sparkler.rotation.x = 0.5
  sparkler.visible = false
  arms[1]!.elbow.add(sparkler)
  mesh(new THREE.CylinderGeometry(0.004, 0.004, TIP, 6), mat(0x6b7280, { metalness: 0.6, roughness: 0.4 }), sparkler, 0, -TIP / 2, 0)
  const halo = glowSprite(0xffd9a0, 1.3, sparkler, 0, -TIP, 0)
  const core = glowSprite(0xffffff, 0.3, sparkler, 0, -TIP, 0)
  const sparks = Array.from({ length: 22 }, () => glowSprite(0xffe3b0, 0.08, sparkler, 0, -TIP, 0))
  for (const { material } of [halo, core, ...sparks]) material.toneMapped = false

  function sparkle(time: number, heat: number) {
    halo.material.opacity = heat * (0.4 + Math.sin(time * 31) * 0.08)
    core.material.opacity = heat
    sparks.forEach((spark, i) => {
      const t = (time * (2.6 + (i % 5) * 0.35) + i * 0.618) % 1
      const round = Math.floor(time * (2.6 + (i % 5) * 0.35) + i * 0.618)
      const angle = (i * 2.4 + round * 1.9) % (Math.PI * 2)
      const up = Math.sin(i * 5.1 + round * 2.7)
      const out = (0.04 + 0.24 * t) * (0.6 + 0.4 * Math.sin(i * 3.3 + round))
      spark.position.set(Math.cos(angle) * out, -TIP + up * out, Math.sin(angle) * out)
      spark.material.opacity = heat * (1 - t)
    })
  }

  return { sparkler, sparkle }
}

import * as THREE from "three"
import type { Stage } from "../stage"
import type { Live } from "./items"
import { CM } from "./plan"

export function createHearth({ glowSprite }: Stage, parent: THREE.Object3D, places: readonly Live[]) {
  const fires = places.map(({ place, at: [x, h, z], size: [wide] }) => {
    const holder = new THREE.Group()
    holder.applyMatrix4(place)
    parent.add(holder)
    const fire = new THREE.Group()
    fire.position.set(x * CM, h * CM, z * CM)
    holder.add(fire)
    return {
      fire, wide: wide * CM, halo: glowSprite(0xff7a29, 0.62, fire, 0, 0.06, 0),
      flames: Array.from({ length: 16 }, (_, i) => glowSprite([0xffd166, 0xff9f1c, 0xff5a1f][i % 3]!, 0.12, fire, 0, 0, 0)),
    }
  })
  return {
    burnHearth(time: number, heat: number) {
      for (const { fire, wide, halo, flames } of fires) {
        fire.visible = heat > 0.02
        if (!fire.visible) continue
        halo.material.opacity = heat * (0.34 + Math.sin(time * 9) * 0.04 + Math.sin(time * 15.7) * 0.03)
        flames.forEach((flame, i) => {
          const t = (time * (0.9 + (i % 4) * 0.13) + i * 0.618) % 1
          flame.position.set(((i / 15 - 0.5) * wide) * (1 - t * 0.5) + Math.sin(time * 5 + i) * 0.008, 0.01 + t * 0.15, Math.sin(i * 2.4) * 0.04)
          const size = 0.13 - t * 0.09
          flame.scale.set(size * 0.75, size * 1.5, 1)
          flame.material.opacity = heat * (1 - t) * 0.85
        })
      }
    },
  }
}

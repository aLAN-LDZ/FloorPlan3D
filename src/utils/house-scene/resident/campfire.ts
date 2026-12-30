import * as THREE from "three"
import { GROUNDS } from "../building/plan"
import { WIDER } from "../constants"
import { clearOf } from "../house/paving"
import { mat, mesh, type Stage } from "../stage"
import type { Plants } from "../world/plants"
import type { SeasonLook } from "../world/season"
import type { Spot } from "./moves"
import type { Person } from "./person"

export const FIRE: Spot = [5.2 + WIDER, 0.35]
export const FIRE_SEAT: Spot = [5.3 + WIDER, -0.45]

export type Campfire = ReturnType<typeof createCampfire>
export function createCampfire(stage: Stage, parts: { season: SeasonLook; plants: Plants; person: Person }) {
  const { glowSprite } = stage
  const { season, winter } = parts.season
  const { barkMaterial } = parts.plants
  const { arms } = parts.person

  const campfire = (season === "summer" || winter) && clearOf(GROUNDS.garages, ...FIRE, 0.4) && clearOf(GROUNDS.surfaces, ...FIRE, 0) ? buildCampfire() : null
  function buildCampfire() {
    const place = new THREE.Group()
    place.position.set(FIRE[0], 0, FIRE[1])
    const patch = stage.spread.patchAt(...FIRE)
    patch.add(place)
    const stone = mat(0x7c828a, { roughness: 0.95 })
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      const rock = mesh(new THREE.IcosahedronGeometry(0.075 + (i % 3) * 0.012, 1), stone, place, Math.cos(a) * 0.28, 0.07, Math.sin(a) * 0.28)
      rock.scale.y = 0.75
    }
    mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 24), mat(0x1c1917, { roughness: 1 }), place, 0, 0.05, 0)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      const log = mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.34, 10), barkMaterial, place, Math.cos(a) * 0.08, 0.17, Math.sin(a) * 0.08)
      log.rotation.set(Math.sin(a) * -0.55, 0, Math.cos(a) * 0.55)
    }
    const seat = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.7, 18), barkMaterial, patch, FIRE_SEAT[0], 0.16, FIRE_SEAT[1])
    seat.rotation.set(Math.PI / 2, 0, 0)
    seat.rotation.z = Math.atan2(FIRE[1] - FIRE_SEAT[1], FIRE[0] - FIRE_SEAT[0])
    const light = new THREE.PointLight(0xff8a3c, 0, 5, 1.7)
    light.position.set(0, 0.55, 0)
    place.add(light)
    const halo = glowSprite(0xff7a29, 2.2, place, 0, 0.35, 0)
    const flames = Array.from({ length: 14 }, (_, i) => glowSprite([0xffd166, 0xff9f1c, 0xff5a1f][i % 3]!, 0.3, place, 0, 0.2, 0))
    const sparks = Array.from({ length: 10 }, () => glowSprite(0xffb347, 0.05, place, 0, 0.4, 0))
    return { place, light, halo, flames, sparks }
  }
  function burn(time: number, heat: number) {
    if (!campfire) return
    const flicker = 0.85 + Math.sin(time * 11) * 0.08 + Math.sin(time * 17.3) * 0.07
    campfire.light.intensity = heat * 7 * flicker
    campfire.halo.material.opacity = heat * 0.4 * flicker
    campfire.flames.forEach((flame, i) => {
      const t = (time * (1.1 + (i % 4) * 0.14) + i * 0.618) % 1
      const angle = i * 2.4
      const spread = 0.11 * (1 - t)
      flame.visible = heat > 0.02
      flame.position.set(Math.cos(angle) * spread + Math.sin(time * 6 + i) * 0.02, 0.14 + t * 0.5 * heat, Math.sin(angle) * spread)
      const size = (0.34 - t * 0.24) * (0.4 + heat * 0.6)
      flame.scale.set(size * 0.8, size * 1.5, 1)
      flame.material.opacity = heat * (1 - t) * 0.9
    })
    campfire.sparks.forEach((spark, i) => {
      const t = (time * (0.35 + (i % 3) * 0.09) + i * 0.37) % 1
      spark.visible = heat > 0.4
      spark.position.set(Math.sin(i * 2.1 + t * 4) * 0.16, 0.4 + t * 1.1, Math.cos(i * 1.7 + t * 3) * 0.16)
      spark.material.opacity = (1 - t) * heat
    })
  }
  const stick = new THREE.Group()
  stick.position.set(0, -0.17, 0.02)
  stick.visible = false
  arms[1]!.elbow.add(stick)
  mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.5, 6), barkMaterial, stick, 0, 0, 0.23).rotation.x = Math.PI / 2
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 12), mat(0xfff7ed, { roughness: 0.8 }), stick, 0, 0, 0.49).rotation.x = Math.PI / 2

  return { stick, campfire, burn }
}

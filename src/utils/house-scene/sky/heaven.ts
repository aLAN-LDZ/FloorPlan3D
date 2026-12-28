import * as THREE from "three"
import type { SkySpot } from "~/utils/daytime"
import { towards, turnBetween } from "../compass"
import { SKY_DISTANCE } from "../devices/effects"
import type { Stage } from "../stage"
import type { SceneState } from "../types"

const { clamp, smoothstep, degToRad } = THREE.MathUtils

const DAY = { sun: { altitude: 32, azimuth: 165 }, moon: { altitude: -30, azimuth: 0 } }
const NIGHT = { sun: { altitude: -30, azimuth: 0 }, moon: { altitude: 32, azimuth: 115 } }
export const skyOf = (state: SceneState) => state.sky ?? (state.sun ? DAY : NIGHT)

const PACE = 3
const LOWEST_LIGHT = 4
const LIGHT_DISTANCE = 16
const FAR = 40
const ASIDE = 130
const HORIZON = 1

export const daylight = (altitude: number) => smoothstep(altitude, -7, 5)
export const twilight = (altitude: number) => Math.min(clamp((altitude + 7) / 6, 0, 1), clamp((12 - altitude) / 9, 0, 1))

export type Heaven = ReturnType<typeof createHeaven>
export function createHeaven(stage: Stage) {
  const { scene, world, skyCamera, sunLight, moonLight, shared } = stage

  const dome = new THREE.Group()
  dome.add(sunLight, sunLight.target, moonLight, moonLight.target)
  scene.add(dome)

  const start = skyOf(shared.state)
  const now = { sun: { ...start.sun }, moon: { ...start.moon } }
  function move(dt: number) {
    const goal = skyOf(shared.state)
    const share = 1 - Math.exp(-dt * PACE)
    for (const one of ["sun", "moon"] as const) {
      now[one].altitude += (goal[one].altitude - now[one].altitude) * share
      now[one].azimuth = (now[one].azimuth + turnBetween(now[one].azimuth, goal[one].azimuth) * share + 360) % 360
    }
  }

  const aim = (light: THREE.DirectionalLight, { altitude, azimuth }: SkySpot, strength: number) => {
    const up = degToRad(Math.max(altitude, LOWEST_LIGHT))
    const { x, z } = towards(azimuth)
    light.position.set(x * Math.cos(up), Math.sin(up), z * Math.cos(up)).multiplyScalar(LIGHT_DISTANCE)
    light.intensity = strength
  }

  const ahead = new THREE.Vector3()
  const real = new THREE.Vector3()
  function aside({ azimuth }: SkySpot) {
    skyCamera.getWorldDirection(ahead)
    const { x, z } = towards(azimuth)
    const [c, s] = [Math.cos(world.rotation.y), Math.sin(world.rotation.y)]
    const [wx, wz] = [x * c + z * s, z * c - x * s]
    return Math.atan2(ahead.x * wz - ahead.z * wx, ahead.x * wx + ahead.z * wz) * 180 / Math.PI
  }
  function place(o: THREE.Object3D, spot: SkySpot, edge: { left: number; right: number }) {
    const angle = aside(spot)
    const x = angle / ASIDE * (angle < 0 ? -edge.left : edge.right)
    const y = spot.altitude > 0 ? HORIZON + 4.3 * (1 - Math.exp(-spot.altitude / 9)) : HORIZON + spot.altitude * 0.6
    o.position.set(x, y, -SKY_DISTANCE).applyMatrix4(skyCamera.matrixWorld)
    const inside = smoothstep(shared.indoors, 0.3, 1)
    if (inside > 0) {
      const { x: ex, z: ez } = towards(spot.azimuth)
      const up = degToRad(spot.altitude)
      real.set(ex * Math.cos(up), Math.sin(up), ez * Math.cos(up)).multiplyScalar(FAR).applyMatrix4(dome.matrixWorld)
      o.position.lerp(real, inside)
    }
    o.visible = spot.altitude > -4 && (inside > 0 || Math.abs(angle) < ASIDE + 5)
    return x
  }

  function follow() {
    dome.rotation.y = world.rotation.y
    dome.position.y = world.position.y
    dome.updateMatrixWorld()
  }

  return { now, move, aim, place, aside, follow }
}

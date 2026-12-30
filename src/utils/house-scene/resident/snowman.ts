import * as THREE from "three"
import { WIDER } from "../constants"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import type { Plants } from "../world/plants"
import type { SeasonLook } from "../world/season"
import { shaftPoint, turnTo, type Doing, type Outing, type Spot } from "./moves"
import type { Person } from "./person"
import type { YardMemory } from "./yard"

export const SNOWMAN: Spot = [8 + WIDER, -3.1]
const BALLS = [{ radius: 0.3, y: 0.26 }, { radius: 0.215, y: 0.655 }, { radius: 0.155, y: 0.945 }] as const

export const lumpyGeometry = (seed: number) => {
  const geometry = new THREE.IcosahedronGeometry(1, 7)
  const at = geometry.getAttribute("position")
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
    const bump = 1 + 0.028 * Math.sin(x * 4 + seed) * Math.cos(z * 3.6 + seed) + 0.016 * Math.sin(y * 7 + x * 5 + seed)
    at.setXYZ(i, x * bump, y * bump, z * bump)
  }
  return geometry
}

const DRESS_HEIGHTS = [0.65, 0.65, 0.8, 0.98, 0.95, 1.05]

export const PACK_SECONDS = 1.2
export const HEAVE_SECONDS = 1
export const DRESS_STEP = 0.9

export type Snowman = ReturnType<typeof createSnowman>
export function createSnowman(stage: Stage, parts: { yard: YardMemory; season: SeasonLook; plants: Plants; person: Person }) {
  const { world, initial, options, shared } = stage
  const { lasts } = parts.yard
  const { snowMaterial, snowy } = parts.season
  const { barkMaterial } = parts.plants
  const { person, legs, torso, arms, reachFor } = parts.person

  const snowman = new THREE.Group()
  snowman.position.set(SNOWMAN[0], 0, SNOWMAN[1])
  snowman.rotation.y = 0.1
  stage.spread.patchAt(...SNOWMAN).add(snowman)
  const ballGeometries = BALLS.map((_, i) => lumpyGeometry(i * 2.1))
  const balls = BALLS.map(({ radius, y }, i) => {
    const ball = mesh(ballGeometries[i]!, snowMaterial, snowman, 0, y, 0)
    ball.scale.set(radius, radius * 0.96, radius)
    return ball
  })
  const outfit = Array.from({ length: 6 }, () => {
    const part = new THREE.Group()
    snowman.add(part)
    return part
  })

  {
    const [buttons, branches, scarf, face, nose, hat] = outfit as [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group]
    const coal = mat(0x15181d, { roughness: 0.55 })
    const pebble = (parent: THREE.Object3D, size: number, x: number, y: number, z: number) =>
      mesh(new THREE.IcosahedronGeometry(size, 1), coal, parent, x, y, z).rotation.set(x * 40, y * 20, 0)
    for (const [y, z] of [[0.74, 0.193], [0.66, 0.214], [0.57, 0.197]] as const) pebble(buttons, 0.021, 0, y, z)
    for (const side of [-1, 1]) {
      const arm = new THREE.Group()
      arm.position.set(side * 0.17, 0.7, 0.02)
      arm.rotation.set(0.25, 0, -side * (side > 0 ? 0.85 : 1.15))
      branches.add(arm)
      mesh(new THREE.CylinderGeometry(0.009, 0.016, 0.38, 8), barkMaterial, arm, 0, 0.19, 0)
      for (const [y, tilt, length] of [[0.36, 0.7, 0.1], [0.37, -0.6, 0.09], [0.24, -0.9, 0.08]] as const) {
        const finger = new THREE.Group()
        finger.position.y = y
        finger.rotation.z = tilt
        arm.add(finger)
        mesh(new THREE.CylinderGeometry(0.004, 0.008, length, 6), barkMaterial, finger, 0, length / 2, 0)
      }
    }
    const wool = mat(0xc62828, { roughness: 1 })
    const stripe = mat(0xf5efe6, { roughness: 1 })
    for (const [y, radius, tilt] of [[0.815, 0.142, 0.06], [0.845, 0.128, -0.07]] as const) {
      const wrap = mesh(new THREE.TorusGeometry(radius, 0.032, 12, 40), wool, scarf, 0, y, 0)
      wrap.rotation.set(Math.PI / 2 + tilt, tilt, 0)
    }
    mesh(new THREE.SphereGeometry(0.04, 14, 12), wool, scarf, 0.075, 0.815, 0.15)
    for (const [x, length, tilt] of [[0.07, 0.25, 0.05], [0.115, 0.19, 0.3]] as const) {
      const tail = new THREE.Group()
      tail.position.set(x, 0.81, 0.17)
      tail.rotation.set(-0.16, 0.25, tilt)
      scarf.add(tail)
      mesh(box(0.06, length, 0.022), wool, tail, 0, -length / 2, 0)
      for (const at of [0.68, 0.84]) mesh(box(0.062, 0.018, 0.024), stripe, tail, 0, -length * at, 0)
      for (let i = 0; i < 4; i++) mesh(box(0.008, 0.03, 0.012), wool, tail, -0.022 + i * 0.0147, -length - 0.012, 0)
    }
    for (const side of [-1, 1]) pebble(face, 0.02, side * 0.054, 0.985, 0.139)
    for (let i = 0; i < 6; i++) {
      const angle = -0.62 + i * 0.248
      pebble(face, 0.0095, Math.sin(angle) * 0.105, 0.925 - Math.cos(angle) * 0.032, 0.142 - Math.abs(angle) * 0.028)
    }
    const carrot = mat(0xf07818, { roughness: 0.75 })
    const cone = mesh(new THREE.ConeGeometry(0.026, 0.18, 16), carrot, nose, 0.004, 0.945, 0.225)
    cone.rotation.set(Math.PI / 2 + 0.08, 0, 0.06)
    for (const [z, radius] of [[0.17, 0.0225], [0.205, 0.0175], [0.24, 0.012]] as const) {
      mesh(new THREE.TorusGeometry(radius, 0.0022, 6, 18), mat(0xd9620c, { roughness: 0.9 }), nose, 0.003, 0.947, z)
    }
    const felt = mat(0x23262d, { roughness: 0.9 })
    hat.position.set(0.012, 1.07, -0.012)
    hat.rotation.set(-0.1, 0, -0.14)
    mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.016, 36), felt, hat)
    mesh(new THREE.TorusGeometry(0.17, 0.009, 8, 40), felt, hat, 0, 0.002, 0).rotation.x = Math.PI / 2
    mesh(new THREE.CylinderGeometry(0.112, 0.1, 0.17, 32), felt, hat, 0, 0.09, 0)
    mesh(new THREE.CylinderGeometry(0.1045, 0.1025, 0.036, 32), wool, hat, 0, 0.028, 0)
    mesh(new THREE.SphereGeometry(0.11, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), snowMaterial, hat, 0, 0.172, 0).scale.y = 0.24
    const holly = mat(0x2e7d32, { roughness: 0.7 })
    for (const side of [-1, 1]) {
      const leaf = mesh(new THREE.SphereGeometry(0.026, 10, 8), holly, hat, 0.05 + side * 0.022, 0.034, 0.098)
      leaf.scale.set(1, 0.5, 0.35)
      leaf.rotation.z = side * 0.5
    }
    for (const [x, y] of [[0.045, 0.036], [0.056, 0.03]] as const) mesh(new THREE.SphereGeometry(0.0095, 10, 8), wool, hat, x, y, 0.108)
    outfit.forEach((part) => fuse(part))
  }
  const snowmanDone = initial.sun && !options.reducedMotion && !lasts("snowman") ? { balls: 0, outfit: 0 } : { balls: BALLS.length, outfit: outfit.length }
  const rolling = mesh(ballGeometries[0]!, snowMaterial, world)
  rolling.rotation.order = "YXZ"
  rolling.visible = false
  function showSnowman() {
    if (shared.doing !== "snowman" && snowmanDone.balls > 0) {
      snowmanDone.balls = BALLS.length
      snowmanDone.outfit = outfit.length
    }
    rolling.visible = false
    snowman.visible = snowy
    balls.forEach((ball, i) => { ball.visible = i < snowmanDone.balls })
    outfit.forEach((part, i) => {
      const size = THREE.MathUtils.clamp(snowmanDone.outfit - i, 0, 1)
      part.visible = size > 0.01
      if (part.visible) part.scale.setScalar(size)
    })
  }

  let rolled = 0
  function buildSnowman(route: Outing, distance: number, doing: Doing | null, since: number, dt: number) {
    const { clamp, lerp, smoothstep } = THREE.MathUtils
    const packs = route.pauses.filter((one) => one.doing === "pack")
    const heaves = route.pauses.filter((one) => one.doing === "heave")
    const places = route.pauses.filter((one) => one.doing === "place")
    const passed = (at: number) => distance > at + 1e-4
    snowmanDone.balls = places.filter((one) => passed(one.at)).length
    const facing = person.rotation.y
    const crouch = (amount: number) => {
      legs.forEach(({ hip, knee }) => {
        hip.rotation.x = -0.75 * amount
        knee.rotation.x = 1.25 * amount
      })
      person.position.y -= 0.075 * amount
    }

    if (doing === "dress") {
      const step = clamp((since - 0.3) / DRESS_STEP, 0, outfit.length)
      const i = Math.min(Math.floor(step), outfit.length - 1)
      const reach = step < outfit.length ? Math.sin((step - i) * Math.PI) : 0
      snowmanDone.outfit = i + smoothstep(step - i, 0.45, 0.7)
      turnTo(person, Math.atan2(SNOWMAN[0] - person.position.x, SNOWMAN[1] - person.position.z), dt)
      torso.rotation.x = 0.22 * reach
      arms.forEach((arm, k) => {
        shaftPoint.set(k ? 0.1 : -0.1, lerp(0.5, DRESS_HEIGHTS[i]! - 0.07, reach), lerp(0.1, 0.33, reach))
        reachFor(arm, shaftPoint)
      })
      return
    }
    if (snowmanDone.balls === BALLS.length) {
      snowmanDone.outfit = passed(route.pauses.at(-1)!.at) ? outfit.length : 0
      return
    }
    const k = snowmanDone.balls
    const pack = packs[k]!
    if (distance < pack.at) {
      rolled = 0
      return
    }
    const { radius: full, y: rest } = BALLS[k]!
    const [heave, place] = [k ? heaves[k - 1]! : null, places[k]!]
    const end = (heave ?? place).at
    const grown = clamp((distance - pack.at) / (end - pack.at), 0, 1)
    const radius = doing === "pack" ? 0.09 * smoothstep(since, 0.2, PACK_SECONDS) : lerp(0.09, full, grown ** 0.7)
    const ahead = radius + 0.17
    const lifted = !heave ? 0 : doing === "heave" ? smoothstep(since, 0.25, HEAVE_SECONDS) : Number(passed(heave.at))
    const set = doing === "place" ? smoothstep(since, 0, k ? HEAVE_SECONDS * 0.9 : 0.5) : 0
    const forward = lerp(ahead, radius + 0.1, lifted)
    const height = lerp(radius * 0.88, 0.56, lifted)
    rolling.visible = radius > 0.005
    rolling.geometry = ballGeometries[k]!
    rolling.scale.setScalar(Math.max(radius, 0.001))
    rolling.position.set(
      lerp(person.position.x + Math.sin(facing) * forward, SNOWMAN[0], set),
      lerp(height, rest, set) + Math.sin(set * Math.PI) * (k ? 0.12 : 0),
      lerp(person.position.z + Math.cos(facing) * forward, SNOWMAN[1], set),
    )
    if (!doing && !lifted) rolled += dt * route.speed / Math.max(radius, 0.08)
    rolling.rotation.set(rolled, facing, 0)

    const low = 1 - lifted
    torso.rotation.x = lerp(0.12 + 0.2 * set, lerp(1.05, 0.62, radius / 0.3), low * (1 - set))
    if (doing) crouch(low * (1 - set) * (doing === "pack" ? Math.sin(clamp(since / PACK_SECONDS, 0, 1) * Math.PI) * 0.5 + 0.5 : 1))
    else if (low) person.position.y -= 0.03
    const patting = doing === "pack" ? Math.sin(since * 14) * 0.02 : 0
    person.updateWorldMatrix(true, true)
    arms.forEach((arm, i) => {
      const side = i ? 1 : -1
      shaftPoint.copy(rolling.position)
      person.worldToLocal(world.localToWorld(shaftPoint))
      shaftPoint.x += side * (radius * 0.85 + patting)
      shaftPoint.y += radius * 0.35 * low
      shaftPoint.z -= radius * 0.4
      reachFor(arm, shaftPoint)
    })
  }

  return { snowman, balls, rolling, outfit, showSnowman, snowmanDone, buildSnowman }
}

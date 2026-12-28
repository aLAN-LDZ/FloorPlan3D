import * as THREE from "three"
import { mat, mesh, type Stage } from "../stage"
import type { SeasonLook } from "../world/season"
import type { Person } from "./person"
import { tube, type Ring } from "./tube"

const { smoothstep } = THREE.MathUtils
const FUR = 0xb9793c
const CREAM = 0xe9d8bf
const EAR = 0x7b4a23

const fur = (color = FUR) => mat(color, { roughness: 0.95, envMapIntensity: 0.4 })
const [SIDE, BACK, BELLY] = [new THREE.Color(FUR), new THREE.Color(0x7d4c22), new THREE.Color(CREAM)]
const coat = (out: THREE.Color, height: number, light: number) => out.copy(SIDE).lerp(BACK, smoothstep(height, 0.02, 0.065) * 0.75).lerp(BELLY, light)
const tufts = (angle: number, t: number) => 1 + Math.sin(angle * 17 + t * 40) * 0.012 + Math.sin(angle * 9 - t * 63) * 0.012

const wateringCan = () => {
  const can = new THREE.Group()
  const tin = mat(0x0d9488, { roughness: 0.35, metalness: 0.4 })
  mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.1, 18), tin, can)
  mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.14, 8), tin, can, 0, 0.01, 0.1).rotation.x = 0.9
  mesh(new THREE.CylinderGeometry(0.024, 0.012, 0.02, 12), tin, can, 0, 0.055, 0.155).rotation.x = 0.9
  mesh(new THREE.TorusGeometry(0.045, 0.007, 8, 20, Math.PI), tin, can, 0, 0.05, 0).rotation.y = Math.PI / 2
  return can
}

export type Dog = ReturnType<typeof createDog>
export function createDog(stage: Stage, parts: { season: SeasonLook; person: Person }) {
  const { world } = stage
  const { winter } = parts.season
  const { arms } = parts.person

  const furry = mat(0xffffff, { vertexColors: true, roughness: 0.95, envMapIntensity: 0.4 })
  const dog = new THREE.Group()
  dog.visible = false
  world.add(dog)

  mesh(tube([
    [0, 0.222, -0.152, 0.003, 0.003], [0, 0.216, -0.143, 0.032, 0.034], [0, 0.208, -0.105, 0.052, 0.054], [0, 0.214, -0.045, 0.048, 0.047], [0, 0.205, 0.025, 0.054, 0.062],
    [0, 0.2, 0.08, 0.054, 0.066], [0, 0.222, 0.12, 0.043, 0.05], [0, 0.26, 0.142, 0.034, 0.037], [0, 0.295, 0.146, 0.03, 0.032], [0, 0.31, 0.145, 0.004, 0.004],
  ], { around: 40, along: 60, relief: tufts, color: (at, out) => {
    const chest = smoothstep(at.z, 0.09, 0.15) * (1 - smoothstep(at.y, 0.2, 0.275))
    coat(out, at.y - 0.2, Math.max(chest, 1 - smoothstep(at.y, 0.15, 0.175)))
  } }), furry, dog)

  const dogHead = new THREE.Group()
  dogHead.position.set(0, 0.29, 0.15)
  dog.add(dogHead)
  mesh(tube([
    [0, 0.004, -0.052, 0.003, 0.003], [0, 0.006, -0.043, 0.029, 0.028], [0, 0.011, -0.015, 0.043, 0.041], [0, 0.01, 0.014, 0.039, 0.037], [0, 0, 0.034, 0.029, 0.027],
    [0, -0.006, 0.055, 0.021, 0.0185], [0, -0.008, 0.078, 0.0185, 0.016], [0, -0.009, 0.096, 0.013, 0.012], [0, -0.009, 0.101, 0.002, 0.002],
  ], { around: 36, along: 48, color: (at, out) => {
    const muzzle = smoothstep(at.z, 0.03, 0.05)
    const blaze = (1 - smoothstep(Math.abs(at.x), 0.004, 0.011)) * smoothstep(at.z, -0.01, 0.02)
    coat(out, at.y * 1.4, Math.max(muzzle, blaze, 1 - smoothstep(at.y, -0.03, -0.018)))
  } }), furry, dogHead)
  const black = mat(0x17130f, { roughness: 0.35 })
  const jaw = new THREE.Group()
  jaw.position.set(0, -0.018, 0.03)
  jaw.rotation.x = 0.2
  dogHead.add(jaw)
  mesh(tube([[0, 0, -0.01, 0.004, 0.003], [0, -0.003, 0.004, 0.019, 0.009], [0, -0.004, 0.035, 0.014, 0.0065], [0, -0.003, 0.056, 0.009, 0.005], [0, -0.003, 0.061, 0.001, 0.001]]), fur(CREAM), jaw)
  mesh(tube([[0, 0.003, 0.01, 0.009, 0.002], [0, 0.005, 0.045, 0.0095, 0.0025], [0, 0.002, 0.063, 0.009, 0.0025], [0, -0.012, 0.069, 0.0075, 0.0025], [0, -0.019, 0.068, 0.001, 0.001]]), mat(0xd9808a, { roughness: 0.4 }), jaw)
  mesh(new THREE.SphereGeometry(0.0105, 16, 12), black, dogHead, 0, 0.0005, 0.0985).scale.set(1.15, 0.85, 0.8)
  for (const side of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.0088, 16, 12), mat(0x2a1a0e, { roughness: 0.08, clearcoat: 1 }), dogHead, side * 0.0225, 0.017, 0.031)
    mesh(new THREE.SphereGeometry(0.0016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), dogHead, side * 0.0235, 0.021, 0.0392).castShadow = false
    const brow = mesh(new THREE.SphereGeometry(0.008, 12, 10), fur(), dogHead, side * 0.021, 0.0265, 0.027)
    brow.scale.set(1.25, 0.55, 0.9)
    mesh(tube([
      [side * 0.028, 0.041, -0.012, 0.003, 0.004], [side * 0.041, 0.036, -0.012, 0.007, 0.016], [side * 0.051, 0.012, -0.007, 0.006, 0.021], [side * 0.051, -0.018, -0.001, 0.0055, 0.022],
      [side * 0.047, -0.04, 0.004, 0.0045, 0.014], [side * 0.046, -0.049, 0.006, 0.001, 0.002],
    ], { around: 20, along: 28 }), fur(EAR), dogHead)
  }
  mesh(new THREE.TorusGeometry(0.037, 0.0065, 10, 32), mat(0x8e3b34, { roughness: 0.6 }), dog, 0, 0.256, 0.14).rotation.x = 1.1
  mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.003, 18), mat(0xd9b75a, { metalness: 0.8, roughness: 0.3 }), dog, 0, 0.226, 0.176).rotation.x = Math.PI / 2 - 0.3

  const paw = (z: number, y: number): Ring[] => [[0, y, z - 0.016, 0.002, 0.002], [0, y, z - 0.012, 0.013, 0.01], [0, y - 0.001, z + 0.006, 0.0175, 0.011], [0, y - 0.003, z + 0.02, 0.014, 0.0085], [0, y - 0.004, z + 0.027, 0.002, 0.002]]
  const dogLegs = ([[-0.034, 0.088], [0.034, 0.088], [-0.036, -0.1], [0.036, -0.1]] as const).map(([x, z], i) => {
    const hind = i > 1
    const joint = (parent: THREE.Object3D, px: number, py: number, pz: number) => {
      const group = new THREE.Group()
      group.position.set(px, py, pz)
      parent.add(group)
      return group
    }
    const leg = joint(dog, x, 0.18, z)
    mesh(tube(hind
      ? [[0, 0.05, -0.004, 0.004, 0.004], [0, 0.035, -0.002, 0.019, 0.032], [0, 0, 0, 0.025, 0.042], [0, -0.045, 0.01, 0.02, 0.03], [0, -0.078, 0.014, 0.015, 0.018], [0, -0.094, 0.012, 0.003, 0.003]]
      : [[0, 0.045, 0.004, 0.004, 0.004], [0, 0.03, 0.003, 0.018, 0.028], [0, 0, 0, 0.021, 0.029], [0, -0.045, -0.003, 0.016, 0.019], [0, -0.08, 0, 0.0135, 0.0145], [0, -0.092, 0, 0.003, 0.003]]), fur(), leg)
    const lower = joint(leg, 0, -0.08, hind ? 0.013 : 0)
    mesh(tube(hind
      ? [[0, 0.012, 0, 0.004, 0.004], [0, 0, 0, 0.0145, 0.017], [0, -0.03, -0.022, 0.0115, 0.013], [0, -0.044, -0.031, 0.011, 0.013], [0, -0.065, -0.027, 0.0105, 0.011], [0, -0.084, -0.024, 0.011, 0.0115]]
      : [[0, 0.012, 0, 0.004, 0.004], [0, 0, 0, 0.0135, 0.0145], [0, -0.04, 0.001, 0.0115, 0.012], [0, -0.066, 0, 0.0125, 0.013], [0, -0.084, 0.003, 0.0115, 0.0115]]), fur(), lower)
    mesh(tube(paw(hind ? -0.018 : 0.006, -0.08)), fur(CREAM), lower)
    return { leg, lower }
  })
  const tail = new THREE.Group()
  tail.position.set(0, 0.235, -0.135)
  dog.add(tail)
  mesh(tube([
    [0, -0.014, 0.012, 0.006, 0.006], [0, 0.008, -0.018, 0.012, 0.013], [0, 0.04, -0.05, 0.013, 0.019], [0, 0.085, -0.066, 0.012, 0.021], [0, 0.122, -0.058, 0.009, 0.014], [0, 0.146, -0.044, 0.001, 0.001],
  ], { along: 32, relief: tufts, color: (at, out) => coat(out, 0.02, smoothstep(at.y, 0.1, 0.13)) }), furry, tail)

  const ball = mesh(new THREE.SphereGeometry(0.034, 16, 12), mat(0xef4444, { roughness: 0.5 }), world)
  ball.visible = false

  const canInHand = wateringCan()
  canInHand.position.set(0, -0.19, 0.03)
  canInHand.rotation.x = 1.85
  canInHand.visible = false
  arms[1]!.elbow.add(canInHand)
  const canOnGround = wateringCan()
  canOnGround.position.set(-1.1, 0.13, 3.72)
  canOnGround.rotation.y = 2.2
  canOnGround.visible = !winter
  world.add(canOnGround)
  const water = Array.from({ length: 12 }, () => {
    const drop = mesh(new THREE.SphereGeometry(0.009, 6, 6), new THREE.MeshBasicMaterial({ color: 0x9fd8ff }), world)
    drop.castShadow = drop.receiveShadow = false
    drop.visible = false
    return drop
  })

  return { canInHand, canOnGround, ball, water, dog, dogLegs, dogHead, tail }
}

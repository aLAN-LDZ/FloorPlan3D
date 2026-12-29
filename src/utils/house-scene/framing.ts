import * as THREE from "three"
import { CM, H, ROOMS, wx, wy, wz } from "./building/plan"
import { CUT } from "./building/solids"
import type { Stage } from "./stage"

const SECONDS = 1.1
const GLIDE = 4.2
const RUN_UP = 0.4
const HIDDEN = 0.14
const PITCH = [1.02, 1.36] as const
export const [TOP_DOWN, LOW] = [1.5, 0.74]
const FILL = 0.82
const NEAREST = 420 * CM

export interface Room { width: number; height: number; frame: number }

export function createFraming({ shared, world, camera, options }: Stage) {
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const framing = { value: 0 }
  const goal = { at: new THREE.Vector3(), far: 1, yaw: 0, pitch: 0 }
  const now = { at: new THREE.Vector3(), far: 1, yaw: 0, pitch: 0, eye: new THREE.Vector3() }
  const aheadOf = (yaw: number, pitch: number, to = new THREE.Vector3()) => to.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  let aimed = ""
  let gliding = 0
  const ahead = new THREE.Vector3()

  function aim(id: string, free: Room) {
    const room = ROOMS.find((one) => one.id === id)
    if (!room) return
    const floor = room.level === "ground" ? H.ground : H.upper
    const corners = room.inside.flatMap(([x0, x1, z0, z1]) => [x0, x1].flatMap((x) => [z0, z1].flatMap((z) => [floor, CUT[room.level]].map((h) => new THREE.Vector3(wx(x), wy(h), wz(z))))))
    const { turn: turned = 0, tilt = 0 } = shared.state.planLook ?? {}
    const turn = turned + room.side
    goal.yaw = turn * Math.PI / 2
    const along = turn % 2 ? 0 : 2
    const depth = Math.max(...room.inside.map((rect) => rect[along + 1]!)) - Math.min(...room.inside.map((rect) => rect[along]!))
    goal.pitch = [THREE.MathUtils.clamp(Math.atan((CUT[room.level] - floor) / (HIDDEN * depth)), ...PITCH), TOP_DOWN, LOW][tilt]!
    const ahead = aheadOf(goal.yaw, goal.pitch)
    const right = new THREE.Vector3(Math.cos(goal.yaw), 0, -Math.sin(goal.yaw))
    const up = new THREE.Vector3().crossVectors(right, ahead)
    const middle = new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3())
    const [wide, high] = [tan * Math.max(free.width, 80) / free.frame * FILL, tan * Math.max(free.height, 80) / free.frame * FILL]
    const eye = middle.clone().addScaledVector(ahead, -8)
    const to = new THREE.Vector3()
    for (let i = 0; i < 24; i++) {
      const seen = corners.map((one) => {
        to.copy(one).sub(eye)
        const far = to.dot(ahead)
        return [to.dot(right) / far, to.dot(up) / far] as const
      })
      const [x0, x1, y0, y1] = [0, 1].flatMap((k) => [Math.min(...seen.map((one) => one[k]!)), Math.max(...seen.map((one) => one[k]!))]) as [number, number, number, number]
      const far = to.copy(middle).sub(eye).dot(ahead)
      const ratio = Math.max((x1 - x0) / 2 / wide, (y1 - y0) / 2 / high, NEAREST / far)
      eye.addScaledVector(right, (x0 + x1) / 2 * far).addScaledVector(up, (y0 + y1) / 2 * far).addScaledVector(ahead, -far * (ratio - 1))
    }
    goal.far = to.copy(middle).sub(eye).dot(ahead)
    goal.at.copy(eye).addScaledVector(ahead, goal.far)
  }

  function easeFraming(dt: number, free: Room) {
    const id = shared.state.plan ?? null
    if (id) {
      const { turn = 0, tilt = 0 } = shared.state.planLook ?? {}
      const key = [id, turn, tilt, Math.round(free.width), Math.round(free.height), Math.round(free.frame)].join()
      if (key !== aimed) {
        aimed = key
        gliding = 0
        aim(id, free)
      }
      gliding = Math.min(gliding + dt, RUN_UP)
      const step = framing.value === 0 || options.reducedMotion ? 1 : Math.min(1, dt * GLIDE * THREE.MathUtils.smoothstep(gliding, 0, RUN_UP))
      now.at.lerp(goal.at, step)
      for (const one of ["far", "yaw", "pitch"] as const) now[one] += (goal[one] - now[one]) * step
      now.eye.copy(now.at).addScaledVector(aheadOf(now.yaw, now.pitch, ahead), -now.far)
    }
    const wanted = Number(!!id && shared.indoors === 0)
    const step = options.reducedMotion ? 1 : dt / SECONDS
    framing.value += THREE.MathUtils.clamp(wanted - framing.value, -step, step)
    if (!id && !framing.value) aimed = ""
  }
  const turn = new THREE.Quaternion()
  const tilt = new THREE.Quaternion()
  const angle = new THREE.Euler(0, 0, 0, "YXZ")
  const eye = new THREE.Vector3()
  function placeOver() {
    if (!framing.value) return
    const t = THREE.MathUtils.smoothstep(framing.value, 0, 1)
    camera.position.lerp(world.localToWorld(eye.copy(now.eye)), t)
    camera.quaternion.slerp(world.getWorldQuaternion(turn).multiply(tilt.setFromEuler(angle.set(-now.pitch, now.yaw, 0, "YXZ"))), t)
  }
  return { framing, easeFraming, placeOver, planEye: now.eye }
}

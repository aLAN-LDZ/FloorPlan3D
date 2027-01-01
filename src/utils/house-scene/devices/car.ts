import * as THREE from "three"
import { CAR_TURN, CAR_X, CAR_Z, edgeZ, FLOW, GATE_RADIUS, ISLAND_Z, SEDAN_TURN, SEDAN_X, SEDAN_Z, WALLBOX } from "../constants"
import { GROUNDS, LAND, placed } from "../building/plan"
import { alongWay } from "../house/drive"
import { GATE_IN } from "../world/spread"
import { box, mat, mesh, type Stage } from "../stage"
import { createCarModel, SEDAN, SUV } from "./car-model"
import { freeRoute, leaving, straight, type CarKey } from "./ways"

export type { CarKey }
export const DRIVE_OUT = 5.9
const EDGE = GATE_RADIUS - 0.12

export type Car = ReturnType<typeof createCar>
export function createCar(stage: Stage) {
  const { world, spread } = stage

  const sedan = createCarModel(stage, SEDAN)
  sedan.car.position.set(SEDAN_X, 0.05, SEDAN_Z)
  sedan.car.rotation.y = SEDAN_TURN
  sedan.finish()
  world.add(sedan.car)

  const suv = createCarModel(stage, SUV)
  suv.car.position.set(CAR_X, 0.05, CAR_Z)
  suv.car.rotation.y = CAR_TURN
  suv.finish()
  world.add(suv.car)

  const wallbox = new THREE.Group()
  const [boxX, boxZ] = WALLBOX.put(0, 0.045)
  wallbox.position.set(boxX, 0.86, boxZ)
  wallbox.rotation.y = WALLBOX.turn
  world.add(wallbox)
  mesh(box(0.17, 0.26, 0.09), mat(0xf1f3f5, { roughness: 0.35, clearcoat: 0.5 }), wallbox)
  const wallboxLed = mat(FLOW.car, { emissive: FLOW.car, emissiveIntensity: 0 })
  mesh(box(0.09, 0.02, 0.02), wallboxLed, wallbox, 0, 0.06, 0.045).castShadow = false
  const plug = suv.port.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), CAR_TURN).add(suv.car.position)

  const gone: Record<CarKey, number> = { sedan: placed("sedan") ? 0 : DRIVE_OUT, suv: placed("suv") ? 0 : DRIVE_OUT }
  const cars = ([["sedan", sedan.car], ["suv", suv.car]] as const).map(([key, car]) => {
    const edge = new THREE.Plane(new THREE.Vector3(), 100)
    car.userData.edge = edge
    const x = car.position.x
    const middle = new THREE.Vector3(0, 0, ISLAND_Z)
    const out = new THREE.Vector3(car.position.x, 0, Math.sqrt(Math.max(EDGE ** 2 - car.position.x ** 2, 0.01)))
    const front = LAND?.frontAt(x)
    const farther = front ? Math.max(front.z - edgeZ(x), -DRIVE_OUT + 0.5) : 0
    const far = front ? new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(-Math.sin(front.angle), 0, -Math.cos(front.angle)), new THREE.Vector3(x, 0, front.z - GATE_IN - 0.12)) : null
    return { far, farther, key, car, edge, home: car.position.z, drives: straight(key), free: freeRoute(key), at: car.position.clone(), turn: car.rotation.y, gate: new THREE.Plane().setFromNormalAndCoplanarPoint(out.clone().normalize().negate(), out.add(middle)) }
  })
  const scale = suv.car.scale.x
  const cut = new THREE.Vector3()
  function moveFreely(key: CarKey, car: THREE.Object3D, edge: THREE.Plane, at: THREE.Vector3, turn: number) {
    const way = gone[key] ? leaving(key, spread.uniform.value > 0.5) : null
    const size = gone[key] ? 1 : spread.shown(at.x, at.z)
    car.scale.setScalar(Math.max(size, 0.001) * scale)
    edge.set(edge.normal, 100)
    if (!way) {
      car.position.copy(at)
      car.rotation.y = turn
      car.visible = gone[key] < 0.02 && size > 0.01
      return
    }
    const { x, z, angle } = alongWay(way, gone[key] / DRIVE_OUT)
    const heading = Math.atan2(Math.sin(angle + (way.reversed ? Math.PI : 0) - turn), Math.cos(angle + (way.reversed ? Math.PI : 0) - turn))
    car.position.set(x, at.y, z)
    car.rotation.y = turn + heading * THREE.MathUtils.smoothstep(gone[key] * way.length / DRIVE_OUT, 0, 0.6)
    car.visible = gone[key] < DRIVE_OUT
    const { exit } = way
    if (Math.hypot(x - exit.x, z - exit.z) > 2.6) return
    edge.normal.set(-Math.sin(exit.angle), 0, -Math.cos(exit.angle))
    edge.setFromNormalAndCoplanarPoint(edge.normal, cut.set(exit.x, 0, exit.z).addScaledVector(edge.normal, 0.12)).applyMatrix4(world.matrixWorld)
  }
  const gateFor = (key: CarKey) => {
    if (freeRoute(key)) return leaving(key, spread.uniform.value > 0.5)?.gate ?? -1
    const x = key === "suv" ? CAR_X : SEDAN_X
    return straight(key) ? GROUNDS.gates.findIndex(({ from, to }) => x > from && x < to) : GROUNDS.gates.length ? 0 : -1
  }
  const lengthFor = (key: CarKey) => (freeRoute(key) ? leaving(key, spread.uniform.value > 0.5)?.length ?? DRIVE_OUT : DRIVE_OUT)
  function moveCars() {
    const value = spread.uniform.value
    for (const { key, car, edge, gate, home, drives, far, farther, free, at, turn } of cars) {
      if (free) {
        moveFreely(key, car, edge, at, turn)
        continue
      }
      if (!drives) {
        car.visible = gone[key] < 0.02
        continue
      }
      car.position.z = home + gone[key] * (1 + (farther * value) / DRIVE_OUT)
      car.visible = gone[key] < DRIVE_OUT
      if (gone[key]) edge.copy(value > 0.5 && far ? far : gate).applyMatrix4(world.matrixWorld)
      else edge.set(edge.normal, 100)
    }
  }

  return { gone, gateFor, lengthFor, moveCars, wallbox, wallboxLed, plug }
}

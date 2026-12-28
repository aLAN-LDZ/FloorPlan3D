import * as THREE from "three"
import { CAR_X, CAR_Z, FLOW, GATE_RADIUS, ISLAND_Z, onDriveway, SEDAN_X, SEDAN_Z, WALLBOX } from "../constants"
import { placed } from "../building/plan"
import { box, mat, mesh, type Stage } from "../stage"
import { createCarModel, SEDAN, SUV } from "./car-model"

export type CarKey = "sedan" | "suv"
export const DRIVE_OUT = 5.9
const EDGE = GATE_RADIUS - 0.12

export type Car = ReturnType<typeof createCar>
export function createCar(stage: Stage) {
  const { world } = stage

  const sedan = createCarModel(stage, SEDAN)
  sedan.car.position.set(SEDAN_X, 0.05, SEDAN_Z)
  sedan.finish()
  world.add(sedan.car)

  const suv = createCarModel(stage, SUV)
  suv.car.position.set(CAR_X, 0.05, CAR_Z)
  suv.finish()
  world.add(suv.car)

  const wallbox = new THREE.Group()
  wallbox.position.set(WALLBOX.x, 0.86, WALLBOX.z + 0.045)
  world.add(wallbox)
  mesh(box(0.17, 0.26, 0.09), mat(0xf1f3f5, { roughness: 0.35, clearcoat: 0.5 }), wallbox)
  const wallboxLed = mat(FLOW.car, { emissive: FLOW.car, emissiveIntensity: 0 })
  mesh(box(0.09, 0.02, 0.02), wallboxLed, wallbox, 0, 0.06, 0.045).castShadow = false
  const plug = suv.port.clone().add(suv.car.position)

  const gone: Record<CarKey, number> = { sedan: placed("sedan") ? 0 : DRIVE_OUT, suv: placed("suv") ? 0 : DRIVE_OUT }
  const cars = ([["sedan", sedan.car], ["suv", suv.car]] as const).map(([key, car]) => {
    const edge = new THREE.Plane(new THREE.Vector3(), 100)
    car.userData.edge = edge
    const middle = new THREE.Vector3(0, 0, ISLAND_Z)
    const out = new THREE.Vector3(car.position.x, 0, Math.sqrt(Math.max(EDGE ** 2 - car.position.x ** 2, 0.01)))
    return { key, car, edge, home: car.position.z, drives: onDriveway(car.position.x, car.position.z), gate: new THREE.Plane().setFromNormalAndCoplanarPoint(out.clone().normalize().negate(), out.add(middle)) }
  })
  function moveCars() {
    for (const { key, car, edge, gate, home, drives } of cars) {
      if (!drives) {
        car.visible = gone[key] < 0.02
        continue
      }
      car.position.z = home + gone[key]
      car.visible = gone[key] < DRIVE_OUT
      if (gone[key]) edge.copy(gate).applyMatrix4(world.matrixWorld)
      else edge.set(edge.normal, 100)
    }
  }

  return { gone, moveCars, wallbox, wallboxLed, plug }
}

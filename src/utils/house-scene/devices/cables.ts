import * as THREE from "three"
import { CM, H, PATIO_TOP, wx, wy, wz } from "../building/plan"
import { EQUIPMENT, FLOW, IDLE_W, POWER_BOX, WALLBOX, WALL_X } from "../constants"
import { mat, mesh, type Stage } from "../stage"
import { WATER_PATH } from "./water"
import type { Car } from "./car"
import { besidePort, freeRoute, REARRANGED, walkTo } from "./ways"

type Point = [x: number, y: number, z: number]

function route(...points: Point[]) {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const at = points.map((p) => new THREE.Vector3(...p))
  let from = at[0]!
  for (let i = 1; i < at.length - 1; i++) {
    const corner = at[i]!
    const radius = Math.min(0.12, 0.4 * corner.distanceTo(at[i - 1]!), 0.4 * corner.distanceTo(at[i + 1]!))
    const towards = (other: THREE.Vector3) => other.clone().sub(corner).setLength(radius).add(corner)
    const [before, after] = [towards(at[i - 1]!), towards(at[i + 1]!)]
    path.add(new THREE.LineCurve3(from, before))
    path.add(new THREE.QuadraticBezierCurve3(before, corner, after))
    from = after
  }
  path.add(new THREE.LineCurve3(from, at.at(-1)!))
  return path
}
const PULSE_GAP = 1.1
const SHORT_GAP = 0.4

export type Cables = ReturnType<typeof createCables>
export function createCables(stage: Stage, parts: { car: Car }) {
  const { texture, world, textures, shared } = stage

  const pulseMap = texture(256, [1, 1], (g, s) => {
    const tail = g.createLinearGradient(0, 0, s, 0)
    tail.addColorStop(0, "#000")
    tail.addColorStop(0.45, "#000")
    tail.addColorStop(0.92, "#fff")
    tail.addColorStop(0.97, "#fff")
    tail.addColorStop(1, "#000")
    g.fillStyle = tail
    g.fillRect(0, 0, s, s)
  }, false)
  function cable(path: THREE.Curve<THREE.Vector3>, color: number, radius = 0.032, gap = PULSE_GAP) {
    const group = new THREE.Group()
    group.userData.cut = true
    world.add(group)
    const length = path.getLength()
    const tube = (r: number) => new THREE.TubeGeometry(path, Math.ceil(length * 26), r, 10)
    mesh(tube(radius), mat(0x3b4452, { roughness: 0.5 }), group)
    const pulse = pulseMap.clone()
    pulse.needsUpdate = true
    textures.push(pulse)
    const layers = [[1.3, 1], [3, 0.3]].map(([wider, opacity]) => {
      const material = new THREE.MeshBasicMaterial({ color, alphaMap: pulse, transparent: true, depthWrite: false, toneMapped: false })
      const layer = mesh(tube(radius * wider!), material, group)
      layer.castShadow = layer.receiveShadow = false
      return { layer, material, opacity: opacity! }
    })
    return (present: boolean, amount: number, travelled: number, back = false) => {
      group.visible = present
      const strength = present && shared.intro === 1 ? amount : 0
      for (const { layer, material, opacity } of layers) {
        layer.visible = strength > 0.02
        material.opacity = opacity * strength
      }
      pulse.repeat.x = (back ? -1 : 1) * length / gap
      pulse.offset.x = ((back ? 1 : -1) * travelled / gap) % 1
    }
  }

  const travelled = { pv: 0, battery: 0, grid: 0, home: 0, car: 0, heatPump: 0, water: 0 }
  function powerFlow(key: keyof typeof travelled, watts: number, dt: number): [amount: number, travelled: number, back: boolean] {
    const flowing = Math.abs(watts) > IDLE_W
    if (flowing) travelled[key] += Math.sign(watts) * dt * (0.3 + 2.2 * Math.sqrt(Math.min(Math.abs(watts) / 10_000, 1)))
    return [Number(flowing), travelled[key], watts < 0]
  }

  const { inverter: AT, wall, battery, scale } = EQUIPMENT
  const inGarage = (x: number, h: number, out = 7): Point => [wx(x), wy(h), wz(wall + out)]
  const [TOP, BOTTOM] = [150, 43]
  const throughCeiling = (x: number, color: number, up = false) => {
    const ends: Point[] = [[wx(x), wy(H.ceiling + 6), wz(wall + 7)], inGarage(x, TOP)]
    return cable(route(...(up ? ends.reverse() : ends)), color, 0.02)
  }
  const pvCables = [AT - 4, AT + 8].map((x) => throughCeiling(x, FLOW.pv))
  const gridDrop = throughCeiling(AT + 20, FLOW.grid)
  const homeDrop = throughCeiling(AT + 32, FLOW.home, true)
  const side = battery + 0.44 * scale / CM
  const batteryCable = cable(route(inGarage(AT - 27, BOTTOM), inGarage(AT - 27, 20), inGarage(side + 14, 20), inGarage(side + 14, 60, 30), inGarage(side - 3, 60, 36)), FLOW.battery, 0.024)
  const { y: boxY, z: boxZ, height, depth, apart } = POWER_BOX
  const toGround = (side: number, color: number, up: boolean) => {
    const ends = [boxY - height / 2 - 0.03, wy(PATIO_TOP) - 0.02].map((y) => new THREE.Vector3(WALL_X + depth / 2, y, boxZ + side * apart))
    const [from, to] = (up ? ends.reverse() : ends) as [THREE.Vector3, THREE.Vector3]
    return cable(new THREE.LineCurve3(from, to), color, 0.022, SHORT_GAP)
  }
  const homeCable = toGround(1, FLOW.home, false)
  const gridCable = toGround(-1, FLOW.grid, true)
  const { plug } = parts.car
  const lying = (): THREE.Vector3[] => {
    const [from, to] = [[WALLBOX.x - 0.02, WALLBOX.z + 0.45], besidePort([plug.x, plug.z], 0.2)] as const
    return [...walkTo(to, from).map(([x, z]) => new THREE.Vector3(x, 0.09, z)), plug.clone()]
  }
  const plugCable = cable(new THREE.CatmullRomCurve3(freeRoute("suv") && REARRANGED ? [new THREE.Vector3(WALLBOX.x, 0.76, WALLBOX.z + 0.09), new THREE.Vector3(WALLBOX.x - 0.03, 0.16, WALLBOX.z + 0.31), ...lying()] : [
    new THREE.Vector3(WALLBOX.x, 0.76, WALLBOX.z + 0.09), new THREE.Vector3(WALLBOX.x - 0.03, 0.16, WALLBOX.z + 0.31), new THREE.Vector3(WALLBOX.x - 0.02, 0.08, 1.7),
    new THREE.Vector3(plug.x + 0.2, 0.12, plug.z - 0.15), plug.clone().setX(plug.x + 0.02),
  ]), FLOW.car, 0.022)

  const waterPipe = cable(new THREE.LineCurve3(...(WATER_PATH.map((one) => new THREE.Vector3(...one)) as [THREE.Vector3, THREE.Vector3])), 0x22d3ee, 0.022, SHORT_GAP)

  return { travelled, powerFlow, plugCable, batteryCable, pvCables, homeCable, homeDrop, gridCable, gridDrop, waterPipe }
}

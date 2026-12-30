import * as THREE from "three"
import { fuse } from "../fuse"
import { mat } from "../stage"
import { CM, GARAGE_DOORS, H, wx, wy, wz, type Opening } from "./plan"
import type { Solids } from "./solids"

const SEGMENTS = 5
const BEND_FROM = 212
const RADIUS = 38

function onTrack(s: number, TRACK_Z: number): [h: number, z: number] {
  const straight = BEND_FROM - H.garageFloor
  if (s < straight) return [H.garageFloor + s, TRACK_Z]
  const turn = (s - straight) / RADIUS
  if (turn < Math.PI / 2) return [BEND_FROM + RADIUS * Math.sin(turn), TRACK_Z - RADIUS * (1 - Math.cos(turn))]
  return [BEND_FROM + RADIUS, TRACK_Z - RADIUS - (s - straight - RADIUS * Math.PI / 2)]
}

export function createGarageDoor(home: THREE.Object3D, { block }: Solids, surface: (color: number, extra?: Parameters<typeof mat>[1]) => THREE.Material) {
  const garageDoor = new THREE.Group()
  home.add(garageDoor)
  const doors = GARAGE_DOORS.map((one) => createDoor(garageDoor, block, surface, one))
  return { garageDoor, moveGarageDoor: (index: number, open: number) => doors[index]?.move(open), garageAt: () => doors.reduce((sum, { at }, i) => sum + at() * (1 + i * 0.37), 0) }
}
function createDoor(garageDoor: THREE.Group, block: Solids["block"], surface: Parameters<typeof createGarageDoor>[2], { from: left, to: right, top, middle: line, thick }: Opening) {
  const TRACK_Z = line - thick / 2 - 6
  const HEIGHT = (top ?? H.garageDoor) + 5 - H.garageFloor
  const [w, h] = [(right - left + 8) * CM, (HEIGHT / SEGMENTS) * CM]
  const skin = surface(0x343a42, { metalness: 0.35, roughness: 0.5 })
  const groove = surface(0x1a1e23, { roughness: 0.7 })
  const segments = Array.from({ length: SEGMENTS }, () => {
    const segment = new THREE.Group()
    segment.position.x = wx((left + right) / 2)
    garageDoor.add(segment)
    const part = (height: number, depth: number, y: number, material: THREE.Material) => {
      const one = new THREE.Mesh(new THREE.BoxGeometry(w, height, depth).translate(0, y, 0), material)
      one.castShadow = one.receiveShadow = true
      segment.add(one)
    }
    part(h, 3 * CM, h / 2, groove)
    const gap = 1.4 * CM
    for (const half of [0, 1]) part(h / 2 - gap, 4.6 * CM, (half + 0.5) * h / 2, skin)
    fuse(segment)
    segment.children.forEach((one) => { one.userData.loose = true })
    return segment
  })

  const rail = { material: mat(0x9aa3ac, { metalness: 0.7, roughness: 0.35 }) }
  const drive = { material: mat(0x2b3038, { roughness: 0.5 }) }
  for (const x of [left - 9, right + 5]) {
    block([x, x + 4, TRACK_Z - 3, TRACK_Z + 3], H.garageFloor, BEND_FROM, rail)
    block([x, x + 4, TRACK_Z - RADIUS - HEIGHT, TRACK_Z - RADIUS], BEND_FROM + RADIUS - 3, BEND_FROM + RADIUS + 3, rail)
    for (let i = 0; i < 5; i++) {
      const [[h0, z0], [h1, z1]] = [i, i + 1].map((one) => onTrack(BEND_FROM - H.garageFloor + one / 5 * RADIUS * Math.PI / 2, TRACK_Z)) as [[number, number], [number, number]]
      block([x, x + 4, Math.min(z0, z1) - 3, Math.max(z0, z1) + 3], Math.min(h0, h1), Math.max(h0, h1), rail)
    }
  }
  const middle = (left + right) / 2
  block([middle - 2, middle + 2, TRACK_Z - 305, TRACK_Z - 5], 268, 272, rail)
  block([middle - 14, middle + 14, TRACK_Z - 345, TRACK_Z - 303], 262, 280, drive)

  let shown = -1
  function move(open: number) {
    if (Math.abs(open - shown) < 1e-4) return
    shown = open
    segments.forEach((segment, i) => {
      const from = open * HEIGHT + i * HEIGHT / SEGMENTS
      const [[h0, z0], [h1, z1]] = [onTrack(from, TRACK_Z), onTrack(from + HEIGHT / SEGMENTS, TRACK_Z)]
      segment.position.y = wy(h0)
      segment.position.z = wz(z0)
      segment.rotation.x = Math.atan2(z1 - z0, h1 - h0)
    })
  }
  move(0)
  return { move, at: () => shown }
}

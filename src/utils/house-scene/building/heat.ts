import * as THREE from "three"
import { heatColor } from "~/utils/heat-ramp"
import type { Stage } from "../stage"
import { BOUNDS, CM, floorOf, type Level, LEVELS, mainRect, type Room, ROOMS, SPACES, wx, wy, wz } from "./plan"

const FADE_SECONDS = 0.6
const CELL = 12
const [LEFT, , BACK] = BOUNDS
const [COLUMNS, ROWS] = [Math.ceil((BOUNDS[1] - LEFT) / CELL), Math.ceil((BOUNDS[3] - BACK) / CELL)]
const BLUR = 8
const BLEND = 34

function smear(values: Float32Array, mask: Uint8Array, reach = BLUR) {
  const fall = Float32Array.from({ length: reach + 1 }, (_, i) => Math.exp(-((i / reach) ** 2) * 2.5))
  for (const [step, count, lines, stride] of [[1, COLUMNS, ROWS, COLUMNS], [COLUMNS, ROWS, COLUMNS, 1]] as const) {
    const from = values.slice()
    for (let line = 0; line < lines; line++) for (let i = 0; i < count; i++) {
      const at = line * stride + i * step
      if (!mask[at]) continue
      let [sum, weight] = [0, 0]
      for (let k = Math.max(i - reach, 0); k <= Math.min(i + reach, count - 1); k++) {
        const other = line * stride + k * step
        if (!mask[other]) continue
        const w = fall[Math.abs(k - i)]!
        sum += from[other]! * w
        weight += w
      }
      values[at] = sum / weight
    }
  }
}

export function createHeat({ world, shared, options }: Stage) {
  const floors = LEVELS.map((level) => {
    const pixels = new Uint8Array(COLUMNS * ROWS * 4)
    const map = new THREE.DataTexture(pixels, COLUMNS, ROWS)
    map.colorSpace = THREE.SRGBColorSpace
    map.magFilter = map.minFilter = THREE.LinearFilter
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    const [w, d] = [COLUMNS * CELL, ROWS * CELL]
    const geometry = new THREE.PlaneGeometry(w * CM, d * CM).rotateX(-Math.PI / 2)
    const uv = geometry.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
    const floor = new THREE.Mesh(geometry, material)
    floor.position.set(wx(LEFT + w / 2), wy(floorOf(level) + 5), wz(BACK + d / 2))
    floor.visible = false
    world.add(floor)
    return { level, floor, material, map, pixels }
  })

  const blank = () => new Float32Array(COLUMNS * ROWS)
  function eachCell(room: Room, visit: (at: number, u: number, v: number) => void) {
    const [x0, x1, z0, z1] = mainRect(room)
    for (const [a, b, c, e] of room.inside) {
      for (let row = Math.floor((c - BACK) / CELL); row < Math.ceil((e - BACK) / CELL); row++) for (let column = Math.floor((a - LEFT) / CELL); column < Math.ceil((b - LEFT) / CELL); column++) {
        visit(row * COLUMNS + column, (LEFT + (column + 0.5) * CELL - (x0 + x1) / 2) / (x1 - x0), (BACK + (row + 0.5) * CELL - (z0 + z1) / 2) / (z1 - z0))
      }
    }
  }

  function blendRooms(heat: Record<string, number>, level: Level) {
    const [own, near, pull, known] = [blank(), blank(), blank(), new Uint8Array(COLUMNS * ROWS)]
    for (const room of ROOMS) {
      const value = heat[room.id]
      if (room.level !== level || value === undefined) continue
      eachCell(room, (at, u, v) => {
        own[at] = near[at] = value
        known[at] = 1
        pull[at] = Math.max(1 - 4 * u * u, 0) * Math.max(1 - 4 * v * v, 0)
      })
    }
    smear(near, known, BLEND)
    return near.map((value, at) => value + (own[at]! - value) * pull[at]!)
  }

  function paint(heat: Record<string, number>, blend: boolean) {
    for (const { level, map, pixels } of floors) {
      pixels.fill(0)
      const blended = blend ? blendRooms(heat, level) : null
      for (const rooms of SPACES) {
        if (rooms[0]!.level !== level) continue
        const [warmth, known, mask] = [blank(), blank(), new Uint8Array(COLUMNS * ROWS)]
        for (const room of rooms) {
          const value = heat[room.id]
          eachCell(room, (at, u, v) => {
            mask[at] = 1
            if (value === undefined) return
            warmth[at] = blended ? blended[at]! : value * (0.5 + 0.5 * Math.exp(-(u * u + v * v) * 5))
            known[at] = 1
          })
        }
        const exact = blended && known.slice()
        smear(warmth, mask)
        smear(known, mask)
        for (let at = 0; at < mask.length; at++) {
          if (!mask[at] || known[at]! < 0.02) continue
          const share = exact?.[at] ? blended![at]! : warmth[at]! / known[at]!
          pixels.set([...heatColor(share), Math.min(known[at]!, 1) * (blended ? 0.62 : 0.42 + 0.4 * share) * 255], at * 4)
        }
      }
      map.needsUpdate = true
    }
  }

  let painted: Record<string, number> | null = null
  function showHeat(dt: number) {
    const { view, room, heat, heatBlend } = shared.state
    if (heat && heat !== painted) paint(painted = heat, !!heatBlend)
    const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
    for (const { level, floor, material } of floors) {
      const goal = Number(!!heat && view === level && shared.cutSettled && !room && shared.indoors < 0.3)
      material.opacity += THREE.MathUtils.clamp(goal - material.opacity, -step, step)
      floor.visible = material.opacity > 0.005
    }
  }
  return { showHeat }
}

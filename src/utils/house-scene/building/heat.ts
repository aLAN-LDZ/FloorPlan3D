import * as THREE from "three"
import { heatColor } from "~/utils/heat-ramp"
import type { Stage } from "../stage"
import { BOUNDS, CM, floorOf, LEVELS, mainRect, SPACES, wx, wy, wz } from "./plan"

const FADE_SECONDS = 0.6
const CELL = 12
const [LEFT, , BACK] = BOUNDS
const [COLUMNS, ROWS] = [Math.ceil((BOUNDS[1] - LEFT) / CELL), Math.ceil((BOUNDS[3] - BACK) / CELL)]
const BLUR = 8

function smear(values: Float32Array, mask: Uint8Array) {
  for (const [step, count, lines, stride] of [[1, COLUMNS, ROWS, COLUMNS], [COLUMNS, ROWS, COLUMNS, 1]] as const) {
    const from = values.slice()
    for (let line = 0; line < lines; line++) for (let i = 0; i < count; i++) {
      const at = line * stride + i * step
      if (!mask[at]) continue
      let [sum, weight] = [0, 0]
      for (let k = Math.max(i - BLUR, 0); k <= Math.min(i + BLUR, count - 1); k++) {
        const other = line * stride + k * step
        if (!mask[other]) continue
        const w = Math.exp(-(((k - i) / BLUR) ** 2) * 2.5)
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

  function paint(heat: Record<string, number>, even: boolean) {
    for (const { level, map, pixels } of floors) {
      pixels.fill(0)
      for (const rooms of SPACES) {
        if (rooms[0]!.level !== level) continue
        const [warmth, known, mask] = [new Float32Array(COLUMNS * ROWS), new Float32Array(COLUMNS * ROWS), new Uint8Array(COLUMNS * ROWS)]
        for (const room of rooms) {
          const value = heat[room.id]
          const [x0, x1, z0, z1] = mainRect(room)
          for (const [a, b, c, e] of room.inside) {
            for (let row = Math.floor((c - BACK) / CELL); row < Math.ceil((e - BACK) / CELL); row++) for (let column = Math.floor((a - LEFT) / CELL); column < Math.ceil((b - LEFT) / CELL); column++) {
              const at = row * COLUMNS + column
              mask[at] = 1
              if (value === undefined) continue
              const [u, v] = [(LEFT + (column + 0.5) * CELL - (x0 + x1) / 2) / (x1 - x0), (BACK + (row + 0.5) * CELL - (z0 + z1) / 2) / (z1 - z0)]
              warmth[at] = even ? value : value * (0.5 + 0.5 * Math.exp(-(u * u + v * v) * 5))
              known[at] = 1
            }
          }
        }
        smear(warmth, mask)
        smear(known, mask)
        for (let at = 0; at < mask.length; at++) {
          if (!mask[at] || known[at]! < 0.02) continue
          const share = warmth[at]! / known[at]!
          pixels.set([...heatColor(share), Math.min(known[at]!, 1) * (even ? 0.6 : 0.42 + 0.4 * share) * 255], at * 4)
        }
      }
      map.needsUpdate = true
    }
  }

  let painted: Record<string, number> | null = null
  function showHeat(dt: number) {
    const { view, room, heat, heatEven } = shared.state
    if (heat && heat !== painted) paint(painted = heat, !!heatEven)
    const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
    for (const { level, floor, material } of floors) {
      const goal = Number(!!heat && view === level && shared.cutSettled && !room && shared.indoors < 0.3)
      material.opacity += THREE.MathUtils.clamp(goal - material.opacity, -step, step)
      floor.visible = material.opacity > 0.005
    }
  }
  return { showHeat }
}

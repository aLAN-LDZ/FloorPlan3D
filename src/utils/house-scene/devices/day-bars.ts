import { HOUSE } from "../building/plan"
import { MOUNTS, WALL_X } from "../constants"
import { box, mat, mesh, type Stage } from "../stage"
import type { SceneLabel, SceneState } from "../types"

const FULL_HEIGHT = 0.75
const STUB = 0.025

type Row = { from: [x: number, z: number]; step: [x: number, z: number]; width: number }
const BY_WALL: Row = { from: [WALL_X + 1.3, 2.2], step: [0, -0.2], width: 0.13 }
const spread = (key: "heatPump" | "powerBox", out: number, width: number): Row => {
  const { put } = MOUNTS[key]
  const [from, next] = [put(-2.3, out), put(-2.1, out)]
  return { from: [...from], step: [next[0] - from[0], next[1] - from[1]], width }
}
const moved = HOUSE.equipment.mounts
const ROWS: Record<SceneLabel, Row[]> = {
  battery: [], inverter: [], heatPump: [moved?.heatPump ? spread("heatPump", 1.3, 0.13) : BY_WALL],
  grid: [0, 1].map((i) => moved?.powerBox ? spread("powerBox", 1.25 + i * 0.16, 0.11) : ({ from: [WALL_X + 1.25 + i * 0.16, 2.2], step: [0, -0.2], width: 0.11 })),
  pv: [{ from: [-5.6, -3.4], step: [0, 0.18], width: 0.13 }],
  home: [moved?.powerBox ? spread("powerBox", 1.3, 0.13) : BY_WALL],
  car: [{ from: [-4.7, 4.95], step: [0.15, 0], width: 0.1 }],
  weather: [], septic: [], water: [],
}

export type DayBars = ReturnType<typeof createDayBars>
export function createDayBars(stage: Stage) {
  const { world, options } = stage

  const geometry = box(1, 1, 1).translate(0, 0.5, 0)
  const rows = Array.from({ length: Math.max(...Object.values(ROWS).map((one) => one.length)) }, () =>
    Array.from({ length: 24 }, () => {
      const material = mat(0xffffff, { transparent: true, roughness: 0.3 })
      const bar = mesh(geometry, material, world)
      bar.visible = false
      bar.castShadow = false
      return { bar, material }
    }))
  let standing: SceneLabel | null = null

  function growDayBars(day: SceneState["dayBars"], dt: number) {
    const moved = !!day && day.at !== standing
    if (day) standing = day.at
    rows.forEach((bars, index) => {
      const place = standing && ROWS[standing][index]
      const row = place ? day?.rows[index] : null
      bars.forEach(({ bar, material }, hour) => {
        if (moved) {
          bar.scale.y = 0.001
          if (place) {
            const { from, step, width } = place
            bar.scale.set(width, 0.001, width)
            bar.position.set(from[0] + step[0] * hour, 0.06, from[1] + step[1] * hour)
          }
        }
        const goal = row ? Math.max((row.values[hour] ?? 0) * FULL_HEIGHT, STUB) : 0
        const pace = options.reducedMotion ? 1 : Math.min(1, dt * (row ? 6 - hour * 0.15 : 8))
        const height = bar.scale.y + (goal - bar.scale.y) * pace
        bar.visible = height > 0.004
        bar.scale.y = Math.max(height, 0.001)
        if (!row) return
        const picked = day!.picked === hour
        material.color.set(row.colors[hour] ?? 0xffffff)
        material.emissive.copy(material.color)
        material.emissiveIntensity = picked ? 1.1 : 0.35
        material.opacity = picked ? 1 : 0.85
      })
    })
  }

  return { growDayBars }
}

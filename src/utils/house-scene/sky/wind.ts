import { towards, turnBetween } from "../compass"
import type { SceneState } from "../types"

const USUAL = { speed: 3, from: 90 }
const EASE_SECONDS = 2.5

export function createWind() {
  const wind = {
    speed: USUAL.speed, breeze: USUAL.speed,
    from: USUAL.from,
    x: 1, z: 0,
    clock: 0,
    driftX: 0, driftZ: 0,
  }
  function blow({ wind: measured, weather }: SceneState, dt: number) {
    const near = dt ? 1 - Math.exp(-dt / EASE_SECONDS) : 1
    wind.speed += ((measured?.speed ?? weather?.wind ?? USUAL.speed) - wind.speed) * near
    wind.breeze = Math.min(wind.speed, 15)
    wind.from = (wind.from + turnBetween(wind.from, measured?.from ?? USUAL.from) * near + 360) % 360
    const source = towards(wind.from)
    wind.x = -source.x
    wind.z = -source.z
    wind.clock += dt * (0.7 + wind.breeze * 0.1)
    wind.driftX += wind.x * wind.breeze * dt
    wind.driftZ += wind.z * wind.breeze * dt
    return wind
  }
  return { wind, blow }
}

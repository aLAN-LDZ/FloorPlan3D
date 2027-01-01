import type { SceneState } from "./types"

const rough = (value: number | undefined) => Math.round((value ?? 0) * 20)
export function lookKey(state: SceneState, gates = false) {
  const { rooms = {}, drivewayGate: gate, gates: movers = {}, weather } = state
  const things = Object.values(rooms).flat().filter((one) => (gates ? one.gate : one.kind !== "sensor"))
  const moving = [...things, ...(gate ? [gate] : []), ...Object.values(movers)].map(({ id, on, available, level, color, moving }) => [id, on, available, rough(level), color, moving])
  if (gates) return JSON.stringify(moving)
  return JSON.stringify([
    moving, state.doors, state.wicketOpen, state.waste, state.defrost, state.view, state.room, state.plan, state.wide, state.sun,
    weather && [rough(weather.clouds), rough(weather.rain), rough(weather.snow), rough(weather.fog), weather.thunder, weather.rainbow],
    state.carPlugged, state.household, state.festive, !!state.fireworks, state.panelSnow, state.connected, state.view === "outside" ? null : Object.entries(state.presence ?? {}).map(([id, { on }]) => [id, on]),
  ])
}

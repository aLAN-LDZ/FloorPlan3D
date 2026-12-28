import { daylight, twilight, type Heaven } from "./sky/heaven"
import type { Stage } from "./stage"

const HIDDEN = {
  lit: 0, gateway: 0, sun: 0, inverter: 0,
  connected: 0, battery: 0, panels: 0, grid: 0,
  clouds: 0, rain: 0, snow: 0, fog: 0, car: 0, heatPump: 0, festive: 0, panelSnow: 0, thunder: 0, rainbow: 0, glow: 0, weatherStation: 0,
}
export type ProgressKey = keyof typeof HIDDEN

export const DURATION: Partial<Record<ProgressKey, number>> = {
  lit: 4.6, battery: 1.8, panels: 2.4, grid: 1.4, clouds: 3, rain: 3, snow: 3, fog: 4, car: 1.6, panelSnow: 5, thunder: 3, rainbow: 6,
  sun: 0.001, glow: 0.001,
}

export type Timeline = ReturnType<typeof createTimeline>
export function createTimeline(stage: Stage, { heaven }: { heaven: Heaven }) {
  const { shared } = stage

  const progress = { ...HIDDEN }
  const targets = (): Record<ProgressKey, number> => ({
    lit: Number(shared.state.lit),
    gateway: Number(shared.state.gateway),
    sun: daylight(heaven.now.sun.altitude),
    inverter: Number(shared.state.inverter),
    connected: Number(shared.state.connected),
    battery: Number(shared.state.battery),
    panels: Number(shared.state.panels),
    grid: Number(shared.state.grid),
    clouds: shared.state.weather?.clouds ?? 0.25,
    rain: shared.state.weather?.rain ?? 0,
    snow: shared.state.weather?.snow ?? 0,
    fog: shared.state.weather?.fog ?? 0,
    car: Number(!!shared.state.car),
    heatPump: Number(!!shared.state.heatPump),
    weatherStation: Number(!!shared.state.weatherStation),
    festive: Number(!!shared.state.festive),
    panelSnow: Number(!!shared.state.panelSnow),
    thunder: Number(!!shared.state.weather?.thunder),
    rainbow: Number(!!shared.state.weather?.rainbow),
    glow: twilight(heaven.now.sun.altitude),
  })
  Object.assign(progress, targets())

  return { progress, targets }
}

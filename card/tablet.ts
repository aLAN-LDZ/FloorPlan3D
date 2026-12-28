import type { CardConfig, Hass, TabletBattery } from "./types"

const CHARGING = /^(on|true|yes|1|charging|full|plugged(_in)?|ac|usb|wireless|ładuje.*|ładowanie)$/i

export const tabletEntities = (config: CardConfig) => [config.tablet_battery, config.tablet_charging].flatMap((id) => id || [])

export function readTablet(hass: Hass, config: CardConfig): TabletBattery | null {
  const level = parseFloat(hass.states[config.tablet_battery ?? ""]?.state ?? "")
  if (!Number.isFinite(level)) return null
  return { level: Math.round(Math.min(Math.max(level, 0), 100)), charging: CHARGING.test(hass.states[config.tablet_charging ?? ""]?.state ?? "") }
}

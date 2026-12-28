import type { ButtonSpec } from "./house-scene/house/format"
import type { ItemIcon } from "./house-scene/house/item"

export const ITEM_ICONS: Record<ItemIcon, string> = {
  box: "i-lucide-box", wind: "i-lucide-wind", fan: "i-lucide-fan", power: "i-lucide-power", plug: "i-lucide-plug", lightbulb: "i-lucide-lightbulb", tv: "i-lucide-tv", flame: "i-lucide-flame",
  droplet: "i-lucide-droplet", thermometer: "i-lucide-thermometer", washer: "i-lucide-washing-machine", printer: "i-lucide-printer", speaker: "i-lucide-speaker", camera: "i-lucide-camera", car: "i-lucide-car",
}

const BY_DOMAIN: Record<string, string> = {
  light: "i-lucide-lightbulb", switch: "i-lucide-power", input_boolean: "i-lucide-power", fan: "i-lucide-fan", media_player: "i-lucide-tv", cover: "i-lucide-blinds", climate: "i-lucide-thermometer",
  scene: "i-lucide-play", script: "i-lucide-play", button: "i-lucide-play", input_button: "i-lucide-play", camera: "i-lucide-cctv", sensor: "i-lucide-activity", binary_sensor: "i-lucide-activity",
}
export const DOES_ICONS = { gate: "i-lucide-fence", wicket: "i-lucide-door-open", doorbell: "i-lucide-bell" }
export const KIND_ICONS = { ...DOES_ICONS, camera: "i-lucide-cctv", garage: "i-lucide-warehouse", sensor: "i-lucide-thermometer", other: "i-lucide-power" }
export function buttonIconOf({ icon, does, kind, lamp, entity }: ButtonSpec, garage?: string) {
  if (icon) return ITEM_ICONS[icon]
  if (does) return DOES_ICONS[does]
  if (lamp) return "i-lucide-lightbulb"
  if (entity && entity === garage) return "i-lucide-warehouse"
  if (!entity && kind) return KIND_ICONS[kind]
  return BY_DOMAIN[entity?.split(".")[0] ?? ""] ?? "i-lucide-circle-help"
}

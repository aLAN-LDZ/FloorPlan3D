import type { Hass, PictureBox } from "./types"

type HassCard = HTMLElement & { hass?: Hass }
type Helpers = { createCardElement: (config: object) => HassCard }
export function createPlayer(parent: HTMLElement, hass: () => Hass | undefined) {
  let shown = ""
  let layer: HTMLElement | undefined
  let player: HassCard | undefined
  function stop() {
    shown = ""
    layer?.remove()
    layer = player = undefined
  }
  async function play(entity: string) {
    stop()
    shown = entity
    const mine = layer = document.createElement("div")
    mine.style.cssText = "position:absolute;z-index:1;overflow:hidden;pointer-events:none;--ha-card-background:transparent;--ha-card-border-width:0;--ha-card-border-radius:0;--ha-card-box-shadow:none"
    parent.append(mine)
    const helpers = await (window as { loadCardHelpers?: () => Promise<Helpers> }).loadCardHelpers?.().catch(() => undefined)
    if (!helpers || layer !== mine) return
    player = helpers.createCardElement({ type: "picture-entity", entity, camera_view: "live", show_name: false, show_state: false, tap_action: { action: "none" }, hold_action: { action: "none" } })
    player.hass = hass()
    mine.append(player)
  }
  return {
    stop,
    show(entity: string | undefined, box: PictureBox | null) {
      if (!entity || !box) return stop()
      if (entity !== shown) void play(entity)
      Object.assign(layer!.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: `${box.radius}px` })
    },
    update() { if (player) player.hass = hass() },
  }
}

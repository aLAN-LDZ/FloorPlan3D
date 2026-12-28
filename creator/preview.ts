import "../card/card"
import type { CardConfig, CreatorHost, Hass } from "../card/types"

interface Card extends HTMLElement { setConfig: (config: CardConfig) => void; hass: Hass }
const { host, config, follow } = (window.parent as unknown as { floorplan3d: { host?: CreatorHost; config: CardConfig; follow: (page: Window, tell: () => void) => void } }).floorplan3d
const alone: Hass = { states: {}, config: { latitude: 52, longitude: 19 }, callWS: async () => ({}) as never, callService: async () => ({}) }
const card = document.createElement("floorplan3d-card") as Card
card.setConfig({ ...config, height: "100dvh" })
const tell = () => { card.hass = host?.hass() ?? alone }
card.addEventListener("hass-more-info", (event) => host?.more((event as CustomEvent<{ entityId: string }>).detail.entityId))
tell()
document.body.append(card)
follow(window, tell)

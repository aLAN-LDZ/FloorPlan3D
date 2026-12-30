import type { OldSettings } from "../src/utils/house-scene/house/adopt"
import { isOutdated, reloadOnce } from "./fresh"
import { createPlayer } from "./player"
import type { CreatorHost, PanelHass, ScreenConfig } from "./types"

type OldCard = ScreenConfig & OldSettings
const HERE = import.meta.url
const API = "/api/floorplan3d/"
const PANEL = "floorplan3d-panel"
const CARD = "custom:floorplan3d-card"
function cardIn(value: unknown): OldCard | undefined {
  if (!value || typeof value !== "object") return
  if ((value as OldCard).type === CARD) return value as OldCard
  for (const one of Object.values(value)) {
    const found = cardIn(one)
    if (found) return found
  }
}
async function configOf(hass: PanelHass): Promise<OldCard> {
  const boards = await hass.callWS<{ url_path: string }[]>({ type: "lovelace/dashboards/list" })
  for (const url_path of [null, ...boards.map((one) => one.url_path)]) {
    const found = cardIn(await hass.callWS({ type: "lovelace/config", url_path }).catch((error: { code?: string }) => { if (error.code === "config_not_found") return null; throw error }))
    if (found) return found
  }
  return {}
}

class FloorPlan3dPanel extends HTMLElement {
  #hass?: PanelHass
  #draft: string | null = null
  #frame?: HTMLIFrameElement & { creatorHost?: CreatorHost }
  #player = createPlayer(this, () => this.#hass)
  set hass(hass: PanelHass) {
    const first = !this.#hass
    this.#hass = hass
    this.#player.update()
    this.#frame?.creatorHost?.changed?.()
    if (this.isConnected && this.#renewed()) return
    if (first && this.isConnected) this.#build()
  }
  connectedCallback() { if (this.#hass && !this.#renewed()) this.#build() }
  #renewed() {
    const installed = this.#hass?.panels?.floorplan3d?.config?._panel_custom?.module_url
    return !this.#draft && !!installed && isOutdated(installed, HERE) && reloadOnce(installed)
  }
  disconnectedCallback() {
    const body = this.#draft
    this.#draft = null
    this.#player.stop()
    this.replaceChildren()
    if (body) void this.#hass?.fetchWithAuth(`${API}house`, { method: "PUT", headers: { "content-type": "application/json" }, body })
  }
  #build() {
    const frame: HTMLIFrameElement & { creatorHost?: CreatorHost } = document.createElement("iframe")
    frame.title = "FloorPlan3D"
    frame.creatorHost = {
      language: this.#hass!.language ?? "en",
      fetch: (path, init) => this.#hass!.fetchWithAuth(API + path, init),
      entities: () => Object.entries(this.#hass!.states).map(([id, { attributes }]) => ({ id, name: String(attributes.friendly_name ?? id) })),
      hass: () => this.#hass!,
      config: () => configOf(this.#hass!),
      more: (entityId) => this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true })),
      showCamera: (entity, box) => this.#player.show(entity, box),
      menu: () => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true })),
      draft: (body) => { this.#draft = body },
    }
    frame.src = new URL("./creator/index.html", HERE).href
    frame.style.cssText = "display:block;width:100%;height:100%;border:0;background:#030712"
    this.#frame = frame
    this.style.cssText = "display:block;position:relative;isolation:isolate;height:calc(100dvh - var(--safe-area-inset-top, 0px) - var(--safe-area-inset-bottom, 0px))"
    this.replaceChildren(frame)
  }
}
if (!customElements.get(PANEL)) customElements.define(PANEL, FloorPlan3dPanel)

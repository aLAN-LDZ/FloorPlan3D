import type { CardConfig, Hass, WicketView } from "./types"

export const RING_DOMAINS = ["event", "binary_sensor", "input_boolean", "input_button"]
export const WICKET_DOMAINS = ["binary_sensor", "cover", "lock", "input_boolean"]
export const WICKET_CONTROL_DOMAINS = ["lock", "button", "input_button", "script", "switch", "input_boolean", "cover"]
export const doorbellEntities = (config: CardConfig) => [config.wicket, config.wicket_control].flatMap((id) => id || [])

const domainOf = (id: string) => id.split(".")[0]!
const known = (state: string | undefined) => state !== undefined && state !== "unavailable" && state !== "unknown"

export function createRing(changed: () => void) {
  let last: string | undefined
  let watched = ""
  return {
    check(hass: Hass, id: string | undefined) {
      if (id !== watched) {
        watched = id ?? ""
        last = undefined
      }
      const state = hass.states[watched]?.state
      if (!known(state) || state === last) return
      const fresh = last !== undefined
      last = state
      if (fresh && (["event", "input_button"].includes(domainOf(watched)) || state === "on")) changed()
    },
  }
}

export function createWicket(hass: () => Hass, config: CardConfig) {
  const control = config.wicket_control || (config.wicket && domainOf(config.wicket) !== "binary_sensor" ? config.wicket : undefined)
  return {
    view(): WicketView | undefined {
      const { states } = hass()
      const seen = states[config.wicket ?? ""]?.state
      const drive = control && states[control]
      if (!config.wicket && !control) return undefined
      return { open: ["on", "open", "opening"].includes(seen ?? ""), operable: control ? !!drive && drive.state !== "unavailable" : undefined }
    },
    async open() {
      if (!control) return
      const domain = domainOf(control)
      const call = (service: string) => hass().callService(domain, service, { entity_id: control })
      if (domain.endsWith("button")) return call("press")
      if (domain === "cover") return call("open_cover")
      if (domain === "lock") return call((hass().states[control]?.attributes.supported_features ?? 0) & 1 ? "open" : "unlock")
      return call("turn_on")
    },
  }
}

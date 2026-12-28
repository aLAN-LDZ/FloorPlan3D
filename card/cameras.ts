import { BUTTON } from "../src/utils/house-scene/building/plan"
import type { CameraView, CardConfig, Hass } from "./types"

const listed = ({ buttons = [], doorbell_camera }: CardConfig) => [
  ...buttons.flatMap(({ id, entity, name }) => (entity?.startsWith("camera.") ? [{ id: BUTTON + id, entity, name }] : [])),
  ...(doorbell_camera ? [{ id: "domofon", entity: doorbell_camera, name: "Domofon" }] : []),
]
export const cameraEntities = (config: CardConfig) => listed(config).map(({ entity }) => entity)
export const cameraEntity = (config: CardConfig, id: string | null) => listed(config).find((one) => one.id === id)?.entity

export const listCameras = (hass: Hass, config: CardConfig): CameraView[] => listed(config).map(({ id, entity, name }) => {
  const one = hass.states[entity]
  return { id, name: name || String(one?.attributes.friendly_name ?? entity), available: !!one && one.state !== "unavailable", picture: one?.attributes.entity_picture }
})

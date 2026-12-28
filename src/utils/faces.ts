import { drawnFace, pictureOf } from "./drawn-face"
import type { PersonSpec } from "./house-scene/house/format"
import { isPicture } from "./house-scene/house/people"

export const faceOf = (person: PersonSpec): string => (isPicture(person.face) ? person.face : pictureOf(drawnFace(person)))

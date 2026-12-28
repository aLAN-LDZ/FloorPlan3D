import type { House, PersonSpec } from "../src/utils/house-scene/house/format"
import { isPicture, peopleOf } from "../src/utils/house-scene/house/people"
import { faceOf } from "../src/utils/faces"

export function listPeople(house: House): PersonSpec[] {
  if (house.people) return house.people
  const people: PersonSpec[] = JSON.parse(JSON.stringify(peopleOf(house)))
  const household = house.entities?.household
  for (const one of people) {
    const name = household?.[`${one.id}_name`]
    if (name) one.name = name
    if (household) delete household[`${one.id}_name`]
    if (one.face && !isPicture(one.face)) one.face = faceOf(one)
  }
  house.people = people
  return house.people
}

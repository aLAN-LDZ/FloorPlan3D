import type { PersonSpec } from "../src/utils/house-scene/house/format"
import { DEFAULT_PEOPLE, rolesOf } from "../src/utils/house-scene/house/people"
import type { Household } from "../src/utils/house-scene/types"
import type { CardConfig, FamilyMember, Hass } from "./types"

const CARS = { car_1: "sedan", car_2: "suv" } as const
const CAR_IDS = Object.keys(CARS) as (keyof typeof CARS)[]
const peopleIn = (config: CardConfig) => config.people ?? DEFAULT_PEOPLE
const written = (config: CardConfig, { id, name }: PersonSpec) => name || config.household?.[`${id}_name`]
export const nameOf = (hass: Hass, config: CardConfig, one: PersonSpec): string =>
  written(config, one) || hass.states[config.household?.[one.id] ?? ""]?.attributes.friendly_name || `Osoba ${peopleIn(config).indexOf(one) + 1}`

const trackerOf = (hass: Hass, id: string): string | undefined => (id.startsWith("person.") ? hass.states[id]?.attributes.source : id)
function batteryId(hass: Hass, config: CardConfig, who: string) {
  const chosen = config.household?.[`${who}_battery`]
  if (chosen) return chosen
  const tracker = trackerOf(hass, config.household?.[who] ?? "")
  return tracker && `sensor.${tracker.split(".")[1]}_battery_level`
}
export const householdEntities = (hass: Hass, config: CardConfig) => [
  ...[...peopleIn(config).map(({ id }) => id), ...CAR_IDS].flatMap((id) => config.household?.[id] || []), ...peopleIn(config).flatMap(({ id }) => batteryId(hass, config, id) || []),
]

export function createHousehold(hass: () => Hass, config: CardConfig) {
  const people = peopleIn(config)
  const last: Household = { people: Object.fromEntries(rolesOf(people).adults.map(({ id }) => [id, true])), sedan: true, suv: true }
  for (const { id } of people) if (config.household?.[id]) last.people[id] = true
  function battery(who: string) {
    const { states } = hass()
    const tracker = states[trackerOf(hass(), config.household?.[who] ?? "") ?? ""]
    const value = [states[batteryId(hass(), config, who) ?? ""]?.state, tracker?.attributes.battery_level, tracker?.attributes.battery].map((one) => parseFloat(one)).find(Number.isFinite)
    return value === undefined ? null : Math.round(Math.min(Math.max(value, 0), 100))
  }
  const seen = (id: string, tell: (home: boolean) => void) => {
    const state = hass().states[config.household?.[id] ?? ""]?.state
    if (state && state !== "unavailable" && state !== "unknown") tell(state === "home" || state === "on")
  }
  return () => {
    for (const { id } of people) seen(id, (home) => { last.people[id] = home })
    for (const id of CAR_IDS) seen(id, (home) => { last[CARS[id]] = home })
    return {
      ...last, people: { ...last.people },
      family: people.filter((one) => config.household?.[one.id] || written(config, one)).map((one): FamilyMember => ({ who: one.id, person: one, name: nameOf(hass(), config, one), battery: battery(one.id) })),
    }
  }
}

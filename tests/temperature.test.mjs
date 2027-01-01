import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { spreadTemperatures: spread } = await load("src/utils/house-scene/house/temperature.ts")
const spreadTemperatures = (...all) => spread(...all).values
const at = (id, x) => ({ id, middle: [x, 0] })
const spaces = [[at("living", 0), at("dining", 300), at("kitchen", 600), at("hall", 900)], [at("office", 1200)], [at("pantry", 1500)]]

test("otwarta strefa ma temperaturę z jedynego termometru, a zamknięty pokój bez termometru żadnej", () => {
  assert.deepEqual(spreadTemperatures({ living: 21.5, office: 19 }, spaces), { living: 21.5, dining: 21.5, kitchen: 21.5, hall: 21.5, office: 19 })
})
test("przy dwóch termometrach w strefie liczy się bliższy", () => {
  assert.deepEqual(spreadTemperatures({ living: 21, hall: 18 }, spaces), { living: 21, dining: 21, kitchen: 18, hall: 18 })
})
test("wybrany pokój jest ważniejszy, także przez kolejny pokój", () => {
  const all = spreadTemperatures({ living: 21, office: 19 }, spaces, { pantry: "kitchen", office: "living" })
  assert.equal(all.pantry, 21)
  assert.equal(all.office, 21)
})
test("zły wybór, brak odczytu i kółko nie psują mapy", () => {
  assert.deepEqual(spreadTemperatures({ office: 19 }, spaces, { office: "pantry", pantry: "gone" }), { office: 19 })
  assert.deepEqual(spreadTemperatures({ office: 19, pantry: 15 }, spaces, { office: "pantry", pantry: "office" }), { office: 15, pantry: 19 })
})
test("otwarta strefa pokazuje jedną liczbę na każdy termometr, w pokoju, w którym on jest", () => {
  assert.deepEqual(spread({ dining: 21.5, office: 19 }, spaces).shown, ["dining", "office"])
  assert.deepEqual(spread({ living: 21, hall: 21 }, spaces).shown, ["living", "hall"])
})
test("pokój za ścianą pokazuje liczbę, także gdy bierze ją z innego pokoju", () => {
  assert.deepEqual(spread({ living: 21 }, spaces, { pantry: "living" }).shown, ["living", "pantry"])
  assert.deepEqual(spread({ office: 19 }, spaces, { living: "office", dining: "office" }).shown, ["living", "office"])
})

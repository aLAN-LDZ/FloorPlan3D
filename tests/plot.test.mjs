import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { PLACES, plotOf } = await load("src/utils/house-scene/house/plot.ts")
const { upgrade } = await load("src/utils/house-scene/house/upgrade.ts")
const houses = ["examples", "tests/houses"].flatMap((dir) => readdirSync(dir).filter((one) => one.endsWith(".json")).map((one) => [one, upgrade(JSON.parse(readFileSync(`${dir}/${one}`, "utf8")))]))
const near = (a, b) => a.forEach((one, i) => assert.ok(Math.abs(one - b[i]) < 1e-6, `${a} ≠ ${b}`))

for (const [name, house] of houses) test(`${name}: auta, szambo i stacja bez wpisu stoją tam, gdzie zawsze`, () => {
  const { wx, wz, placeOf, middle, radius } = plotOf(house)
  for (const [key, place] of Object.entries(PLACES)) {
    const [x, z] = placeOf(key)
    near([wx(x), wz(z)], place)
    assert.ok(Math.hypot(x - middle[0], z - middle[1]) < radius)
  }
})
test("przestawione szambo stoi tam, gdzie w kreatorze", () => {
  const house = structuredClone(houses[0][1])
  house.outside.places = { septic: [100, 1500] }
  assert.deepEqual(plotOf(house).placeOf("septic"), [100, 1500])
})

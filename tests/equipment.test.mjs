import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { complete } = await load("creator/complete.ts")
const lines = [[[0, 0], [1600, 0]], [[1600, 0], [1600, 1000]], [[0, 1000], [1600, 1000]], [[0, 0], [0, 1000]]]
const house = (openings, equipment = {}) => ({
  version: 2, heights: { ceiling: 260, terrain: -30 }, outside: { patio: [], buttons: {} }, equipment, items: [], buttons: [],
  levels: [{ id: "ground", walls: lines.map(([from, to], i) => ({ id: `s${i}`, from, to, thick: 40 })), rooms: [{ id: "r", name: "r", kind: "hall", inside: [[20, 1580, 20, 980]] }], openings }],
})
const at = (id, kind, wall, from, width) => ({ id, kind, wall, at: from, width })

test("liczniki i ładowarka omijają drzwi, bramę i okna", () => {
  const sets = [
    [at("d", "entry", "s2", 700, 110), at("g", "garage", "s2", 100, 500)],
    [at("d", "entry", "s2", 200, 110), at("g", "garage", "s2", 1000, 500)],
    [at("d", "entry", "s2", 640, 110), at("g", "garage", "s2", 100, 500), at("o", "window", "s2", 1250, 250), at("b", "window", "s1", 650, 200)],
  ]
  for (const openings of sets) {
    const { equipment } = complete(house(openings))
    for (const { wall, at: from, width } of openings) {
      if (wall === "s1") assert.ok(equipment.heatPump + 55 <= from || equipment.heatPump - 55 >= from + width)
      if (wall === "s1") assert.ok(equipment.powerBox + 40 <= from || equipment.powerBox - 40 >= from + width)
      else for (const x of [equipment.wallbox[0], equipment.water[0]]) assert.ok(x + 20 <= from || x - 20 >= from + width, `${x} w ${from}–${from + width}`)
    }
    assert.ok(Math.abs(equipment.wallbox[0] - equipment.water[0]) >= 40)
  }
})
test("licznik przestawiony ręcznie ustępuje bramie dodanej później", () => {
  const { equipment } = complete(house([at("d", "entry", "s2", 200, 110), at("g", "garage", "s2", 900, 500)], { water: [1100, 1000] }), ["water"])
  assert.ok(equipment.water[0] <= 880 || equipment.water[0] >= 1420)
})

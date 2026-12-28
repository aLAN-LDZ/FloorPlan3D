import assert from "node:assert/strict"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { roofOf, sizeOf, overOf } = await load("src/utils/house-scene/house/roofs.ts")
const { roofSpotAt } = await load("creator/model.ts")
const { complete } = await load("creator/complete.ts")

const over = [0, 1000, 0, 600]
for (const slopes of [1, 2, 4]) test(`dach o liczbie spadków ${slopes} przykrywa cały obrys z okapem`, () => {
  const roof = roofOf({ id: "a", level: "ground", over, slopes, pitch: 30, overhang: 50 }, 270)
  assert.equal(roof.slopes.length, slopes)
  assert.ok(Math.abs(roof.slopes.reduce((sum, { area }) => sum + Math.abs(sizeOf(area)), 0) - 1100 * 700) < 1)
  assert.equal(roof.seams.length, { 1: 0, 2: 1, 4: 5 }[slopes])
  assert.ok(overOf(roof, 500, 300) > overOf(roof, 500, 590) || slopes === 1)
})
const wall = (id, from, to) => ({ id, from, to, thick: 40, outside: "plaster" })
const house = {
  version: 2, name: "", heights: { terrain: -30, ceiling: 270 }, items: [], equipment: { inverter: {}, wallbox: [0, 0], water: [0, 0] }, outside: { patio: [], buttons: {} },
  levels: [{ id: "ground", name: "", openings: [], rooms: [{ id: "a", kind: "living", name: "", floor: "oak", inside: [[20, 980, 20, 580]] }, { id: "g", kind: "garage", name: "", floor: "concrete", inside: [[620, 1180, 620, 980]] }],
    walls: [wall("1", [0, 0], [1000, 0]), wall("2", [1000, 0], [1000, 600]), wall("3", [0, 600], [1200, 600]), wall("4", [0, 0], [0, 600]), wall("5", [600, 600], [600, 1000]), wall("6", [1200, 600], [1200, 1000]), wall("7", [600, 1000], [1200, 1000])] }],
}
test("kliknięcie wybiera osobno część mieszkalną i garaż, a poza domem nic", () => {
  assert.deepEqual(roofSpotAt(house, "ground", [300, 300]), [-20, 1020, -20, 620])
  assert.deepEqual(roofSpotAt(house, "ground", [900, 800]), [580, 1220, 580, 1020])
  assert.equal(roofSpotAt(house, "ground", [200, 900]), undefined)
})
test("dom bez narysowanego dachu nie dostaje go sam", () => {
  const done = complete({ ...house, roof: { over, ridge: "x", pitch: 35, eaves: 300 }, flats: [{ over, base: 0, top: 1 }] })
  assert.equal(done.roof ?? done.flats ?? done.roofs, undefined)
})
const { standing } = await load("src/utils/house-scene/house/outline.ts")
test("piętro pojawia się dopiero z domkniętym obrysem, a niedokończone zostaje w zapisie", () => {
  const box = [wall("p1", [0, 0], [500, 0]), wall("p2", [500, 0], [500, 600]), wall("p3", [0, 600], [500, 600]), wall("p4", [0, 0], [0, 600])]
  const stairs = { flights: [], void: [100, 200, 100, 300], room: "" }
  const upper = (walls, rooms = []) => ({ ...house, stairs, heights: { ...house.heights, upper: 304, upperCeiling: 569 }, levels: [...house.levels, { id: "upper", name: "", walls, openings: [], rooms }] })
  for (const walls of [[], box.slice(0, 3)]) {
    const saved = complete(upper(walls))
    assert.equal(saved.levels[1].walls.length, walls.length)
    assert.ok(saved.stairs)
    const shown = standing(saved)
    assert.equal(shown.levels.length, 1)
    assert.equal(shown.heights.upper ?? shown.stairs, undefined)
  }
  assert.equal(standing(complete(upper(box))).levels.length, 2)
  assert.ok(standing(complete(upper(box, [{ id: "hol", kind: "hall", name: "", floor: "oak", inside: [[20, 480, 20, 580]] }]))).stairs)
})

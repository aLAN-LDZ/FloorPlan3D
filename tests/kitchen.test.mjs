import assert from "node:assert/strict"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { alongOf, freeOf, frontOf, kitchenItem, spotOn } = await load("src/utils/house-scene/house/kitchen.ts")

const walls = [["n", [0, 0], [600, 0]], ["e", [600, 0], [600, 400]], ["s", [0, 400], [600, 400]], ["w", [0, 0], [0, 400]]].map(([id, from, to]) => ({ id, from, to, thick: 24 }))
const house = (kitchen, openings = []) => ({ heights: { ceiling: 270 }, kitchen, levels: [{ id: "ground", walls, openings, rooms: [{ id: "kuchnia", inside: [[12, 588, 12, 388]] }] }] })
const counter = { id: "a", kind: "counter", level: "ground", over: [12, 412, 12, 72] }
const boxesOf = ({ item }, look) => item.parts.filter((one) => one.look === look && one.shape === "box")

test("drzwiczki są naprzeciwko ściany, przy której stoi blat", () => {
  assert.equal(frontOf(house([counter]), counter), "z+")
  for (const [over, front] of [[[100, 400, 328, 388], "z-"], [[12, 72, 80, 380], "x+"], [[528, 588, 80, 380], "x-"]]) assert.equal(frontOf(house([]), { ...counter, over }), front)
  assert.equal(frontOf(house([]), { ...counter, front: "z-" }), "z-")
})
test("blat ma dokładnie narysowany rozmiar i stoi tyłem do ściany", () => {
  for (const [over, turn, at] of [[[12, 412, 12, 72], 0, [212, 12]], [[528, 588, 80, 380], 270, [588, 230]]]) {
    const one = { ...counter, over }
    const { item, placed } = kitchenItem(house([one]), one)
    assert.deepEqual([placed.turn, placed.at, placed.room], [turn, at, "kuchnia"])
    assert.deepEqual(item.size, [Math.max(over[1] - over[0], over[3] - over[2]), 60, 92])
  }
})
test("punkt na planie i odległość od lewego końca to to samo w obie strony", () => {
  for (const front of ["z+", "z-", "x+", "x-"]) assert.equal(alongOf(counter.over, front, spotOn(counter.over, front, 37, 20)), 37)
})
test("w kącie drugi blat kończy się na pierwszym, a zasłonięte drzwiczki znikają", () => {
  const second = { ...counter, id: "b", over: [12, 72, 12, 300] }
  assert.deepEqual(freeOf([counter, second], second), [12, 72, 72, 300])
  const alone = boxesOf(kitchenItem(house([counter]), counter), "front").length
  assert.ok(boxesOf(kitchenItem(house([counter, second]), counter), "front").length < alone)
})
test("szafki wiszące omijają okno", () => {
  const one = { ...counter, hanging: true }
  const lamps = (openings) => boxesOf(kitchenItem(house([one], openings), one), "lamp")
  assert.equal(lamps([]).length, 1)
  assert.equal(lamps([{ id: "o", kind: "window", wall: "n", at: 150, width: 120, low: 95, high: 235 }]).length, 2)
})
test("zlew, płyta i piekarnik są tylko na życzenie, a poza pokojem kuchnia nie stoi", () => {
  const looks = (one) => kitchenItem(house([one]), one).item.parts.map(({ look }) => look)
  assert.ok(!looks(counter).some((look) => ["basin", "gloss"].includes(look)))
  const full = looks({ ...counter, sink: 100, hob: 300, oven: true })
  assert.ok(full.includes("basin") && full.filter((look) => look === "gloss").length === 2)
  const out = { ...counter, over: [700, 900, 0, 60] }
  assert.equal(kitchenItem(house([out]), out), null)
})

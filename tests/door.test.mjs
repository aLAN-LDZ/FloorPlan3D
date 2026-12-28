import assert from "node:assert/strict"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { leafOf, swingOf } = await load("src/utils/house-scene/house/leaf.ts")
const [salon, garage] = [{ id: "salon", kind: "living" }, { id: "garaz", kind: "garage" }]

test("bez ustawień drzwi do garażu otwierają się do garażu, główne na ulicę, a tylne do środka", () => {
  assert.deepEqual(swingOf({ kind: "passage" }, "z", [salon, garage], false), { hinge: "start", side: 1 })
  assert.deepEqual(swingOf({ kind: "passage" }, "z", [garage, salon], false), { hinge: "end", side: -1 })
  assert.deepEqual(swingOf({ kind: "passage" }, "x", [garage, salon], false), { hinge: "start", side: -1 })
  assert.equal(swingOf({ kind: "entry" }, "x", [salon, undefined], true).side, 1)
  assert.equal(swingOf({ kind: "entry" }, "x", [undefined, salon], false).side, 1)
})
test("wybrany zawias i kierunek wygrywają", () => {
  assert.deepEqual(swingOf({ kind: "entry", hinge: "end", into: "salon" }, "x", [salon, undefined], true), { hinge: "end", side: -1 })
  assert.equal(swingOf({ kind: "entry", into: "outside" }, "x", [undefined, salon], false).side, -1)
})
test("szerokie drzwi wejściowe mają skrzydło i doświetle", () => {
  assert.equal(leafOf({ kind: "entry", width: 160 }), 100)
  assert.equal(leafOf({ kind: "entry", width: 110 }), 110)
  assert.equal(leafOf({ kind: "door", width: 130 }), 130)
})
const { wingsOf } = await load("src/utils/house-scene/house/leaf.ts")
test("drzwi tarasowe otwierają oba skrajne skrzydła, jedno wybrane albo to, które nie stoi w rogu domu", () => {
  const terrace = { kind: "sliding", width: 240, panes: 2, swing: true }
  assert.deepEqual(wingsOf({ ...terrace, swing: undefined }), [])
  assert.deepEqual(wingsOf(terrace), ["start", "end"])
  assert.deepEqual(wingsOf({ ...terrace, wings: 1, hinge: "end" }), ["end"])
  assert.deepEqual(wingsOf({ ...terrace, panes: 1 }), ["start"])
  assert.deepEqual(wingsOf(terrace, [true, false]), ["end"])
})

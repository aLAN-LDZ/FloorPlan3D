import assert from "node:assert/strict"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { metres, splitAt } = await load("creator/model.ts")

test("linia dzieli zwykły pokój w obu kierunkach", () => {
  const room = [[0, 600, 0, 400]]
  assert.deepEqual(splitAt(room, "x", 200, 100), { low: [[0, 200, 0, 400]], high: [[200, 600, 0, 400]], lines: [[0, 400]] })
  assert.deepEqual(splitAt(room, "z", 100, 300), { low: [[0, 600, 0, 100]], high: [[0, 600, 100, 400]], lines: [[0, 600]] })
  assert.equal(splitAt(room, "x", 0, 100), null)
})
const u = [[0, 100, 0, 400], [100, 300, 300, 400], [300, 400, 0, 400]]
test("linia kończy się na ścianie i nie dzieli drugiego ramienia pokoju", () => {
  const cut = splitAt(u, "z", 200, 50)
  assert.deepEqual(cut.lines, [[0, 100]])
  assert.deepEqual(cut.low, [[0, 100, 0, 200]])
  assert.equal(metres(cut.low) + metres(cut.high), metres(u))
  assert.deepEqual(splitAt(u, "z", 200, 350).low, [[300, 400, 0, 200]])
  assert.equal(splitAt(u, "z", 200, 200), null)
})
test("granica może biec po styku dwóch części pokoju", () => {
  const cut = splitAt(u, "x", 100, 350)
  assert.deepEqual([cut.lines, cut.low], [[[300, 400]], [[0, 100, 0, 400]]])
})
test("pokój dookoła komina dzieli się dopiero po obu stronach", () => {
  const ring = [[0, 400, 0, 100], [0, 100, 100, 300], [300, 400, 100, 300], [0, 400, 300, 400]]
  const cut = splitAt(ring, "x", 200, 50)
  assert.deepEqual(cut.lines, [[0, 100], [300, 400]])
  assert.equal(metres(cut.low), metres(cut.high))
})

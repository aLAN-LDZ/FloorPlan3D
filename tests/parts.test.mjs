import assert from "node:assert/strict"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { copiesOf, piecesOf, spanOf, terracesOf } = await load("src/utils/house-scene/house/parts.ts")
const { moveSide, rectsOfRing, ringsOf } = await load("src/utils/house-scene/house/ring.ts")
const { standing } = await load("src/utils/house-scene/house/outline.ts")

const levels = [{ id: "ground", walls: [], rooms: [], openings: [] }, { id: "upper", walls: [], rooms: [], openings: [] }]
const heights = { terrain: -30, ceiling: 270, upper: 304, upperCeiling: 569 }
const beam = { id: "b", kind: "beam", level: "ground", over: [0, 500, 0, 24], along: "x" }
const girder = { ...beam, id: "g", kind: "girder" }
const post = { id: "p", kind: "post", level: "ground", over: [0, 24, 0, 24] }
const deck = { id: "d", kind: "deck", level: "upper", over: [400, 800, 0, 300] }

test("podciąg leży między piętrami, belka mieści się w jego wysokości, a słup sięga jego spodu", () => {
  const house = { levels, heights, parts: [girder, post] }
  assert.deepEqual(spanOf(house, girder), { low: 240, high: 304 })
  assert.deepEqual(spanOf(house, beam), { low: 252, high: 294 })
  assert.deepEqual(piecesOf({ ...house, parts: [girder, beam, post] }, []).map(({ look }) => look), ["plaster", "graphite", "graphite"])
  assert.deepEqual(spanOf(house, post), { low: -30, high: 240 })
  assert.deepEqual(spanOf({ ...house, parts: [post] }, post), { low: -30, high: 270 })
})
test("belki powtarzają się w bok, a słupy w rzędzie", () => {
  assert.deepEqual(copiesOf({ ...beam, count: 2, step: 50 })[1], [0, 500, 50, 74])
  assert.deepEqual(copiesOf({ ...post, count: 2, step: 100 })[1], [100, 124, 0, 24])
  assert.deepEqual(copiesOf({ ...post, count: 2, step: 100, along: "z" })[1], [0, 24, 100, 124])
})
test("taras nie wchodzi w piętro, a balustrada jest tylko na wolnych bokach", () => {
  const home = [[0, 420, -100, 400]]
  const pieces = piecesOf({ levels, heights, parts: [deck] }, home)
  assert.ok(pieces.filter(({ look }) => look === "paving").every(({ over }) => over[0] === 420))
  assert.equal(pieces.filter(({ look }) => look === "glass").length, 3)
  const pair = piecesOf({ levels, heights, parts: [deck, { ...deck, id: "e", over: [800, 900, 0, 300] }] }, home)
  assert.equal(pair.filter(({ look }) => look === "glass").length, 5)
  assert.equal(piecesOf({ levels, heights, parts: [{ ...deck, rail: "none" }] }, home).some(({ look }) => look === "glass"), false)
})
test("bez gotowego piętra taras nie stoi", () => {
  assert.deepEqual(standing({ levels, heights, parts: [beam, deck] }).parts, [beam])
})

const size = (ring) => rectsOfRing(ring).reduce((sum, [a, b, c, d]) => sum + (b - a) * (d - c), 0)
const home = [[0, 700, 0, 40], [0, 700, 760, 800], [0, 40, 0, 800], [660, 700, 0, 800]]
test("linia zamyka taras, gdy wróci do początku albo dojdzie do ściany", () => {
  assert.equal(ringsOf([[800, 0], [1200, 0], [1200, 400]], home).length, 0)
  const loop = ringsOf([[800, 0], [1200, 0], [1200, 400], [1000, 400], [1000, 200], [800, 200], [800, 0]], home)
  assert.deepEqual([loop.length, loop[0].length, size(loop[0])], [1, 6, 120000])
  const corner = ringsOf([[680, 100], [1000, 100], [1000, 1000], [300, 1000], [300, 780]], home)
  assert.deepEqual([corner.length, corner[0].length, size(corner[0])], [1, 6, 300 * 900 + 400 * 200])
})
test("wnętrze domu nie staje się tarasem, a krzyżujące się linie dają osobne", () => {
  assert.equal(ringsOf([[100, 100], [600, 100], [600, 600]], home).length, 0)
  assert.equal(ringsOf([[800, 0], [1000, 0], [1000, 200], [1200, 200], [1200, 400], [1000, 400], [1000, 200], [800, 200], [800, 0]], home).length, 2)
})
test("bok nie przechodzi za sąsiedni narożnik", () => {
  const ring = [[0, 0], [100, 0], [100, 100], [0, 100]]
  assert.deepEqual(moveSide(ring, 1, 150), [[0, 0], [150, 0], [150, 100], [0, 100]])
  assert.deepEqual(moveSide(ring, 1, -50)[1], [20, 0])
})
test("balustrada tarasu w kształcie L spotyka się w każdym narożniku", () => {
  const shape = [[0, 0], [400, 0], [400, 200], [200, 200], [200, 400], [0, 400]]
  const glass = piecesOf({ levels, heights, parts: [{ ...deck, over: [0, 400, 0, 400], shape }] }, []).filter(({ look }) => look === "glass").map(({ over }) => over)
  assert.equal(glass.length, 6)
  assert.ok(glass.some(([a, b, c]) => a === 195 && b === 395 && c > 194 && c < 195))
})
test("taras na parterze to samo podłoże obok domu, bez balustrady", () => {
  const parts = [{ ...deck, level: "ground", floor: "deck" }, { ...deck, id: "e", level: "ground" }]
  assert.deepEqual(piecesOf({ levels, heights, parts }, []), [])
  assert.deepEqual(terracesOf({ parts }, [[0, 420, -100, 400]]), [{ over: [420, 800, 0, 300], floor: "deck" }])
})

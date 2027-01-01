import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { fitOf, guessFit, layOf, levelIn, placeIn, roomsOf, sightOf, through } = await load("src/utils/house-scene/house/vacuum.ts")
const near = (a, b, by = 0.5) => a.forEach((one, i) => assert.ok(Math.abs(one - b[i]) <= by, `${a} ≠ ${b}`))
const home = [[20, 500, 20, 420], [520, 900, 20, 300], [520, 900, 320, 700], [20, 500, 440, 700], [920, 1500, 20, 700]]
const real = (turn, x, z) => { const [c, s] = [Math.cos(turn * Math.PI / 180) * 0.1, Math.sin(turn * Math.PI / 180) * 0.1]; return [c, s, s, -c, x, z] }
const seenIn = (fit, [x0, x1, z0, z1]) => {
  const [a, b, c, d, x, z] = fit
  const size = a * d - b * c
  const undo = ([px, pz]) => [(d * (px - x) - b * (pz - z)) / size, (a * (pz - z) - c * (px - x)) / size]
  const [p, q] = [undo([x0, z0]), undo([x1, z1])]
  return { x0: p[0], y0: p[1], x1: q[0], y1: q[1] }
}
const calibration = [{ vacuum: { x: 0, y: 0 }, map: { x: 200, y: 300 } }, { vacuum: { x: 1000, y: 0 }, map: { x: 280, y: 300 } }, { vacuum: { x: 0, y: 1000 }, map: { x: 200, y: 220 } }]

test("mapa sama trafia na swoje miejsce, także obrócona i bez garażu", () => {
  for (const turn of [0, 90, 180, 270]) {
    const fit = real(turn, 640, 380)
    const rooms = roomsOf({ rooms: Object.fromEntries(home.slice(0, 4).map((one, i) => [i + 1, seenIn(fit, one)])) })
    const found = guessFit(rooms, home)
    near(through(found, [1500, -700]), through(fit, [1500, -700]), 1)
  }
})
test("bez pokoi na mapie nie zgaduje", () => {
  assert.equal(guessFit(roomsOf({}), home), null)
  assert.equal(guessFit(roomsOf({ rooms: { 1: { x0: 0, x1: 100 } } }), home), null)
})
test("obrazek położony na planie daje to samo dopasowanie z powrotem", () => {
  const sight = sightOf(calibration, 800, 600)
  for (const turn of [0, 90, 37]) {
    const fit = real(turn, 300, 200)
    near(fitOf(sight, layOf(sight, 800 / 600, fit)), fit, 0.02)
  }
  assert.equal(sightOf([{ vacuum: { x: 0, y: 0 } }], 800, 600), null)
  assert.equal(sightOf(calibration.map(() => calibration[0]), 800, 600), null)
})
test("milimetry robota to centymetry planu, a kąt liczy się od ulicy", () => {
  const fit = real(0, 500, 400)
  assert.deepEqual(placeIn(fit, { x: 1000, y: 2000, a: 0 }), { at: [600, 200], turn: 90 })
  assert.equal(placeIn(fit, { x: 0, y: 0, a: 90 }).turn, 180)
  assert.equal(placeIn(fit, { x: 0, y: 0, a: 270 }).turn, 0)
  assert.equal(placeIn(fit, null), null)
})
test("piętro wynika z numeru mapy", () => {
  const fit = real(0, 0, 0)
  const two = { maps: { ground: { fit, map: "11" }, upper: { fit, map: "22" } } }
  assert.equal(levelIn(two, { map_id: 5, saved_map_id: 22 }), "upper")
  assert.equal(levelIn(two, { map_id: 11 }), "ground")
  assert.equal(levelIn(two, { map_id: 33 }), null)
  assert.equal(levelIn({ maps: { ground: { fit, map: "11" } } }, { map_id: 22 }), null)
  assert.equal(levelIn({ maps: { ground: { fit } } }, {}), "ground")
  assert.equal(levelIn({}, { map_id: 11 }), null)
})

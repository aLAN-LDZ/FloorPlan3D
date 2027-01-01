import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { careOf, fitOf, guessFit, layOf, levelIn, modeOf, placeIn, roomsOf, scoreOf, segmentsOf, sequenceFor, shareIn, sightOf, sweepRooms, through, tracksOf } = await load("src/utils/house-scene/house/vacuum.ts")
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
test("dopasowanie znosi połączone pokoje i niedokładne pomiary", () => {
  const plan = [[20, 500, 20, 420], [500, 900, 20, 420], [20, 300, 440, 800], [320, 600, 440, 620], [620, 900, 440, 800], [320, 600, 640, 800]]
  const swept = [[26, 893, 24, 415], [28, 296, 446, 790], [325, 592, 444, 611], [628, 897, 447, 793], [326, 590, 648, 796]]
  for (const turn of [0, 90, 180, 270]) {
    const fit = real(turn, 640, 380)
    const rooms = roomsOf({ rooms: Object.fromEntries(swept.map((one, i) => [i, seenIn(fit, one)])) })
    const found = guessFit(rooms, plan)
    near(through(found, [1500, -700]), through(fit, [1500, -700]), 12)
    assert.ok(scoreOf(found, rooms, plan) > 0.5)
    assert.ok(scoreOf(real(turn, 1040, 680), rooms, plan) < 0.4)
  }
})
test("odkurzanie, mopowanie i obsługa mopów", () => {
  assert.equal(modeOf({ vacuum_state: "sweeping", cleaning_mode: "Sweeping and mopping" }), "vacuum")
  assert.equal(modeOf({ vacuum_state: "mopping" }), "mop")
  assert.equal(modeOf({ cleaning_mode: "Sweeping and mopping" }), "both")
  assert.equal(modeOf({ cleaning_mode: "Mopping after sweeping" }), undefined)
  assert.equal(modeOf(undefined), undefined)
  assert.equal(careOf({ washing: true }), "washing")
  assert.equal(careOf({ vacuum_state: "drying" }), "drying")
  assert.equal(careOf({ washing: false, drying: false, vacuum_state: "charging" }), undefined)
})
test("trasa robota trafia na plan z podziałem na odkurzanie i mopowanie", () => {
  const fit = real(0, 100, 500)
  const tracks = tracksOf(fit, [[1, 0, 0, 1000, 0], [3, 1000, 0, 1000, 2000, 2000, 2000], [2, 0, 0, 500, 500], [1, 5, 5], "x", [null, 0, 0, 10, 10]])
  assert.deepEqual(tracks.map(({ kind }) => kind), ["vacuum", "mop", "both", "vacuum"])
  assert.deepEqual(tracks[1].points, [[200, 500], [200, 300], [300, 300]])
  assert.deepEqual(tracksOf(fit, undefined), [])
  assert.equal(shareIn(tracks.slice(0, 1), [[90, 150, 400, 600]]), 0.5)
  assert.equal(shareIn([], [[0, 1, 0, 1]]), 0)
})
test("pokoje z mapy robota dostają nazwy z planu", () => {
  const fit = real(90, 640, 380)
  const plan = [["salon", 0], ["kuchnia", 1], ["łazienka", 2], ["gabinet", 3]].map(([id, i]) => ({ id, name: id, box: home[i], space: i < 2 ? 0 : i }))
  const rooms = { 3: seenIn(fit, home[0]), 7: { ...seenIn(fit, home[2]), name: "Room 7" }, 9: { ...seenIn(fit, home[4]), name: "Taras" }, 12: { ...seenIn(fit, home[3]), visibility: "Hidden" } }
  assert.deepEqual(sweepRooms(segmentsOf({ rooms }, fit), plan), [
    { key: "3", ids: [3], name: "salon", room: "salon", rooms: ["salon"] }, { key: "7", ids: [7], name: "łazienka", room: "łazienka", rooms: ["łazienka"] }, { key: "9", ids: [9], name: "Taras", rooms: [] },
  ])
  assert.deepEqual(sweepRooms(segmentsOf({ rooms: { 7: rooms[7] } }), plan), [{ key: "7", ids: [7], name: "Room 7", rooms: [] }])
})
test("pokój podzielony w robocie sprząta się w całości, a otwarta strefa ma wspólną nazwę", () => {
  const fit = real(0, 640, 380)
  const plan = [{ id: "a", name: "Salon", box: [0, 600, 0, 400], space: 0 }, { id: "b", name: "Jadalnia", box: [600, 900, 0, 400], space: 0 }, { id: "c", name: "Schowek", box: [620, 700, 20, 90], space: 1 }]
  const split = { 1: seenIn(fit, [0, 420, 0, 400]), 2: seenIn(fit, [430, 600, 0, 400]), 4: seenIn(fit, [600, 900, 0, 400]) }
  assert.deepEqual(sweepRooms(segmentsOf({ rooms: split }, fit), plan).map(({ name, ids }) => [name, ids]), [["Salon", [1, 2]], ["Jadalnia", [4]]])
  assert.deepEqual(sweepRooms(segmentsOf({ rooms: { 5: seenIn(fit, [0, 900, 0, 400]) } }, fit), plan), [{ key: "5", ids: [5], name: "Salon, Jadalnia", room: "a", rooms: ["a", "b"] }])
})
test("zapisana w robocie kolejność zmienia się tylko wtedy, gdy przeczy wybranej", () => {
  assert.equal(sequenceFor([3, 1], null), null)
  assert.equal(sequenceFor([3, 1], [3, 2, 1]), null)
  assert.equal(sequenceFor([1], [3, 2, 1]), null)
  assert.deepEqual(sequenceFor([1, 3], [3, 2, 1]), [1, 3, 2])
})

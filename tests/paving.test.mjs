import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { groundsOf } = await load("src/utils/house-scene/house/grounds.ts")
const { plotOf } = await load("src/utils/house-scene/house/plot.ts")
const { slab } = await load("src/utils/house-scene/house/paving.ts")
const { areaOf, isInside } = await load("src/utils/house-scene/house/land.ts")
const { alongWay, wayOut } = await load("src/utils/house-scene/house/drive.ts")
const { complete } = await load("creator/complete.ts")
const house = (outside = {}) => { const one = JSON.parse(readFileSync("examples/start.json", "utf8")); one.outside = { ...one.outside, ...outside }; return one }
const planned = (ring) => { const { toPlan } = plotOf(house()); return ring.map(([x, z]) => toPlan(x, z)) }
const fan = (shape) => shape.slice(2).map((_, i) => [shape[0], shape[i + 1], shape[i + 2]])
const topArea = (positions) => { let sum = 0; for (let i = 0; i < positions.length; i += 9) if (positions[i + 1] === 1 && positions[i + 4] === 1 && positions[i + 7] === 1) sum += Math.abs(areaOf([0, 3, 6].map((k) => [positions[i + k], positions[i + k + 2]]))); return sum }

test("kostka przed garażem zastępuje podjazd i ma bramę na swojej szerokości", () => {
  const all = groundsOf(house({ driveway: undefined, paving: [{ id: "a", ring: planned([[-4.5, 0.8], [-1.6, 0.8], [-2, 7.1], [-5, 6.2]]) }] }))
  assert.equal(all.paved, false)
  assert.equal(all.gates.length, 1)
  assert.ok(Math.abs(all.gates[0].from + 5.05) < 0.02 && Math.abs(all.gates[0].to + 1.95) < 0.02)
  for (const [x, z] of [...all.trees, ...all.bushes]) assert.ok(all.surfaces.every((one) => !isInside(one, x, z)))
})
test("opaska za domem nie zabiera podjazdu ani bramy", () => {
  const [plain, all] = [groundsOf(house()), groundsOf(house({ paving: [{ id: "a", ring: planned([[4.5, -8], [6, -8], [6, -5], [4.5, -5]]) }] }))]
  assert.equal(all.paved, plain.paved)
  assert.deepEqual(all.gates, plain.gates)
})
test("kilka bram, a furtka staje poza nimi", () => {
  const { toPlan } = plotOf(house())
  const gates = [-3, 0, 4].map((x, i) => ({ id: String(i), at: toPlan(x, 0)[0], width: 350 }))
  const all = groundsOf(house({ gates }))
  assert.equal(all.gates.length, 3)
  assert.ok(all.gates.every(({ from, to }) => all.wicket[1] <= from || all.wicket[0] >= to), JSON.stringify([all.gates, all.wicket]))
  assert.equal(groundsOf(house({ gates: [] })).gates.length, 0)
})
test("kreator nie dokłada podjazdu tam, gdzie leży kostka", () => {
  const ring = planned([[-5, 0.7], [-1.4, 0.7], [-1.4, 7.1], [-5, 7.1]])
  const bare = house({ paving: [{ id: "a", ring }] })
  delete bare.outside.driveway
  assert.equal(complete(bare).outside.driveway, undefined)
  delete bare.outside.paving
  assert.ok(complete(bare).outside.driveway)
})
test("auta same stają na kostce i na siebie nie wjeżdżają", () => {
  const ring = [[-6, 0.9], [-1.5, 0.9], [-1.5, 7.1], [-3.5, 7.1], [-3.5, 4.5], [-6, 4.5]]
  const one = house({ driveway: undefined, places: undefined, turns: { sedan: 90 }, paving: [{ id: "a", ring: planned(ring) }] })
  const { placeOf, wx, wz, surfaces, halfOf } = plotOf(one)
  const [suv, sedan] = ["suv", "sedan"].map((key) => { const [x, z] = placeOf(key); return [wx(x), wz(z)] })
  for (const [x, z] of [suv, sedan]) assert.ok(surfaces.some((shape) => isInside(shape, x, z)))
  assert.ok(Math.abs(suv[0] - sedan[0]) > halfOf("suv")[0] + halfOf("sedan")[0] || Math.abs(suv[1] - sedan[1]) > halfOf("suv")[1] + halfOf("sedan")[1])
})
test("płyta jest przycięta do działki i ma to samo pole", () => {
  const region = [[0, 0], [10, 0], [10, 10], [0, 10]]
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`)
  near(topArea(slab([[2, 2], [4, 2], [4, 4], [2, 4]], region, fan)), 4)
  near(topArea(slab([[8, 8], [14, 8], [14, 9], [8, 9]], region, fan)), 2)
  near(topArea(slab([[2, 4], [4, 4], [4, 2], [2, 2]], [...region].reverse(), fan)), 4)
  assert.equal(slab([[12, 2], [14, 2], [14, 4]], region, fan).length, 0)
})
test("auto omija dom, trzyma się kostki i wyjeżdża prosto przez bramę", () => {
  const paved = (x, z) => (x > -1 && x < 1 && z > -6 && z < 3) || (x > -1 && x < 7 && z > 1 && z < 3) || (x > 5 && x < 7 && z > 1)
  const cost = (x, z) => (x > 1.2 && z < 0.8 ? Infinity : paved(x, z) ? 1 : 5)
  for (const turn of [0, Math.PI / 2, Math.PI, 3]) {
    const way = wayOut([0, -3], turn, { x: 6, z: 7, angle: 0 }, cost)
    assert.ok(way, String(turn))
    const spots = way.points
    assert.ok(spots.every(([x, z]) => cost(x, z) < Infinity))
    assert.ok(spots.filter(([x, z]) => z > 7 || paved(x, z)).length / spots.length > 0.85)
    const gate = spots.reduce((best, one) => (Math.abs(one[1] - 7) < Math.abs(best[1] - 7) ? one : best))
    assert.ok(Math.abs(gate[0] - 6) < 0.05)
    assert.ok(Math.abs(alongWay(way, 1).angle) < 0.02)
    if (turn === 0) assert.equal(way.reversed, false)
    if (turn === Math.PI) assert.equal(way.reversed, true)
  }
  assert.equal(wayOut([0, 0], 0, { x: 6, z: 7, angle: 0 }, (x, z) => (z > 3 && z < 4 ? Infinity : 1)), null)
})

const { cornersOf, fromGarage, inGarage } = await load("src/utils/house-scene/house/garages.ts")
test("garaż wolnostojący: narożniki i środek zgadzają się po obrocie", () => {
  const one = { id: "g", at: [100, 200], size: [400, 600], turn: 90 }
  assert.deepEqual(fromGarage(one, 0, 300).map(Math.round), [400, 200])
  assert.ok(inGarage(one, [390, 200]) && !inGarage(one, [100, 450]))
  for (const corner of cornersOf(one)) assert.ok(inGarage(one, corner, 1) && !inGarage(one, corner, -1))
})
test("rośliny, lampy i stacja omijają garaż wolnostojący", () => {
  const { toPlan } = plotOf(house())
  const one = house({ garages: [{ id: "g", at: toPlan(6, -4), size: [600, 700], turn: 20 }] })
  const { trees, bushes, lamps, garages } = groundsOf(one)
  const { placeOf, wx, wz } = plotOf(one)
  assert.equal(garages.length, 1)
  const spots = [...trees, ...bushes, ...lamps, ...["station", "septic"].map((key) => { const [x, z] = placeOf(key); return [wx(x), wz(z)] })]
  for (const [x, z] of spots) assert.ok(!isInside(garages[0], x, z), `${x} ${z}`)
})
test("brama poza dyskiem zostaje, gdy sięga tam działka", () => {
  const ring = planned([[-14, -20], [14, -20], [14, 8], [-14, 8]])
  const { toPlan } = plotOf(house())
  const gates = [{ id: "a", at: toPlan(-11, 0)[0], width: 400 }]
  assert.equal(groundsOf(house({ gates })).gates.length, 0)
  assert.equal(groundsOf(house({ gates, plot: { ring } })).gates.length, 1)
})
test("w kole każda brama stoi na jego krawędzi, a na całej działce na swoim miejscu", () => {
  const { toPlan, size } = plotOf(house())
  const ring = planned([[-18, -12], [18, -12], [18, 14], [-18, 14]])
  const gates = [-14, -3, 7.5, 14].map((x, i) => ({ id: String(i), at: toPlan(x, 0)[0], width: 350 }))
  const all = groundsOf(house({ gates, plot: { ring } }))
  assert.equal(all.gates.length, 4)
  const taken = [{ from: Math.min(all.wicket[0], all.panel[0]), to: Math.max(all.wicket[1], all.panel[1]) }, ...all.gates.map(({ disc }) => disc)].sort((a, b) => a.from - b.from)
  for (const { from, to } of taken) assert.ok(from > -size.radius && to < size.radius && to - from > 0.3)
  taken.slice(1).forEach(({ from }, i) => assert.ok(from >= taken[i].to - 1e-6, JSON.stringify(taken)))
})
test("w kole brama staje tam, gdzie krawędź przecina skośna kostka", () => {
  const { toPlan } = plotOf(house())
  const ring = planned([[-18, -12], [18, -12], [18, 20], [-18, 20]])
  const paving = [{ id: "a", ring: planned([[2.5, 5], [5.5, 5], [14, 20], [11, 20]]) }]
  const [gate] = groundsOf(house({ gates: [{ id: "a", at: toPlan(12.5, 0)[0], width: 300 }], paving, plot: { ring } })).gates
  assert.ok(gate.disc.at > 4 && gate.disc.at < 7, JSON.stringify(gate))
})

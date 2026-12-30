import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { landOf, landProblem, crosses, areaOf } = await load("src/utils/house-scene/house/land.ts")
const { plotOf, plotProblem } = await load("src/utils/house-scene/house/plot.ts")
const { groundsOf } = await load("src/utils/house-scene/house/grounds.ts")
const { upgrade } = await load("src/utils/house-scene/house/upgrade.ts")
const DISC = { radius: 9.4, middle: -2.2 }
const HOME = [[-5, -6], [4, -6], [4, 0.7], [-5, 0.7]]
const RINGS = {
  wąska: [[-6, -20], [5.5, -20], [5.5, 5], [-6, 5]],
  duża: [[-20, -40], [25, -40], [25, 12], [-20, 12]],
  skośna: [[-9, -14], [12, -17], [10, 4], [-8, 9]],
  "w kształcie L": [[-8, -10], [8, -10], [8, -30], [20, -30], [20, 6], [-8, 6]],
  mała: [[-6, -7], [5, -7], [5, 4], [-6, 4]],
}
const house = (ring, more = {}) => {
  const one = upgrade(JSON.parse(readFileSync("examples/start.json", "utf8")))
  const { toPlan } = plotOf(one)
  one.outside = { ...one.outside, ...more, plot: { ring: ring.map(([x, z]) => toPlan(x, z)) } }
  return one
}

test("zły kształt działki jest rozpoznany", () => {
  assert.equal(landProblem([[0, 0], [1, 0]], HOME), "few")
  assert.equal(landProblem([[-9, -9], [9, 9], [9, -9], [-9, 9]], HOME), "cross")
  assert.equal(landProblem([[-3, -9], [9, -9], [9, 9], [-3, 9]], HOME), "house")
  for (const ring of Object.values(RINGS)) assert.equal(landProblem(ring, HOME), null)
  assert.equal(landOf(undefined, HOME, DISC), null)
})
for (const [name, ring] of Object.entries(RINGS)) for (const points of [ring, [...ring].reverse()]) {
  const land = landOf(points, HOME, DISC)
  test(`działka ${name}: przejście od koła do granicy`, () => {
    for (const [x, z] of land.outline(0)) assert.ok(Math.abs(Math.hypot(x, z - DISC.middle) - DISC.radius) < 0.02)
    const last = land.outline(1)
    for (const corner of ring) assert.ok(last.some(([x, z]) => Math.hypot(x - corner[0], z - corner[1]) < 0.01))
    assert.ok(Math.abs(areaOf(last) - land.area) < 0.01)
    if (!name.includes("L")) for (const spread of [0.25, 0.5, 0.75]) assert.ok(!crosses(land.outline(spread)))
    for (const { from: [x, z] } of land.rim) assert.ok(Number.isFinite(x + z))
    for (const { to: [x, z], out: [a, b] } of land.rim) assert.ok(!land.within(x + a * 0.05, z + b * 0.05) && land.within(x - a * 0.05, z - b * 0.05) || ring.some((one) => Math.hypot(one[0] - x, one[1] - z) < 0.1))
    for (const [x, z] of ring) assert.ok(Math.hypot(x - land.centre[0], z - land.centre[1]) <= land.radius + 1e-6)
  })
  test(`działka ${name}: co widać w kole, a co na całej`, () => {
    for (let x = -22; x < 26; x += 1.3) for (let z = -41; z < 13; z += 1.3) {
      const [from, to] = land.spanOf(x, z)
      assert.equal(from <= 0 && to >= 0 && from !== 0, land.inDisc(x, z), `${x} ${z}`)
      assert.equal(from <= 1 && to > 1, land.within(x, z), `${x} ${z}`)
    }
  })
}
test("front działki idzie za skosem", () => {
  const land = landOf(RINGS.skośna, HOME, DISC)
  const { z, angle } = land.frontAt(-3)
  assert.ok(z > 6 && z < 9 && angle > 0.2 && angle < 0.35, `${z} ${angle}`)
  assert.equal(land.frontAt(-30), null)
})
test("dom bez działki i dom ze złą działką zostają przy kole", () => {
  assert.equal(plotOf(upgrade(JSON.parse(readFileSync("examples/start.json", "utf8")))).land, null)
  const bad = house([[0, -9], [9, -9], [9, 9], [0, 9]])
  assert.equal(plotProblem(bad), "house")
  assert.equal(plotOf(bad).land, null)
  assert.equal(plotOf({ ...house([[-15, -20], [15, -20], [15, 9], [-15, 9]]), kind: "apartment" }).land, null)
})
test("koło wygląda tak samo z działką i bez, a drzewa, szambo i stacja mieszczą się na działce", () => {
  const plain = groundsOf(upgrade(JSON.parse(readFileSync("examples/start.json", "utf8"))))
  for (const ring of [[[-7, -30], [6, -30], [6, 9], [-7, 9]], [[-25, -40], [30, -35], [25, 14], [-20, 8]]]) {
    const one = house(ring)
    const { land, placeOf, wx, wz } = plotOf(one)
    const { far, farRoute, ...grounds } = groundsOf(one)
    for (const key of ["trees", "bushes", "route", "lamps", "gate", "wicket"]) assert.deepEqual(grounds[key], plain[key])
    for (const [x, z] of [...far.trees, ...far.bushes]) assert.ok(land.within(x, z, 0.5) && !land.inDisc(x, z))
    assert.ok(far.trees.length <= 9 && far.bushes.length <= 14 && far.trees.length > 0)
    for (const key of ["septic", "station"]) { const [x, z] = placeOf(key); assert.ok(land.within(wx(x), wz(z), 0.45) && land.inDisc(wx(x), wz(z), 0.5), key) }
    assert.ok(land.within(...farRoute.at(-1)))
  }
})

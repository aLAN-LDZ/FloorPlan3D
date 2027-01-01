import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { insetOf, isInside, landOf, landProblem, crosses, areaOf } = await load("src/utils/house-scene/house/land.ts")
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

const BENT = {
  ...RINGS,
  "z ostrym rogiem": [[-15, -11], [30, -20], [16, 11], [-16, 9]],
  "z zaokrąglonym rogiem": [[-20, -20], [20, -20], [20, 8], [19.8, 9], [19.2, 9.7], [18.3, 10], [-20, 10]],
  "z wcięciem": [[-20, -20], [8, -20], [10, -12], [12, -20], [28, -24], [20, 12], [-20, 12]],
}
for (const [name, ring] of Object.entries(BENT)) for (const depth of [0.05, 0.4, 1]) test(`warstwy ziemi pod działką ${name} nie zawijają się na rogach (${depth} m)`, () => {
  const land = landOf(ring, HOME, DISC)
  const shares = land.rim.map(({ share }) => share)
  for (const spread of name.includes("L") ? [1] : [0.5, 1]) {
    const outline = land.outline(spread)
    const inner = insetOf(outline, shares, depth).map(([x, z], i) => [outline[i][0] + x * depth, outline[i][1] + z * depth])
    assert.ok(!crosses(spread < 1 ? inner : inner.filter((_, i) => !shares[i])))
    assert.ok(inner.every(([x, z]) => isInside(outline, x, z)))
    inner.forEach(([x, z], i) => {
      const [a, b, c, d] = [outline[i], outline[(i + 1) % outline.length], [x, z], inner[(i + 1) % inner.length]]
      assert.ok((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) > 0)
    })
  }
})

test("brama we wnęce mieści się między ogrodzeniami", () => {
  const land = landOf([[-20, -22], [12, -21], [12, 9], [-1.7, 9], [-1.7, 6.3], [-4.5, 6.3]], HOME, DISC)
  const [from, to] = land.between(-4.6, -1.6)
  assert.ok(from > -4.5 && to <= -1.7 + 0.24 + 1e-9 && to - from > 2.7)
  assert.deepEqual(land.between(3, 6), [3, 6])
  assert.deepEqual(land.between(-1.5, 1.5).map((x) => +x.toFixed(2)), [-1.46, 1.54])
})

test("łącznik furtki sięga bramy w kole i ogrodzenia na działce", () => {
  const one = house([[-20, -22], [12, -21], [12, 9], [-1.67, 9], [-1.67, 6.3], [-4.53, 6.3]])
  const { toPlan } = plotOf(one)
  one.outside.gates = [{ id: "a", at: toPlan(-3.1, 0)[0], width: 500 }]
  const { gates, panel, discPanel } = groundsOf(one)
  assert.ok(gates[0].to - gates[0].from < gates[0].disc.to - gates[0].disc.from + 1e-9)
  assert.ok(Math.abs(discPanel[0] - gates[0].disc.to - 0.05) < 1e-9)
  assert.ok(Math.abs(panel[0] - gates[0].to - 0.05) < 1e-9)
})

test("furtka stoi tam, gdzie ją ustawiono, a domofon obok niej", () => {
  const ring = [[-20, -22], [22, -21], [22, 12], [-20, 9]]
  for (const x of [-12, 3, 15]) {
    const one = house(ring)
    one.outside.wicket = plotOf(one).toPlan(x, 0)[0]
    const { size } = plotOf(one)
    const { wicket, discWicket, intercom, discIntercom, gates } = groundsOf(one)
    assert.ok(Math.abs((wicket[0] + wicket[1]) / 2 - x) < 0.01)
    assert.ok(Math.abs(intercom - x) < 1.3 && Math.abs(discIntercom - (discWicket[0] + discWicket[1]) / 2) < 1.3)
    assert.ok(discWicket[0] > -size.radius + 1 && discWicket[1] < size.radius - 0.5)
    for (const { disc } of gates) assert.ok(disc.to < discWicket[0] || disc.from > discWicket[1])
  }
})
test("szambo i stacja spoza koła stają na jego obrzeżu", () => {
  const one = house([[-25, -40], [30, -35], [25, 14], [-20, 8]])
  const { toPlan, land, size } = plotOf(one)
  one.outside.places = { septic: toPlan(16, 2), station: toPlan(-14, -20) }
  const { outposts } = groundsOf(one)
  for (const { disc, land: far } of Object.values(outposts)) {
    const away = Math.hypot(disc[0], disc[1] - size.middle)
    assert.ok(away < size.radius - 0.5 && away > size.radius - 2)
    assert.ok(land.within(...far) && !land.inDisc(...far))
  }
  one.outside.places = { septic: toPlan(5, 4), station: toPlan(5.5, -5) }
  for (const { disc, land: far } of Object.values(groundsOf(one).outposts)) assert.deepEqual(disc, far)
})
test("podjazd i ścieżka nie powstają same, gdy rysuje je użytkownik", () => {
  const one = house([[-20, -22], [22, -21], [22, 12], [-20, 9]])
  const usual = groundsOf(one)
  assert.ok(usual.paved && usual.trail && usual.gates.length === 1)
  one.outside.drawn = ["driveway", "path"]
  const { paved, trail, gates } = groundsOf(one)
  assert.ok(!paved && !trail && gates.length === 0)
  const { toPlan } = plotOf(one)
  one.outside.paving = [{ id: "a", ring: [[-4.6, 0.8], [-1.6, 0.8], [-1.6, 13], [-4.6, 13]].map((at) => toPlan(...at)) }]
  assert.equal(groundsOf(one).gates.length, 1)
})

test("furtka może stać w boku działki prostopadłym do bramy", () => {
  const one = house([[-20, -22], [22, -21], [22, 12], [-1.5, 12], [-1.5, 8], [-20, 8]])
  const { toPlan, land } = plotOf(one)
  one.outside.gates = [{ id: "a", at: toPlan(-3.5, 0)[0], width: 500 }]
  one.outside.wicket = toPlan(-1.5, 10.6)
  const { aslant, farRoute, discWicket, gates } = groundsOf(one)
  assert.ok(Math.abs(aslant.angle + Math.PI / 2) < 1e-6 && aslant.share === 1)
  assert.ok(Math.abs(aslant.leaf[0] + 1.26) < 1e-6 && Math.abs(aslant.leaf[1] - 10.6) < 0.01)
  assert.ok(Math.hypot(aslant.bell[0] - aslant.leaf[0], aslant.bell[1] - aslant.leaf[1]) < 1.3)
  assert.ok(aslant.hole[0] > 0 && aslant.hole[1] < 1)
  assert.ok(farRoute.slice(1).every((at) => land.within(...at)))
  assert.deepEqual(farRoute.at(-1).map((v) => +v.toFixed(3)), aslant.leaf.map((v) => +v.toFixed(3)))
  for (const { disc } of gates) assert.ok(disc.to < discWicket[0] || disc.from > discWicket[1])
  one.outside.wicket = toPlan(12, 12)
  assert.equal(groundsOf(one).aslant, null)
  assert.ok(Math.abs((groundsOf(one).wicket[0] + groundsOf(one).wicket[1]) / 2 - 12) < 0.01)
})

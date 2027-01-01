import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { plotOf } = await load("src/utils/house-scene/house/plot.ts")
const { groundsOf } = await load("src/utils/house-scene/house/grounds.ts")
const { closed } = await load("creator/model.ts")
const { upgrade } = await load("src/utils/house-scene/house/upgrade.ts")
const box = (w, d) => ({ walls: [[[0, 0], [w, 0]], [[w, 0], [w, d]], [[0, d], [w, d]], [[0, 0], [0, d]]].map(([from, to], i) => ({ id: `s${i}`, from, to, thick: 40 })) })
const start = () => upgrade(JSON.parse(readFileSync("examples/start.json", "utf8")))
const big = (w, d, at = w / 2) => { const one = start(); one.items = []; one.outside = { ...one.outside, patio: [], seed: 5 }; delete one.outside.step; one.levels = [{ id: "ground", ...box(w, d), rooms: [], openings: [{ id: "d", kind: "entry", wall: "s2", at, width: 100 }] }]; return one }

for (const dir of ["examples", "tests/houses"]) for (const file of readdirSync(dir).filter((one) => one.endsWith(".json"))) test(`${file}: działka ma dotychczasowy rozmiar`, () => {
  const { size } = plotOf(upgrade(JSON.parse(readFileSync(`${dir}/${file}`, "utf8"))))
  assert.deepEqual([size.radius, +size.middle.toFixed(9), size.right, size.left, size.back], [9.4, -2.2, 0, 0, 0])
})
test("większy dom mieści się na większej działce", () => {
  for (const [w, d, at] of [[2600, 1200], [1200, 2400], [3000, 2500], [2400, 1000, 100], [2400, 1000, 2200]]) {
    const one = big(w, d, at)
    const { middle, radius, size } = plotOf(one)
    assert.ok(size.radius > 9.4)
    for (const [x, z] of [[0, 0], [w, 0], [0, d], [w, d]]) assert.ok(Math.hypot(x - middle[0], z - middle[1]) < radius - 200, `${w}×${d}`)
    const { trees, bushes } = groundsOf(one)
    assert.ok(trees.length >= 3 && bushes.length >= 6)
  }
})
test("obrys: zamknięty dopiero, gdy ściany się schodzą", () => {
  const rects = box(1000, 800).walls.map(({ from, to, thick }) => [Math.min(from[0], to[0]) - thick / 2, Math.max(from[0], to[0]) + thick / 2, Math.min(from[1], to[1]) - thick / 2, Math.max(from[1], to[1]) + thick / 2])
  assert.equal(closed([]), false)
  assert.equal(closed(rects.slice(0, 3)), false)
  assert.equal(closed(rects), true)
})
const doorIn = (wall, at, extra = []) => { const one = JSON.parse(readFileSync("examples/bungalow.json", "utf8")); Object.assign(one.levels[0].openings.find(({ kind }) => kind === "entry"), { wall, at }); one.levels[0].walls.push(...extra); return upgrade(one) }
test("drzwi wejściowe w innej ścianie albo głęboko we wnęce nie powiększają działki do hektarów", () => {
  const wing = (z) => [{ id: "g", from: [-600, 300], to: [-600, z], thick: 40 }, { id: "g2", from: [-600, z], to: [20, z], thick: 40 }]
  for (const [wall, at, extra] of [["prawa", 600], ["prawa", 100], ["lewa", 600], ["ogrod", 600], ["ulica", 440, wing(1580)], ["ulica", 440, wing(1980)]]) {
    const moved = doorIn(wall, at, extra)
    const { size, wz } = plotOf(moved)
    assert.ok(size.radius < 13, `${wall} ${at}: ${size.radius}`)
    for (const { from, to, thick } of moved.levels[0].walls) assert.ok(wz(Math.max(from[1], to[1]) + thick / 2) < 7.2 - 1.5)
  }
})
test("położenie rysunku na planie nie zmienia wielkości działki", () => {
  const [near, far] = [doorIn("lewa", 600), doorIn("lewa", 600)]
  for (const wall of far.levels[0].walls) for (const key of ["from", "to"]) wall[key] = wall[key].map((one) => one + 3000)
  assert.equal(plotOf(near).size.radius.toFixed(6), plotOf(far).size.radius.toFixed(6))
})

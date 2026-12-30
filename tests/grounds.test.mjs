import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { groundsOf } = await load("src/utils/house-scene/house/grounds.ts")
const { plotOf, DRIVEWAY } = await load("src/utils/house-scene/house/plot.ts")
const { upgrade } = await load("src/utils/house-scene/house/upgrade.ts")
const house = () => upgrade(JSON.parse(readFileSync("examples/start.json", "utf8")))
const planned = (one, x0, x1, z0, z1) => { const { toPlan } = plotOf(one); const [a, b] = [toPlan(x0, z0), toPlan(x1, z1)]; return [a[0], b[0], a[1], b[1]] }

test("dom bez wpisów ma działkę jak dotąd", () => {
  const { drive, wicket, trees, bushes, lamps, route } = groundsOf(house())
  assert.deepEqual([...drive], [...DRIVEWAY])
  assert.deepEqual([...wicket], [-1.1, -0.24])
  assert.deepEqual([trees.length, bushes.length, lamps.length, route.length], [3, 6, 4, 2])
})
test("rośliny losują się powtarzalnie i omijają drogi oraz dom", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const one = house()
    one.outside.seed = seed
    one.outside.driveway = planned(one, 2, 5, 0.74, 5)
    one.outside.path = [planned(one, -1.2, -0.2, 2.6, 4), planned(one, -3, -0.2, 3.9, 4.8), planned(one, -3, -2, 4.7, 6)]
    const all = groundsOf(one)
    assert.deepEqual(all, groundsOf(one))
    assert.ok(all.trees.length >= 2 && all.bushes.length >= 4, `${seed}: ${all.trees.length} ${all.bushes.length}`)
    for (const [x, z] of [...all.trees, ...all.bushes]) {
      assert.ok(Math.hypot(x, z - plotOf(one).size.middle) < plotOf(one).size.radius - 0.5)
      assert.ok(!(x > 1.9 && x < 5.1 && z > 0.7), `podjazd ${seed}`)
      assert.ok(![[-1.2, -0.2, 2.6, 4], [-3, -0.2, 3.9, 4.8], [-3, -2, 4.7, 9]].some(([a, b, c, d]) => x > a && x < b && z > c && z < d), `ścieżka ${seed}`)
    }
  }
})
test("furtka stoi na końcu ścieżki, a trasa po niej biegnie", () => {
  const one = house()
  one.outside.path = [planned(one, -1.2, -0.2, 2.6, 4), planned(one, -0.3, 3, 3.6, 4.4), planned(one, 2, 3, 4.3, 5)]
  const { wicket, exit, route } = groundsOf(one)
  assert.ok(Math.abs(exit - 2.5) < 0.01 && wicket[0] < 2.5 && wicket[1] > 2.5)
  assert.ok(route.length >= 5)
})
test("furtka nie wchodzi w bramę", () => {
  for (const x of [-4, -3, -2, -1.5]) {
    const one = house()
    one.outside.path = [planned(one, x - 0.5, x + 0.5, 3, 5)]
    const { wicket, gate } = groundsOf(one)
    assert.ok(wicket[1] < gate[0] || wicket[0] > gate[1], String(x))
  }
})
test("dom bez garażu nie ma podjazdu, dopóki nie ma czego nim wozić", () => {
  const bare = (more = {}) => {
    const one = { ...house(), devices: [], ...more }
    one.levels[0].openings = one.levels[0].openings.filter(({ kind }) => kind !== "garage")
    return one
  }
  assert.equal(groundsOf({ ...house(), devices: [] }).paved, true)
  assert.equal(groundsOf(bare()).paved, false)
  assert.equal(groundsOf(bare({ devices: ["suv"] })).paved, true)
  assert.equal(groundsOf(bare({ entities: { driveway_gate: "cover.brama" } })).paved, true)
  const own = bare()
  own.outside.driveway = planned(own, 2, 5, 0.74, 5)
  assert.equal(groundsOf(own).paved, true)
  const path = bare()
  path.outside.path = [planned(path, -3.5, -2.5, 3, 5)]
  const { wicket, panel } = groundsOf(path)
  assert.ok(Math.abs((wicket[0] + wicket[1]) / 2 + 3) < 0.01 && panel[1] > panel[0])
})

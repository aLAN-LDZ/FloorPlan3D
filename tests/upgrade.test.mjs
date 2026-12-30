import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { VERSION, isAhead, isNewer, upgrade } = await load("src/utils/house-scene/house/upgrade.ts")
const { pack } = await load("src/utils/house-scene/house/pack.ts")
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"))
const files = readdirSync(new URL("houses", import.meta.url)).filter((one) => one.endsWith(".json"))

test("jest dom z każdej wersji", () => {
  const versions = new Set(files.map((file) => read(`houses/${file}`).version))
  for (let version = 1; version < VERSION; version++) assert.ok(versions.has(version), `brakuje tests/houses/v${version}.json`)
})
for (const file of files) {
  test(`${file}: otwiera się w tej wersji i nic nie ginie`, () => {
    const old = read(`houses/${file}`)
    const before = JSON.stringify(old)
    const now = upgrade(old)
    assert.equal(now.version, VERSION)
    assert.equal(JSON.stringify(old), before)
    assert.deepEqual(now, upgrade(old))
    assert.deepEqual(now, upgrade(now))
    assert.deepEqual(now.levels, old.levels)
    assert.equal(new Set(now.items.map(({ id }) => id)).size, now.items.length)
  })
}
test("wersja 1: meble i rekuperator stają się przedmiotami", () => {
  const old = read("houses/v1.json")
  const now = upgrade({ ...old, mine: { kept: true } })
  assert.equal(now.items.length, old.furniture.length + 1)
  old.furniture.forEach((one, i) => assert.deepEqual(now.items[i], { id: now.items[i].id, ...one }))
  assert.deepEqual(now.items.at(-1), { id: "recuperator", item: "recuperator", room: "garaz", at: old.equipment.recuperator })
  assert.equal(now.furniture, undefined)
  assert.equal(now.equipment.recuperator, undefined)
  assert.deepEqual(now.mine, { kept: true })
})
test("nowszy i uszkodzony dom nie są ruszane", () => {
  const house = upgrade(read("houses/v1.json"))
  assert.ok(isNewer({ ...house, version: VERSION + 1 }))
  assert.equal(upgrade({ ...house, version: VERSION + 1 }), null)
  for (const bad of [null, {}, [], "dom", { ...house, version: 0 }, { ...house, levels: [] }]) assert.equal(upgrade(bad), null)
})
test("dom niesie własną kopię przedmiotu usuniętego z biblioteki", () => {
  const house = { ...upgrade(read("houses/v1.json")), items: [{ id: "a", item: "stary", room: "salon", at: [0, 0] }], library: { stary: { name: {} } } }
  assert.deepEqual(pack(house, () => undefined).library, house.library)
  assert.deepEqual(pack(house, () => ({ name: { pl: "nowy" } })).library.stary, { name: { pl: "nowy" } })
})
test("dom z nowszej wersji programu nie otwiera się w starszej", () => {
  for (const [saved, mine] of [["0.1.1", "0.1.0"], ["0.10.0", "0.9.9"], ["1.0.0", "0.9.0"], ["0.1.1-beta.1", "0.1.0"], ["0.1.1-beta.10", "0.1.1-beta.2"], ["0.1.1", "0.1.1-beta.3"]]) {
    assert.ok(isAhead({ app: saved }, mine))
    assert.ok(!isAhead({ app: mine }, saved))
  }
  for (const [house, mine] of [[{ app: "0.1.0" }, "0.1.0"], [{}, "0.1.0"], [null, "0.1.0"], [{ app: "0.2.0" }, undefined]]) assert.ok(!isAhead(house, mine))
})

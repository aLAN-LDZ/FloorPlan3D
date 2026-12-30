import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { keepCopy } = await load("creator/backups.ts")
const DAY = 86_400_000
const START = new Date(2026, 11, 30, 10).getTime()
function shelf(t) {
  const folder = mkdtempSync(join(tmpdir(), "floorplan3d-"))
  t.after(() => rmSync(folder, { recursive: true }))
  const save = (app, name) => { for (const file of ["house.json", "creator.json"]) writeFileSync(join(folder, file), JSON.stringify({ version: 2, app, name })) }
  const list = () => { try { return readdirSync(join(folder, "backup")).sort() } catch { return [] } }
  return { folder, save, list }
}

test("kopia leży w backup, z datą i wersją w nazwie", (t) => {
  const { folder, save, list } = shelf(t)
  save("0.1.0", "a")
  keepCopy(folder, "0.1.1", { now: START })
  assert.deepEqual(list(), ["2026-12-30_10-00-00_0.1.0"])
  assert.deepEqual(readdirSync(folder).sort(), ["backup", "creator.json", "house.json"])
  assert.equal(JSON.parse(readFileSync(join(folder, "backup", list()[0], "house.json"), "utf8")).name, "a")
})
test("ten sam dom nie dostaje drugiej kopii", (t) => {
  const { folder, save, list } = shelf(t)
  save("0.1.0", "a")
  for (const now of [START, START + 1000, START + 3 * DAY]) keepCopy(folder, "0.1.1", { force: true, now })
  assert.equal(list().length, 1)
})
test("zwykłe zapisy robią kopię raz na dobę, a nowsza wersja i nowy dom od razu", (t) => {
  const { folder, save, list } = shelf(t)
  const at = (name, app, now, more) => { save(app, name); keepCopy(folder, "0.1.1", { now, ...more }) }
  at("a", "0.1.1", START)
  at("b", "0.1.1", START + 1000)
  assert.equal(list().length, 1)
  at("c", "0.1.1", START + 2000, { force: true })
  at("d", "0.1.0", START + 3000)
  at("e", "0.1.1", START + 2 * DAY)
  assert.equal(list().length, 4)
  at("f", "0.1.1", START + 2 * DAY, { force: true })
  assert.equal(list().length, 5)
})
test("zostaje 20 kopii i ostatnia z każdej wersji, a cudzych folderów nic nie rusza", (t) => {
  const { folder, save, list } = shelf(t)
  mkdirSync(join(folder, "backup", "moje"), { recursive: true })
  save("0.1.0", "stary")
  keepCopy(folder, "0.1.1", { now: START })
  for (let i = 1; i <= 30; i++) {
    save("0.1.1", `dom ${i}`)
    keepCopy(folder, "0.1.1", { now: START + i * DAY })
  }
  assert.equal(list().length, 22)
  assert.ok(list().includes("moje") && list().includes("2026-12-30_10-00-00_0.1.0"))
})

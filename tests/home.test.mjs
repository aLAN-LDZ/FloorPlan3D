import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { groundsOf } = await load("src/utils/house-scene/house/grounds.ts")
const { plotOf } = await load("src/utils/house-scene/house/plot.ts")
const { upgrade } = await load("src/utils/house-scene/house/upgrade.ts")
const { complete, problemsOf } = await load("creator/complete.ts")
const read = (name) => upgrade(JSON.parse(readFileSync(`examples/${name}.json`, "utf8")))
const keys = (house) => problemsOf(house).map(({ key }) => key)

test("mieszkanie nie ma podjazdu nawet z autem, bramą i narysowanym podjazdem", () => {
  const one = { ...read("apartment"), devices: ["suv"], entities: { driveway_gate: "cover.brama" } }
  one.outside.driveway = [0, 300, 800, 1200]
  assert.equal(groundsOf(one).paved, false)
  assert.equal(groundsOf({ ...one, kind: "house" }).paved, true)
})
test("mieszkanie stoi na środku, gdziekolwiek ma drzwi wejściowe", () => {
  const one = read("apartment")
  const before = plotOf(one).toPlan(0, 0)
  const side = structuredClone(one)
  Object.assign(side.levels[0].openings.find(({ kind }) => kind === "entry"), { wall: "lewa", at: 500 })
  assert.deepEqual(plotOf(side).toPlan(0, 0), before)
  assert.deepEqual(keys(side).filter((key) => key === "problem.entrySide"), [])
  assert.ok(keys({ ...side, kind: "house" }).includes("problem.entrySide"))
})
test("mieszkanie nie dostaje kamer na działce", () => {
  const one = read("apartment")
  delete one.outside.cameras
  assert.deepEqual(complete(one).outside.cameras, [])
  assert.equal(complete({ ...one, kind: "house" }).outside.cameras.length, 2)
})
test("wybrany garaż w bryle przypomina o bramie", () => {
  const one = read("start")
  const bare = structuredClone(one)
  bare.levels[0].openings = bare.levels[0].openings.filter(({ kind }) => kind !== "garage")
  for (const garage of ["built", "both"]) {
    assert.ok(keys({ ...bare, garage }).includes("problem.noGarage"))
    assert.ok(!keys({ ...one, garage }).includes("problem.noGarage"))
  }
  for (const garage of ["none", "free", undefined]) assert.ok(!keys({ ...bare, garage }).includes("problem.noGarage"))
})

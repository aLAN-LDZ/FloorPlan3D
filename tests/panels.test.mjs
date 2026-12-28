import assert from "node:assert/strict"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { fieldIn, laidOf, snapField } = await load("src/utils/house-scene/house/panels.ts")
const { complete, devicesOf } = await load("creator/complete.ts")

const hip = { id: "r", level: "ground", over: [0, 1200, 0, 900], slopes: 4 }
const flat = { id: "f", level: "ground", over: [0, 1000, 0, 800], slopes: 0 }

test("dach bez ułożonych paneli jest pusty", () => assert.deepEqual(laidOf({ roofs: [hip] }), []))
test("panele leżą na tej połaci, na której jest ich środek", () => {
  for (const [at, side] of [[[600, 800], "z+"], [[600, 100], "z-"], [[60, 450], "x-"], [[1140, 450], "x+"]]) {
    const [one] = laidOf({ roofs: [hip], panels: [{ id: "a", roof: "r", at, columns: 1, rows: 1 }] })
    assert.equal(one.side, side)
    assert.equal(one.spots.length, 1)
  }
})
test("panele wystające poza trójkątną połać i zachodzące pod piętro znikają", () => {
  const field = { id: "a", roof: "r", at: [600, 730], columns: 9, rows: 2 }
  const count = laidOf({ roofs: [hip], panels: [field] })[0].spots.length
  assert.ok(count > 9 && count < 18, String(count))
  assert.ok(laidOf({ roofs: [hip], panels: [field] }, [[0, 600, 0, 900]])[0].spots.length < count)
})
test("prostokąt wypełnia się panelami, a kliknięcie daje jeden", () => {
  assert.deepEqual(fieldIn(flat, [100, 100, 100, 100]), { roof: "f", at: [100, 100], columns: 1, rows: 1 })
  const field = fieldIn(flat, [100, 900, 100, 700])
  assert.deepEqual([field.columns, field.rows], [4, 3])
  assert.equal(laidOf({ roofs: [flat], panels: [{ id: "a", ...field }] })[0].spots.length, 12)
})
const house = { version: 2, name: "", heights: { terrain: -30, ceiling: 270 }, outside: { patio: [], buttons: {} }, equipment: { inverter: { wall: 0, at: 0, battery: 0 }, wallbox: [0, 0], powerBox: 0, heatPump: 0, heatPumpRoom: "", water: [0, 0] },
  levels: [{ id: "ground", name: "", openings: [], rooms: [{ id: "salon", name: "", kind: "living", floor: "oak", inside: [[22, 978, 22, 778]] }], walls: [[[0, 0], [1000, 0]], [[1000, 0], [1000, 800]], [[0, 800], [1000, 800]], [[0, 0], [0, 800]]].map(([from, to], i) => ({ id: `w${i}`, from, to, thick: 44 })) }] }
test("w domu z kreatora stoją tylko dodane urządzenia, a w starszym pliku wszystkie", () => {
  assert.deepEqual(complete(house).devices, [])
  assert.deepEqual(complete({ ...house, devices: ["battery"] }).devices, ["battery"])
  assert.deepEqual(devicesOf({ ...house, outside: { ...house.outside, places: { suv: [0, 0] } } }, true, ["water"]), ["water", "suv"])
  assert.equal(devicesOf(house, false).length, 10)
})

const one = { id: "a", roof: "f", at: [300, 300], columns: 1, rows: 1 }
const snapped = (roof, first, at, own) => snapField({ roofs: [roof], panels: [first] }, [], { roof: roof.id, at, columns: 1, rows: 1 }, own)
test("panel obok innego wskakuje do jego siatki i na niego nie wchodzi", () => {
  const slope = { ...one, roof: "r", at: [600, 740] }
  const [cell] = laidOf({ roofs: [hip], panels: [slope] })[0].cells
  assert.deepEqual(snapped(hip, slope, [723, 752]).at, [715, 740])
  assert.deepEqual(snapped(hip, slope, [472, 731]).at, [485, 740])
  const above = snapped(hip, slope, [590, 560])
  assert.equal(above.at[0], 600)
  const [other] = laidOf({ roofs: [hip], panels: [{ id: "b", ...above }] })[0].cells
  assert.ok(cell[2] - other[3] > 0 && cell[2] - other[3] < 3, String(cell[2] - other[3]))
  assert.notDeepEqual(snapped(hip, slope, [610, 745]).at, [600, 740])
})
test("na płaskim dachu rzędy trzymają odstęp, a z daleka nic nie przyciąga", () => {
  const next = snapped(flat, one, [470, 310]).at
  assert.deepEqual(next, [474, 300])
  assert.deepEqual(snapped(flat, one, [800, 650]).at, [800, 650])
})
test("nowy panel bierze ułożenie sąsiada, a przesuwany w innym ułożeniu zostaje", () => {
  const turned = { ...one, turned: true }
  assert.equal(snapped(flat, turned, [420, 300]).turned, true)
  assert.deepEqual(snapped(flat, turned, [470, 310], "b").at, [470, 310])
})

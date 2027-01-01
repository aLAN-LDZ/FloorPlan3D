import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { mountAt, mountOf } = await load("src/utils/house-scene/house/mounts.ts")
const { complete } = await load("creator/complete.ts")
const lines = [[[0, 0], [1600, 0]], [[1600, 0], [1600, 1000]], [[0, 1000], [1600, 1000]], [[0, 0], [0, 1000]], [[800, 0], [800, 1000]]]
const house = () => ({
  version: 2, heights: { ceiling: 260, terrain: -30 }, outside: { patio: [], buttons: {} }, items: [], buttons: [],
  equipment: { inverter: { wall: 20, at: 300, battery: 185 }, wallbox: [300, 1020], water: [500, 1020], powerBox: 300, heatPump: 600, heatPumpRoom: "" },
  levels: [{
    id: "ground", walls: lines.map(([from, to], i) => ({ id: `s${i}`, from, to, thick: 40 })),
    rooms: [{ id: "a", name: "a", kind: "hall", inside: [[20, 780, 20, 980]] }, { id: "b", name: "b", kind: "living", inside: [[820, 1580, 20, 980]] }],
    openings: [{ id: "d", kind: "entry", wall: "s2", at: 1000, width: 110 }, { id: "o", kind: "window", wall: "s0", at: 300, width: 200 }],
  }],
})

test("bez przypięcia urządzenia wiszą tam, gdzie dotąd", () => {
  assert.deepEqual(mountOf(house(), "heatPump"), { at: [1620, 600], turn: 90 })
  assert.deepEqual(mountOf(house(), "water"), { at: [500, 1020], turn: 0 })
})
test("urządzenie przypina się do każdej ściany zewnętrznej, a nie do wewnętrznej", () => {
  const spots = [[[1200, -80], [1200, -20], 180], [[-90, 400], [-20, 400], 270], [[1700, 800], [1620, 800], 90], [[1400, 1100], [1400, 1020], 0], [[790, 60], [790, -20], 180]]
  for (const [point, at, turn] of spots) assert.deepEqual(mountAt(house(), "heatPump", point), { at, turn })
})
test("urządzenie omija okna i inne urządzenia", () => {
  const { at: [x, z], turn } = mountAt(house(), "heatPump", [400, -40])
  assert.ok(turn === 180 && z === -20 && (x + 55 <= 295 || x - 55 >= 505))
  const box = mountAt(house(), "powerBox", [1640, 610])
  assert.ok(box.turn === 90 && Math.abs(box.at[1] - 600) >= 95)
})
test("urządzenie przypina się do garażu, także obróconego, ale nie do jego bramy", () => {
  const one = house()
  one.outside.garages = [{ id: "g", at: [2400, 500], size: [400, 600], turn: 90 }]
  const { at, turn } = mountAt(one, "wallbox", [2420, 780])
  assert.deepEqual([at.map(Math.round), turn], [[2420, 700], 0])
  assert.notEqual(mountAt(one, "wallbox", [2760, 500]).turn, 90)
})
test("przypięte urządzenie zostaje na swojej ścianie po uzupełnieniu domu", () => {
  const one = house()
  one.equipment.mounts = { heatPump: { at: [-20, 400], turn: 270 } }
  assert.deepEqual(complete(one, ["heatPump"]).equipment.mounts, one.equipment.mounts)
  assert.equal(complete(one).equipment.mounts, undefined)
})

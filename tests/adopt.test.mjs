import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { adopt } = await load("src/utils/house-scene/house/adopt.ts")
const { upgrade } = await load("src/utils/house-scene/house/upgrade.ts")
const house = () => upgrade(JSON.parse(readFileSync("examples/start.json", "utf8")))
const OLD = {
  type: "custom:floorplan3d-card", height: "600px", dim_after: 5, controls: true, pv_power: "sensor.pv", garage_door: "cover.garaz", driveway_gate: "binary_sensor.wjazd", driveway_gate_control: "switch.wjazd",
  wicket: "binary_sensor.furtka", wicket_control: "lock.furtka", doorbell_camera: "camera.domofon", cameras: { wjazd: "camera.wjazd" }, outdoor_temperature: "sensor.dwor",
  lights: { przed_domem: "light.wejscie", taras: ["light.taras", "switch.taras"], lazienka: "switch.lazienka" },
  temperatures: { salon: ["sensor.salon", "climate.salon"] }, rooms: { salon: ["light.salon", "light.led", "cover.salon", "sensor.wilgoc"] },
}
const done = adopt(house(), OLD)
const of = (entity) => done.buttons.filter((one) => one.entity === entity)
const inside = (id, [x, , z]) => done.levels.flatMap(({ rooms }) => rooms).find((one) => one.id === id).inside.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)

test("każde światło, brama i kamera ma jeden przycisk", () => {
  for (const id of ["light.wejscie", "light.taras", "switch.taras", "switch.lazienka", "light.salon", "light.led", "cover.salon", "cover.garaz", "camera.wjazd", "climate.salon"]) assert.equal(of(id).length, 1, id)
  for (const does of ["gate", "wicket", "doorbell"]) assert.equal(done.buttons.filter((one) => one.does === does).length, 1, does)
  assert.equal(new Set(done.buttons.map(({ id }) => id)).size, done.buttons.length)
  assert.ok(done.buttons.every(({ at }) => at.length === 3 && at.every(Number.isFinite)))
})
test("przyciski w pokoju nie zachodzą na siebie", () => {
  const here = done.buttons.filter(({ at }) => inside("salon", at))
  assert.equal(here.length, 4)
  here.forEach((a, i) => here.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) >= 55, `${a.id} ${b.id}`)))
})
test("lampy wiszą w swoich pokojach, a na zewnątrz zapalają swoje miejsce", () => {
  assert.ok(inside("salon", of("light.salon")[0].at) && inside("lazienka", of("switch.lazienka")[0].at) && inside("garaz", of("cover.garaz")[0].at))
  assert.equal(of("switch.taras")[0].lamp, "taras")
  assert.equal(of("light.led")[0].lamp.length, 2)
})
test("ustawienia ekranu i próby zostają poza domem", () => {
  for (const key of ["type", "height", "dim_after", "controls", "lights", "cameras", "outdoor_temperature"]) assert.equal(done.entities[key], undefined, key)
  assert.equal(done.entities.pv_power, "sensor.pv")
  assert.equal(done.entities.temperatures.na_dworze, "sensor.dwor")
})
test("przenosi się tylko raz i nie rusza własnych przycisków", () => {
  assert.equal(adopt(done, { lights: { salon: "light.inne" } }), done)
  const own = { ...house(), buttons: [{ id: "button", level: "ground", at: [750, 200, 1600], entity: "light.wejscie" }] }
  const next = adopt(own, OLD)
  assert.equal(next.buttons.filter(({ entity }) => entity === "light.wejscie").length, 1)
  assert.deepEqual(next.buttons[0].at, [750, 200, 1600])
  assert.equal(own.buttons[0].lamp, undefined)
})
test("rekuperator dostaje wentylator z pokoju z falownikiem", () => {
  const one = house()
  one.items = [...one.items.filter(({ item }) => item !== "recuperator"), { id: "recuperator", item: "recuperator", room: "garaz", at: [100, 100] }]
  assert.deepEqual(adopt(one, { rooms: { garaz: ["fan.reku"] } }).items.at(-1).entities, ["fan.reku"])
})

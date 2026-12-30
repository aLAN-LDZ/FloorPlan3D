import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

globalThis.localStorage ??= { getItem: () => null, setItem: () => {} }
const { createData } = await load("card/data.ts")
const state = (value, attributes = {}) => ({ state: String(value), attributes })
const states = {
  "weather.dom": state("cloudy", { temperature: 10, apparent_temperature: 7, humidity: 50, pressure: 1000, wind_speed: 36, wind_speed_unit: "km/h" }),
  "sensor.temp": state(3.4, { unit_of_measurement: "°C" }), "sensor.wilg": state(81), "sensor.cisn": state(101.5, { unit_of_measurement: "kPa" }),
}
const hass = (all) => () => ({ states: all, config: { latitude: 0, longitude: 0 }, callWS: async () => ({ response: {} }) })
const config = { weather: "weather.dom", temperatures: { na_dworze: "sensor.temp" }, outdoor_humidity: "sensor.wilg", outdoor_pressure: "sensor.cisn" }

test("stacja pogodowa jest ważniejsza niż prognoza", async () => {
  const data = createData(hass(states), config, true)
  assert.equal(data.moment().weather.temperature, 3)
  const { current } = await data.get("weather")
  assert.deepEqual([current.temp, +current.feels_like.toFixed(1), current.humidity, current.pressure], [3.4, 0.4, 81, 1015])
})
test("bez odczytu ze stacji zostaje prognoza", async () => {
  const data = createData(hass({ ...states, "sensor.temp": state("unavailable"), "sensor.wilg": state("unknown") }), { ...config, outdoor_pressure: undefined }, true)
  assert.equal(data.moment().weather.temperature, 10)
  const { current } = await data.get("weather")
  assert.deepEqual([current.temp, current.feels_like, current.humidity, current.pressure], [10, 7, 50, 1000])
})

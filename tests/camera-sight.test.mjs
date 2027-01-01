import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { firstSight, sightRays } = await load("src/utils/house-scene/house/camera-sight.ts")
const house = {
  levels: [{ id: "ground", walls: [{ id: "a", from: [-500, 300], to: [500, 300], thick: 20 }] }],
  outside: { cameras: [{ id: "x", at: [0, 240, 0], look: [300, 0], button: [0, 240, 50] }, { id: "y", at: [900, 240, 0], button: [900, 240, 0] }] },
}
const button = (sight, at = [0, 240, 50]) => ({ id: "c", level: "ground", at, entity: "camera.x", sight })

test("ściana zasłania widok, a bez niej widać do końca zasięgu", () => {
  const { eye, ends } = sightRays(house, button({ turn: 0, angle: 20, reach: 1000 }))
  assert.deepEqual(eye, [0, 0])
  assert.ok(ends.every(([, z]) => Math.abs(z - 290) < 0.01))
  assert.ok(sightRays(house, button({ turn: 180, angle: 20, reach: 1000 })).ends.every((at) => Math.abs(Math.hypot(...at) - 1000) < 0.01))
})
test("kamera 360 zamyka koło", () => {
  const { ends, round } = sightRays(house, button({ turn: 0, angle: 360, reach: 200 }))
  assert.ok(round && Math.hypot(ends[0][0] - ends.at(-1)[0], ends[0][1] - ends.at(-1)[1]) < 0.01)
})
test("nowe pole widzenia bierze kierunek i rodzaj z modelu kamery", () => {
  assert.equal(firstSight(house, button()).turn, 90)
  assert.equal(firstSight(house, button(undefined, [900, 240, 0])).angle, 360)
})

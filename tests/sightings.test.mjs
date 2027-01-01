import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { asMotion, createSightings, HOLD_MS, sightingsOf, wantedKind } = await load("card/sightings.ts")
const T = Date.parse("2027-01-01T12:00:00Z")
const row = (ms, kind, lu = T + ms) => ({ s: new Date(T + ms).toISOString(), lu: lu / 1000, a: { event_type: kind } })

test("to samo zdarzenie po restarcie liczy się raz, z godziną ze stanu", () => {
  const found = sightingsOf([row(0, "person", T + 9e6), { s: "unavailable", lu: 1 }, row(0, "person", T + 9.1e6), { s: "unknown", lu: 2 }])
  assert.deepEqual(found, [{ at: T, kind: "person" }])
})
test("wykrycie samo się kończy, a bliskie wykrycia się łączą", () => {
  assert.deepEqual(asMotion([row(0, "person"), row(10_000, "vehicle")]).map(({ s }) => s), ["on", "on", "off"])
  assert.equal(asMotion([row(0, "person"), row(10_000, "vehicle")], ["person"]).at(-1).lu, (T + HOLD_MS) / 1000)
})
test("auto zostaje widoczne, gdy zaraz po nim przychodzi tablica", () => {
  let now = T
  const states = { "event.x": { state: row(0).s, attributes: { event_type: "vehicle" } } }
  const recent = createSightings(() => ({ states }), () => now)
  recent("event.x")
  now += 2000
  states["event.x"] = { state: new Date(now).toISOString(), attributes: { event_type: "license_plate" } }
  assert.deepEqual(recent("event.x").filter((one) => wantedKind(["vehicle"], one)).map(({ kind }) => kind), ["vehicle"])
  now += HOLD_MS
  assert.equal(recent("event.x").length, 0)
})

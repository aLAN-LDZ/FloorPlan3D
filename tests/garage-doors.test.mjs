import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { doorsOf, doorWide, mostDoors } = await load("src/utils/house-scene/house/garages.ts")
const { garageOf } = await load("src/utils/house-scene/house/plot.ts")
const { complete, problemsOf } = await load("creator/complete.ts")
const free = (width, more, door) => ({ id: "g", at: [0, 0], size: [width, 600], ...(door ? { door } : {}), ...(more ? { more: Array.from({ length: more }, () => ({})) } : {}) })
const start = () => JSON.parse(readFileSync("examples/start.json", "utf8"))
function doubled(entry) {
  const house = start()
  const ground = house.levels[0]
  const door = ground.openings.find(({ kind }) => kind === "garage")
  const half = Math.floor((door.width - 40) / 2)
  const second = { ...door, id: "brama_2", at: door.at + half + 40, width: half }
  door.width = half
  ground.openings.push(second)
  if (entry) ground.openings.push({ ...door, id: "miedzy", kind: "entry", at: door.at + half + 5, width: 30 })
  return house
}

test("jedna brama w garażu wolnostojącym jest taka jak dotąd", () => {
  assert.deepEqual(doorsOf(free(400)), [{ key: "g:0", x: 0, wide: 250, button: undefined }])
  assert.equal(doorWide(free(600)), 480)
  assert.equal(doorWide(free(300, 0, 500)), 260)
})
test("kilka bram mieści się w ścianie i nie zachodzi na siebie", () => {
  for (const [width, more] of [[500, 1], [600, 1], [900, 2], [1200, 3]]) {
    const doors = doorsOf(free(width, more, 480))
    assert.equal(doors.length, more + 1)
    assert.ok(doors[0].x - doors[0].wide / 2 >= -width / 2 + 10)
    for (let i = 1; i < doors.length; i++) assert.ok(doors[i].x - doors[i - 1].x >= doors[i].wide + 20)
  }
  assert.equal(mostDoors(free(400)), 1)
  assert.equal(doorsOf(free(400, 2)).length, 1)
})
test("każda brama ma swój napęd", () => {
  assert.deepEqual(doorsOf({ ...free(600), button: "a", more: [{ button: "b" }] }).map(({ button }) => button), ["a", "b"])
})
test("podjazd obejmuje obie bramy w domu, ale nie drzwi między nimi", () => {
  const [one, two] = [garageOf(start()), garageOf(doubled())]
  assert.ok(two[0] <= one[0] + 1 && two[1] >= one[1] - 1)
  assert.ok(garageOf(doubled(true))[1] - garageOf(doubled(true))[0] < (one[1] - one[0]) / 2)
  const source = doubled()
  delete source.outside.driveway
  const [left, right] = complete(source).outside.driveway
  assert.ok(left < two[0] && right > two[1])
  assert.ok(!problemsOf(doubled()).some(({ key }) => key.startsWith("problem.garage")))
})

import assert from "node:assert/strict"
import test from "node:test"
import { load } from "../tools/load.mjs"

const { wrap, partnerOf, settleCorners, moveEnd, moveWall, openingRect } = await load("creator/model.ts")
const lines = [[[0, 0], [1000, 0]], [[1000, 0], [1000, 800]], [[1000, 800], [0, 800]], [[0, 0], [0, 800]]]
const level = (openings, more = []) => ({ id: "ground", rooms: [], openings, walls: [...lines, ...more].map(([from, to], i) => ({ id: `s${i}`, from: [...from], to: [...to], thick: 40 })) })
const win = (id, wall, at, width, more) => ({ id, kind: "window", wall, at, width, ...more })
const id = () => "nowe"

test("każdy z czterech rogów da się objąć oknem, z obu stron", () => {
  for (let wall = 0; wall < 4; wall++) for (const end of ["from", "to"]) {
    const long = wall % 2 ? 800 : 1000
    const one = level([win("a", `s${wall}`, end === "from" ? 60 : long - 260, 200, { low: 40, high: 220 })])
    assert.equal(wrap(one, one.openings[0], end, 150, id), true, `${wall} ${end}`)
    const [a, b] = one.openings
    assert.equal(partnerOf(one, a, end), b)
    assert.deepEqual([b.width, b.low, b.high, a.width], [150, 40, 220, 260])
    const point = one.walls[wall][end]
    for (const x of [a, b]) { const r = openingRect(x, one.walls.find((w) => w.id === x.wall)); assert.ok(r[0] <= point[0] && r[1] >= point[0] && r[2] <= point[1] && r[3] >= point[1]) }
    one.openings = [b]
    settleCorners(one)
    assert.equal(one.openings[0].width, 130)
    assert.ok(one.openings[0].at === 20 || one.openings[0].at === 0 || one.openings[0].at + 130 === (wall % 2 ? 980 : 780))
  }
})
test("bliskie okno za rogiem dołącza się zamiast nowego", () => {
  const one = level([win("a", "s0", 700, 200), win("b", "s1", 60, 140)])
  assert.ok(wrap(one, one.openings[0], "to", 100, id))
  assert.deepEqual([one.openings.length, one.openings[1].at, one.openings[1].width], [2, 0, 200])
})
test("bez miejsca za rogiem nic się nie zmienia", () => {
  const one = level([win("a", "s0", 700, 200), { id: "d", kind: "door", wall: "s1", at: 30, width: 90 }])
  const before = JSON.stringify(one)
  assert.equal(wrap(one, one.openings[0], "to", 100, id), false)
  assert.equal(JSON.stringify(one), before)
  const three = level([win("a", "s0", 700, 200)], [[[1000, 0], [1400, 0]]])
  assert.equal(wrap(three, three.openings[0], "to", 100, id), false)
})
test("przesunięcie ściany nie rozrywa narożnika", () => {
  const one = level([win("a", "s0", 700, 200)])
  wrap(one, one.openings[0], "to", 100, id)
  moveWall(one, "s1", 50)
  assert.equal(one.openings[0].at + one.openings[0].width, 1050)
  moveWall(one, "s0", -30)
  assert.deepEqual([one.openings[1].at, one.openings[1].width], [0, 130])
  assert.ok(partnerOf(one, one.openings[0], "to"))
})

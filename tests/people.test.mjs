import assert from "node:assert/strict"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { bodyAt, DEFAULT_PEOPLE, peopleOf, peopleProblems, rolesOf } = await load("src/utils/house-scene/house/people.ts")
const { createHousehold, householdEntities } = await load("card/household.ts")
const { drawnFace } = await load("src/utils/drawn-face.ts")
const { clearBackground, facePrompt, filmOf, isMoving, svgFrom } = await load("creator/faces.ts")
const person = (id, more = {}) => ({ id, age: 35, figure: "slim", skin: "#d8a582", hair: "#4a2a1a", style: "long", ...more })
const hass = (states) => ({ states: Object.fromEntries(Object.entries(states).map(([id, state]) => [id, { state, attributes: { friendly_name: `N ${id}` } }])) })

test("dom bez listy ma troje domowników, a pusta lista nikogo", () => {
  assert.deepEqual(peopleOf({}).map(({ id }) => id), ["adult_1", "adult_2", "child"])
  assert.deepEqual(peopleOf({ people: [] }), [])
  assert.ok(peopleOf({}).every(({ face }) => !face))
  assert.deepEqual(peopleOf({ entities: { household: { adult_1: "person.a" } } }).map(({ face }) => face), [undefined, undefined, undefined])
  assert.deepEqual(rolesOf(DEFAULT_PEOPLE).kids.map(({ id }) => id), ["child"])
  assert.equal(rolesOf([person("a", { age: 9 })]).adults.length, 1)
})
test("wiek zmienia proporcje płynnie, a sześciolatek i dorosły są jak dawniej", () => {
  assert.deepEqual(bodyAt(6), { scale: 0.62, head: 2, legs: 0.66, trunk: 0.8 })
  assert.deepEqual(bodyAt(70), { scale: 1, head: 1, legs: 1, trunk: 1 })
  const heights = [0, 2, 4, 6, 9, 12, 15, 18].map((age) => bodyAt(age).scale)
  assert.deepEqual(heights, [...heights].sort((a, b) => a - b))
})
test("zły wpis nie przechodzi, a obrazek z sieci nie jest buźką", () => {
  assert.deepEqual(peopleProblems(DEFAULT_PEOPLE), [])
  assert.deepEqual(peopleProblems([person("a", { face: "data:image/webp;base64,AAAA" })]), [])
  for (const bad of [{ face: "https://x.pl/a.gif" }, { skin: "red" }, { age: "x" }, { style: "afro" }, { figure: 1 }]) assert.equal(peopleProblems([person("a", bad)]).length, 1)
  assert.equal(peopleProblems([person("a"), person("a")]).length, 1)
})
test("karta wie, kto jest w domu, i pokazuje tylko podpisanych albo podpiętych", () => {
  const config = { people: [person("adult_1"), person("person_1", { name: "Ola" }), person("person_2", { age: 8 }), person("person_3")], household: { adult_1: "person.a", person_3: "person.c", person_3_battery: "sensor.c" } }
  const { people, family } = createHousehold(() => hass({ "person.a": "home", "person.c": "not_home", "sensor.c": "44" }), config)()
  assert.deepEqual(people, { adult_1: true, person_1: true, person_3: false })
  assert.deepEqual(family.map(({ name, battery }) => [name, battery]), [["N person.a", null], ["Ola", null], ["N person.c", 44]])
  assert.ok(["person.a", "person.c", "sensor.c"].every((id) => householdEntities(hass({}), config).includes(id)))
})
test("imię ze starszego pliku dalej działa", () => {
  const { family } = createHousehold(() => hass({ "person.a": "home" }), { household: { adult_1: "person.a", adult_1_name: "Jan" } })()
  assert.deepEqual(family.map(({ name }) => name), ["Jan"])
})
test("rysowana buźka zależy od wyglądu i nie wpuszcza obcego kodu", () => {
  assert.notEqual(drawnFace(person("a")), drawnFace(person("a", { hair: "#d9b36a" })))
  assert.ok(!drawnFace(person("a", { skin: '"/><script>' })).includes("script"))
  assert.ok(drawnFace(person("a", { style: "bald" })).length < drawnFace(person("a")).length)
})
test("rysunek od AI wyciąga się z odpowiedzi, a ten ze skryptem odpada", () => {
  const face = svgFrom('Oto:\n```svg\n<svg viewBox="0 0 224 224"><circle r="5"/></svg>\n```')
  assert.ok(face.startsWith("data:image/svg+xml") && decodeURIComponent(face).includes('xmlns="http://www.w3.org/2000/svg"'))
  for (const bad of ["brak", '<svg><script>1</script></svg>', '<svg onload="x()"></svg>']) assert.equal(svgFrom(bad), null)
  assert.ok(facePrompt(person("a", { beard: true }), "w okularach").includes("w okularach"))
})
test("cztery miny składają się w jedną animację", () => {
  const film = decodeURIComponent(filmOf(["data:a", "data:b", "data:c", "data:d"]))
  assert.equal(film.match(/<image /g).length, 4)
  const times = film.match(/keyTimes="([^"]+)"/)[1].split(";").map(Number)
  assert.ok(times[0] === 0 && times.at(-1) < 1 && times.every((one, i) => !i || one > times[i - 1]))
  assert.equal(isMoving(new TextEncoder().encode("GIF89a.......")), true)
  assert.equal(isMoving(new TextEncoder().encode("RIFFxxxxWEBPVP8 .......")), false)
})
test("zielone tło znika, a głowa zostaje", () => {
  const side = 20
  const data = new Uint8ClampedArray(side * side * 4)
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) data.set(x > 5 && x < 14 && y > 5 && y < 14 ? [200, 150, 120, 255] : [4, 250, 6, 255], (y * side + x) * 4)
  assert.equal(clearBackground({ data, width: side, height: side }), true)
  assert.deepEqual([data[3], data[(10 * side + 10) * 4 + 3], data[(10 * side + 10) * 4 + 1]], [0, 255, 150])
})

import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"
import { load } from "../tools/load.mjs"
const { edgesOf, footOf, furnish, furnishPrompt, itemPrompt, offerOf, planDrawing, planOf, readAnswer } = await load("creator/claude.ts")
const { itemProblems } = await load("src/utils/house-scene/house/item-check.ts")

const library = Object.fromEntries(readdirSync("library").map((id) => [id, JSON.parse(readFileSync(`library/${id}/item.json`, "utf8"))]))
const walls = [["n", [0, 0], [600, 0]], ["e", [600, 0], [600, 500]], ["s", [0, 500], [600, 500]], ["w", [0, 0], [0, 500]]].map(([id, from, to]) => ({ id, from, to, thick: 24 }))
const room = { id: "pokoj_ani", name: "Pokój Ani", kind: "bedroom", floor: "oak", inside: [[12, 588, 12, 488]] }
const house = (more = {}) => ({ name: "Dom Ani", heights: { terrain: -30, ceiling: 270 }, entities: { pv_power: "sensor.tajny" }, items: [], levels: [{ id: "ground", walls, rooms: [room], openings: [{ id: "d", kind: "door", wall: "s", at: 400, width: 90 }, { id: "o", kind: "window", wall: "n", at: 200, width: 150, low: 90, high: 220 }] }], ...more })
const put = (item, at, turn = 0) => ({ room: "r1", item, at, turn })
const plan = (items, made = {}, home = house(), clear = false) => planOf(home, library, [room], { items, made }, clear)
const nightstand = () => { const { author, license, ...rest } = structuredClone(library.nightstand); return rest }

test("tekst ma cały plan z nazwami pokoi, a nie ma katalogu, nazwy domu ani encji", () => {
  const text = furnishPrompt({ house: house({ name: "Dom tajny", items: [{ id: "x", item: "sofa", room: room.id, at: [300, 12], entities: ["switch.tajny"] }] }), library, rooms: [room], wish: "zdjęcie 1: sypialnia", clear: true, language: "pl" })
  for (const wanted of ["zdjęcie 1: sypialnia", "Pokój Ani", "[12,588,12,488]", '"sill":90', '"to":"outside"', '"height":', '"what":"']) assert.ok(text.includes(wanted), wanted)
  for (const other of ["tajny", "bed-double", "CATALOG"]) assert.ok(!text.includes(other), other)
  assert.ok(itemPrompt({ wish: "auto", group: "car", language: "pl" }).includes('"device": "cars"'))
})
test("rysunek planu ma numery i nazwy, a znaki specjalne są bezpieczne", () => {
  const { svg, width } = planDrawing(house({ levels: [{ ...house().levels[0], rooms: [{ ...room, name: "<b>&" }] }] }), [room])
  assert.ok(svg.includes(">r1<") && svg.includes("&#60;b&#62;&#38;") && !svg.includes("<b>") && width > 600)
})
test("kilka części odpowiedzi składa się w całość, urwana jest pomijana, a poprawka zastępuje", () => {
  const part = (item, x, more = {}) => JSON.stringify({ ...more, new: { [item]: nightstand() }, items: [{ room: "r1", item, at: [x, 12] }] })
  const all = readAnswer(`Salon {ładny}:\n${part("a", 1)}\nDalej\n${part("b", 2).slice(0, 80)}\n\n\`\`\`json\n${part("c", 3)}\n\`\`\`\n${part("a", 9, { fix: true })}`)
  assert.deepEqual([Object.keys(all.made), all.items.map(({ at }) => at[0]), all.broken], [["a", "c"], [3, 9], 1])
})
test("lampa wisi nad stołem, a zasłona przed oknem", () => {
  const looks = { a: { color: "#ffffff" } }
  const hung = { name: { pl: "Lampa", en: "Lamp" }, category: "living", mount: "floor", size: [40, 40, 250], looks, parts: [{ shape: "sphere", look: "a", at: [0, 180, 0], radius: 20 }, { shape: "cylinder", look: "a", at: [0, 225, 0], radius: 1, height: 50 }] }
  const curtain = { name: { pl: "Zasłona", en: "Curtain" }, category: "decor", mount: "wall", size: [170, 12, 240], looks, parts: [{ shape: "drape", look: "a", at: [0, 2, 6], size: [160, 235], seed: 1 }] }
  const home = house({ heights: { terrain: -30, ceiling: 260 } })
  assert.deepEqual(plan([put("coffee-table", [300, 250]), put("hung", [300, 250]), put("curtain", [275, 12])], { hung, curtain }, home).left, [])
  assert.match(plan([put("hung", [300, 250])], { hung: { ...hung, size: [40, 40, 300] } }, home).left[0].why.pl, /wyższe niż pokój/)
})
test("ściany do ustawiania mebli omijają drzwi", () => {
  assert.deepEqual(edgesOf(house().levels[0], room).filter(({ turn }) => turn === 180), [{ turn: 180, line: 488, from: 12, to: 400 }, { turn: 180, line: 488, from: 490, to: 588 }])
})
test("odpowiedź czyta się z bloku, z samego tekstu i z samego przedmiotu", () => {
  const json = '{"items":[{"item":"bed-double","at":[1,2]}]}'
  assert.equal(readAnswer(`Pomysł {ładny}.\n\`\`\`json\n${json}\n\`\`\``).items.length, 1)
  assert.equal(readAnswer(`Oto: ${json}`).items.length, 1)
  assert.deepEqual(Object.keys(readAnswer(JSON.stringify(nightstand())).made), ["nightstand"])
  assert.equal(readAnswer("nie umiem"), null)
})
test("mebel przy ścianie dosuwa się do niej, a obrót zamienia wymiary", () => {
  const { placed, left } = plan([put("bed-double", [20, 250], 90), put("plant-tall", [540, 60])])
  assert.deepEqual(left, [])
  assert.deepEqual(placed[0], { item: "bed-double", room: "pokoj_ani", at: [12, 250], turn: 90 })
  assert.deepEqual(footOf(library["bed-double"], [12, 250], 90), [12, 217, 166, 334])
})
test("co się nie mieści, trafia na listę z powodem", () => {
  const reason = (...items) => plan(items).left.map(({ why }) => why.pl).join()
  assert.match(reason(put("washstand", [300, 200])), /ściany/)
  assert.equal(reason(put("sofa", [300, 200])), "")
  assert.match(reason(put("plant-tall", [20, 250])), /poza pokój/)
  assert.match(reason(put("plant-tall", [440, 430])), /drzwi/)
  assert.match(reason(put("wardrobe", [270, 12])), /okno/)
  assert.match(reason(put("duch", [270, 12])), /katalogu/)
  assert.match(reason(put("coffee-table", [300, 250]), put("plant-tall", [310, 260])), /wchodzi na: Stolik/)
})
test("nowy przedmiot dostaje własną nazwę, a zepsuty nie wchodzi", () => {
  const good = plan([put("szafka", [100, 12])], { szafka: nightstand() })
  assert.deepEqual([Object.keys(good.made), good.placed[0].item, good.left], [["my-szafka"], "my-szafka", []])
  const evil = nightstand()
  evil.looks.black.color = '"/><script>'
  evil.parts[3].sides = 1e9
  const bad = plan([put("szafka", [100, 12])], { szafka: evil })
  assert.deepEqual([bad.placed, Object.keys(bad.made), bad.left.length], [[], [], 2])
  const small = { ...nightstand(), size: [10, 10, 10] }
  assert.match(plan([], { szafka: small }).left[0].why.pl, /poza podany rozmiar/)
  for (const odd of [null, 5, "x", [], { parts: [null] }]) assert.equal(plan([], { odd }).left.length > 0, true)
})
test("wymiana zabiera zwykłe meble, a zostawia te z encją i urządzenia", () => {
  const home = house({ items: [{ id: "a", item: "sofa", room: room.id, at: [300, 12] }, { id: "b", item: "chair", room: room.id, at: [100, 400], entities: ["light.x"] }, { id: "c", item: "tv", room: room.id, at: [12, 100], turn: 90 }, { id: "d", item: "sofa", room: "inny", at: [0, 0] }] })
  furnish(home, library, [room], plan([put("nightstand", [100, 12])], {}, home, true), true)
  assert.deepEqual(home.items.map(({ id }) => id), ["b", "c", "d", "nightstand"])
})
test("do katalogu idzie poprawny plik", () => {
  const own = { ...library, "my-sofa": { ...nightstand(), author: "x", license: "CC0-1.0" } }
  const { file, url, paste } = offerOf(own, "my-sofa", "Ola 3D")
  assert.equal(JSON.parse(file).author, "Ola 3D")
  assert.deepEqual(itemProblems("sofa-2", JSON.parse(file)), [])
  assert.ok(decodeURIComponent(url).includes("filename=library/sofa-2/item.json") && !paste)
  assert.equal(offerOf({ ...library, "my-desk": library.desk }, "my-desk", "x").paste, true)
})

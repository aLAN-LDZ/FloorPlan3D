import { readFileSync, writeFileSync } from "node:fs"

const numbers = (text) => text.replace(/^v/, "").split(".").map(Number)
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
const last = readFileSync(0, "utf8").split("\n").filter((one) => /^v?\d+\.\d+\.\d+$/.test(one)).map(numbers).sort(compare).at(-1)
const file = new URL("../custom_components/floorplan3d/manifest.json", import.meta.url)
const manifest = readFileSync(file, "utf8")
const wanted = numbers(JSON.parse(manifest).version)
const next = last && compare(wanted, last) <= 0 ? [last[0], last[1], last[2] + 1] : wanted
const version = next.join(".")
writeFileSync(file, manifest.replace(/"version": "[^"]+"/, `"version": "${version}"`))
console.log(version)

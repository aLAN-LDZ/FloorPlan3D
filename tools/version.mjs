import { readFileSync, writeFileSync } from "node:fs"

const numbers = (text) => text.replace(/^v/, "").split(".").map(Number)
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
const tags = readFileSync(0, "utf8").split("\n")
const last = tags.filter((one) => /^v?\d+\.\d+\.\d+$/.test(one)).map(numbers).sort(compare).at(-1)
const file = new URL("../custom_components/floorplan3d/manifest.json", import.meta.url)
const manifest = readFileSync(file, "utf8")
const wanted = numbers(JSON.parse(manifest).version)
const next = last && compare(wanted, last) <= 0 ? [last[0], last[1], last[2] + 1] : wanted
const base = next.join(".")
const betas = tags.filter((one) => one.startsWith(`${base}-beta.`)).map((one) => Number(one.split("-beta.")[1]) || 0)
const version = process.argv[2] === "beta" ? `${base}-beta.${Math.max(0, ...betas) + 1}` : base
writeFileSync(file, manifest.replace(/"version": "[^"]+"/, `"version": "${version}"`))
console.log(version)

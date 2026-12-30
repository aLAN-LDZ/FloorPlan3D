import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { isAhead } from "../src/utils/house-scene/house/upgrade"

const KEPT = 20
const EVERY_MS = 86_400_000
const NAME = /^(\d{4}-\d\d-\d\d)[T_](\d\d-\d\d-\d\d)(?:_(.+))?$/
const FILES = ["house.json", "creator.json"]
const nameAt = (time: number) => new Date(time - new Date(time).getTimezoneOffset() * 60_000).toISOString().slice(0, 19).replace("T", "_").replaceAll(":", "-")
const timeOf = (name: string) => { const [, day, hour] = name.match(NAME)!; return new Date(`${day}T${hour!.replaceAll("-", ":")}`).getTime() }

export function keepCopy(folder: string, version: string, { force = false, format = 0, now = Date.now() } = {}) {
  const path = join(folder, "house.json")
  if (!existsSync(path)) return
  const data = readFileSync(path)
  const house = JSON.parse(data.toString())
  const shelf = join(folder, "backup")
  const made = () => (existsSync(shelf) ? readdirSync(shelf).filter((one) => NAME.test(one)).sort((a, b) => timeOf(a) - timeOf(b)) : [])
  const all = made()
  const outdated = !house.app || isAhead({ app: version }, house.app) || house.version < format
  if (!force && !outdated && all.length && now - timeOf(all.at(-1)!) < EVERY_MS) return
  if (all.some((one) => existsSync(join(shelf, one, "house.json")) && readFileSync(join(shelf, one, "house.json")).equals(data))) return
  const from = String(house.app ?? "").replace(/[^\w.-]/g, "") || `format-${house.version}`
  let time = now
  while (existsSync(join(shelf, `${nameAt(time)}_${from}`))) time += 1000
  const target = join(shelf, `${nameAt(time)}_${from}`)
  mkdirSync(target, { recursive: true })
  for (const name of FILES) if (existsSync(join(folder, name))) copyFileSync(join(folder, name), join(target, name))
  const list = made()
  const last = new Set(new Map(list.map((one) => [one.match(NAME)![3], one])).values())
  for (const one of list.slice(0, -KEPT)) if (!last.has(one)) rmSync(join(shelf, one), { recursive: true })
}

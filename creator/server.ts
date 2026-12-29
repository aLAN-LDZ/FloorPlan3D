import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs"
import type { IncomingMessage, ServerResponse } from "node:http"
import { basename, extname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import type { Plugin } from "vite"
import { FRONTEND } from "../tools/house-plugin"
import { isAhead } from "../src/utils/house-scene/house/upgrade"

const APP_FILES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".wav": "audio/wav" }

const root = fileURLToPath(new URL("..", import.meta.url))
const mine = resolve(root, process.env.MY_HOUSE ?? "my-house")
const at = (...parts: string[]) => join(mine, ...parts)
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"))
const IMAGES: Record<string, string> = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp" }

function pretty(value: unknown, depth = 0): string {
  const flat = JSON.stringify(value)
  if (flat === undefined) return "null"
  if (flat.length < 170 || typeof value !== "object" || value === null) return flat
  const pad = "  ".repeat(depth + 1)
  const inside = Array.isArray(value)
    ? value.map((one) => pad + pretty(one, depth + 1))
    : Object.entries(value).filter(([, one]) => one !== undefined).map(([key, one]) => `${pad}${JSON.stringify(key)}: ${pretty(one, depth + 1)}`)
  const [open, close] = Array.isArray(value) ? "[]" : "{}"
  return `${open}\n${inside.join(",\n")}\n${"  ".repeat(depth)}${close}`
}
function write(path: string, value: unknown) {
  writeFileSync(`${path}.tmp`, `${pretty(value)}\n`)
  renameSync(`${path}.tmp`, path)
}
function tags() {
  try {
    return execFileSync("git", ["tag"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter((one) => /^\d+\.\d+\.\d+$/.test(one))
  } catch { return [] }
}
const version: string = tags().reduce((last, one) => (isAhead({ app: one }, last) ? one : last), json(resolve(root, "custom_components/floorplan3d/manifest.json")).version)
const stamp = () => (existsSync(at("house.json")) ? createHash("sha1").update(readFileSync(at("house.json"))).digest("hex") : "")
const numbers = (version = "") => (version.match(/\d+/g) ?? []).slice(0, 3).map(Number)
const older = (a: number[], b: number[]) => { const i = b.findIndex((one, k) => one !== a[k]); return i >= 0 && (a[i] ?? -1) < b[i]! }
function keepOld(format = 0) {
  if (!existsSync(at("house.json"))) return
  const old = json(at("house.json"))
  if (!older(numbers(old.app), numbers(version)) && old.version >= format) return
  const from = `${numbers(old.app).join(".") || `format-${old.version}`}_`
  const data = readFileSync(at("house.json"))
  if (readdirSync(mine).some((one) => one.startsWith(`house-${from}`) && readFileSync(at(one)).equals(data))) return
  const now = new Date()
  const first = from + new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19).replace("T", "_").replaceAll(":", "-")
  let name = first
  for (let again = 2; existsSync(at(`house-${name}.json`)); again++) name = `${first}-${again}`
  for (const file of ["creator", "house"]) if (existsSync(at(`${file}.json`))) copyFileSync(at(`${file}.json`), at(`${file}-${name}.json`))
}
function backup() {
  if (!existsSync(at("house.json"))) return
  const folder = at("backup", new Date().toISOString().slice(0, 19).replaceAll(":", "-"))
  mkdirSync(folder, { recursive: true })
  for (const name of ["house.json", "creator.json"]) if (existsSync(at(name))) copyFileSync(at(name), join(folder, name))
}
function items() {
  const all: Record<string, unknown> = existsSync(at("house.json")) ? { ...json(at("house.json")).library } : {}
  for (const shelf of [join(root, "library"), at("library")]) {
    if (!existsSync(shelf)) continue
    for (const { name } of readdirSync(shelf, { withFileTypes: true }).filter((one) => one.isDirectory())) {
      const path = join(shelf, name, "item.json")
      if (existsSync(path)) all[name] = json(path)
    }
  }
  return all
}
const read = (request: IncomingMessage, limit: number) => new Promise<Buffer>((resolve, reject) => {
  const parts: Buffer[] = []
  let size = 0
  request.on("data", (part: Buffer) => {
    size += part.length
    if (size > limit) { reject(new Error("Plik jest za duży / File is too large")); request.destroy() } else parts.push(part)
  }).on("end", () => resolve(Buffer.concat(parts))).on("error", reject)
})

export function creatorServer(): Plugin {
  let saved = false
  async function answer(request: IncomingMessage, response: ServerResponse) {
    const send = (value: unknown) => { response.setHeader("content-type", "application/json"); response.end(JSON.stringify(value)) }
    const [path, method] = [request.url!.split("?")[0]!, request.method]
    if (method === "GET" && path === "/api/house") {
      const examples = Object.fromEntries(readdirSync(join(root, "examples")).filter((one) => one.endsWith(".json")).map((one) => [basename(one, ".json"), json(join(root, "examples", one))]))
      return send({ app: version, stamp: stamp(), house: existsSync(at("house.json")) ? json(at("house.json")) : null, extra: existsSync(at("creator.json")) ? json(at("creator.json")) : null, library: items(), examples })
    }
    if (method === "GET" && path === "/api/stamp") return send({ stamp: stamp() })
    if (method === "GET" && path.startsWith("/api/plan/")) {
      const name = basename(decodeURIComponent(path))
      const type = Object.entries(IMAGES).find(([, end]) => end === extname(name))?.[0]
      if (!type || !existsSync(at("plans", name))) { response.statusCode = 404; return response.end() }
      response.setHeader("content-type", type)
      return response.end(readFileSync(at("plans", name)))
    }
    if (method === "GET" || request.headers["x-floorplan3d"] !== "1") { response.statusCode = method === "GET" ? 404 : 403; return response.end() }
    mkdirSync(at("plans"), { recursive: true })
    if (path === "/api/house" && method === "PUT") {
      const { house, extra, stamp: known } = JSON.parse((await read(request, 20e6)).toString())
      if (!Number.isInteger(house?.version) || !Array.isArray(house.levels)) throw new Error("To nie jest dom / Not a house")
      const old = existsSync(at("house.json")) ? json(at("house.json")) : null
      if (old?.version > house.version) throw new Error("Dom zapisała nowsza wersja, odśwież stronę / The house was saved by a newer version, reload the page")
      for (const one of [old, house]) if (isAhead(one, version)) throw new Error(`Dom zapisała wersja ${one.app}, a uruchomiona jest starsza: ${version}. Zaktualizuj FloorPlan3D / The house was saved by version ${one.app}, but an older one is running: ${version}. Update FloorPlan3D`)
      if (stamp() !== (known ?? "")) { response.statusCode = 409; return response.end("Plik domu zmienił się poza tym oknem, odśwież stronę / The house file changed outside this window, reload the page") }
      keepOld(house.version)
      if (!saved) backup()
      saved = true
      write(at("house.json"), { ...house, app: version })
      write(at("creator.json"), extra)
      return send({ stamp: stamp() })
    }
    if (path === "/api/backup" && method === "POST") { backup(); saved = true; return send({ stamp: stamp() }) }
    if (path === "/api/plan" && method === "POST") {
      const end = IMAGES[request.headers["content-type"] ?? ""]
      if (!end) throw new Error("JPG, PNG, WebP")
      const file = `plan-${Date.now()}${end}`
      writeFileSync(at("plans", file), await read(request, 40e6))
      return send({ file })
    }
    response.statusCode = 404
    response.end()
  }
  const CARD_HOUSE = "\0creator-card-house"
  return {
    name: "creator-server",
    enforce: "pre",
    resolveId: (source, importer) => (source === "#house" || (source === "./house" && importer?.split("?")[0]!.endsWith("/card/card.ts")) ? CARD_HOUSE : undefined),
    load: (id) => (id === CARD_HOUSE ? `const { house, draftOf } = window.parent.floorplan3d
export const APP = new URL("../app/", location.href).href
export const draft = draftOf(location.search.slice(1), window)
export const problem = ""
export const watchHouse = () => {}
export default house` : undefined),
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.startsWith("/app/")) {
          const path = join(process.env.APP_FOLDER ?? join(FRONTEND, "app"), basename(request.url.split("?")[0]!))
          if (!existsSync(path)) { response.statusCode = 404; return response.end() }
          response.setHeader("content-type", APP_FILES[extname(path)] ?? "application/octet-stream")
          return response.end(readFileSync(path))
        }
        if (!request.url?.startsWith("/api/")) return next()
        answer(request, response).catch((error: Error) => { response.statusCode = 400; response.end(error.message) })
      })
    },
  }
}

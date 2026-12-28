import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { build, createServer } from "vite"

const root = fileURLToPath(new URL("..", import.meta.url))
const port = Number(process.env.PORT ?? 5191)
const work = join(root, ".cache", port === 5191 ? "dev" : `dev-${port}`)
const house = join(work, "house")
const mine = join(root, "my-house")
if (process.argv.includes("--fresh")) rmSync(house, { recursive: true, force: true })
if (!existsSync(house)) {
  mkdirSync(house, { recursive: true })
  for (const name of ["house.json", "creator.json", "plans", "library"]) if (existsSync(join(mine, name))) cpSync(join(mine, name), join(house, name), { recursive: true })
}
process.env.MY_HOUSE = house
process.env.APP_FOLDER = join(work, "app")

let server
const watcher = await build({ configFile: join(root, "app/vite.config.ts"), logLevel: "warn", cacheDir: join(work, "app-cache"), build: { outDir: process.env.APP_FOLDER, minify: false, watch: {} } })
await new Promise((ready, fail) => watcher.on("event", (event) => {
  if (event.code === "ERROR") {
    console.error(event.error.message)
    if (!server) fail(event.error)
  }
  if (event.code !== "END") return
  ready()
  server?.ws.send({ type: "full-reload" })
}))
server = await createServer({ configFile: join(root, "creator/vite.config.ts"), cacheDir: join(work, "creator-cache"), server: { port, strictPort: true, hmr: true, open: !process.env.NO_OPEN && "/dev.html" } })
await server.listen()
console.log(`FloorPlan3D dev: http://localhost:${port}/dev.html`)

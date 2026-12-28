import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"
import { FRONTEND } from "../tools/house-plugin"

const root = fileURLToPath(new URL("..", import.meta.url))
function house() {
  const path = process.env.HOUSE ? resolve(root, process.env.HOUSE) : [resolve(root, "my-house/house.json"), resolve(root, "examples/start.json")].find(existsSync)!
  const one = JSON.parse(readFileSync(path, "utf8"))
  const own = (one.items ?? one.furniture ?? []).map(({ item }: { item: string }) => [item, resolve(root, "my-house/library", item, "item.json")]).filter(([, file]: string[]) => existsSync(file!))
  return { ...one, library: { ...one.library, ...Object.fromEntries(own.map(([item, file]: string[]) => [item, JSON.parse(readFileSync(file!, "utf8"))])) } }
}
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: FRONTEND,
  cacheDir: resolve(root, ".cache/demo"),
  plugins: [{ name: "house", configureServer: (server) => void server.middlewares.use("/house.json", (_, response) => { response.setHeader("content-type", "application/json"); response.end(JSON.stringify(house())) }) }],
  appType: "mpa",
  server: { port: 5180, host: true },
})

import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type { Plugin } from "vite"

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const filesIn = (path: string): string[] => (statSync(path).isDirectory() ? readdirSync(path).filter((one) => one !== "node_modules").flatMap((one) => filesIn(join(path, one))) : /\.(vue|ts)$/.test(path) ? [path] : [])

export function houseIcons(places: string[]): Plugin {
  const id = "\0house-icons"
  return {
    name: "house-icons",
    resolveId: (source) => (source === "virtual:house-icons" ? id : undefined),
    load(source) {
      if (source !== id) return
      const names = new Set(places.flatMap((place) => filesIn(here(`../${place}`))).flatMap((file) => [...readFileSync(file, "utf8").matchAll(/i-lucide-([a-z0-9-]+)/g)].map((found) => found[1]!)))
      const all = JSON.parse(readFileSync(here("../node_modules/@iconify-json/lucide/icons.json"), "utf8"))
      const icons = Object.fromEntries([...names].map((name) => {
        const icon = all.icons[name] ?? all.icons[all.aliases?.[name]?.parent]
        if (!icon) throw new Error(`Nie ma ikony ${name}`)
        return [name, icon]
      }))
      return `export default ${JSON.stringify({ prefix: "lucide", width: all.width, height: all.height, icons })}`
    },
  }
}
export const inlineLogo: Plugin = {
  name: "inline-logo",
  transform(code, id) {
    if (!id.split("?")[0]!.replaceAll("\\", "/").endsWith("house-scene/intro.ts")) return
    if (!code.includes('"/logo.png"')) throw new Error("intro.ts nie wczytuje już /logo.png")
    return code.replace('"/logo.png"', JSON.stringify(`data:image/png;base64,${readFileSync(here("../src/logo.png"), "base64")}`))
  },
}

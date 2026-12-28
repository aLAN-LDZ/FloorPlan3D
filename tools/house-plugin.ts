import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { basename, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import type { Plugin } from "vite"

const root = fileURLToPath(new URL("..", import.meta.url))
export const FRONTEND = resolve(root, "custom_components/floorplan3d/frontend")
const read = (path: string) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"))
  } catch (error) {
    throw new Error(`${path}: ${(error as Error).message}`)
  }
}
const library = () => Object.fromEntries(readdirSync(resolve(root, "library")).map((one) => [one, resolve(root, "library", one, "item.json")] as const).filter(([, path]) => existsSync(path)).map(([one, path]) => [one, read(path)]))

export function cardHouse(): Plugin {
  return {
    name: "card-house",
    enforce: "pre",
    resolveId: (source) => (source === "#house" ? resolve(root, "card/house.ts") : undefined),
    writeBundle() {
      const examples = Object.fromEntries(readdirSync(resolve(root, "examples")).filter((one) => one.endsWith(".json")).map((one) => [basename(one, ".json"), read(resolve(root, "examples", one))]))
      writeFileSync(resolve(FRONTEND, "library.json"), JSON.stringify(library()))
      writeFileSync(resolve(FRONTEND, "examples.json"), JSON.stringify(examples))
    },
  }
}
export function frameHouse(): Plugin {
  const ids = { "#house": "\0house", "#library": "\0library" }
  return {
    name: "frame-house",
    enforce: "pre",
    resolveId: (source) => ids[source as keyof typeof ids],
    load(id) {
      if (id === ids["#house"]) return "export default window.frameElement.houseHost.house"
      if (id === ids["#library"]) return `import house from "#house"\nexport default { ...JSON.parse(${JSON.stringify(JSON.stringify(library()))}), ...house.library }`
    },
  }
}

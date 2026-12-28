import { build } from "esbuild"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("..", import.meta.url))
export async function load(path) {
  const { outputFiles } = await build({ entryPoints: [path], absWorkingDir: root, bundle: true, write: false, format: "esm", platform: "node", logLevel: "error" })
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`)
}

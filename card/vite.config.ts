import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"
import { cardHouse, FRONTEND } from "../tools/house-plugin"

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  root: here("."),
  cacheDir: here("../.cache/card"),
  plugins: [cardHouse()],
  define: { __BUILD__: JSON.stringify(String(Date.now())) },
  build: {
    outDir: FRONTEND, emptyOutDir: false, target: "safari16",
    lib: { entry: { floorplan3d: here("card.ts"), panel: here("panel.ts") }, formats: ["es"], fileName: (_, name) => `${name}.js` },
  },
})

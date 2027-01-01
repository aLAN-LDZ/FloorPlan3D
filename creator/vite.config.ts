import { fileURLToPath } from "node:url"
import ui from "@nuxt/ui/vite"
import vue from "@vitejs/plugin-vue"
import { defineConfig } from "vite"
import { FRONTEND } from "../tools/house-plugin"
import { houseIcons, inlineLogo } from "../tools/plugins"
import { creatorServer } from "./server"

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  root: here("."),
  base: "./",
  publicDir: false,
  cacheDir: here("../.cache/creator"),
  resolve: { alias: { "~": here("../src") } },
  define: { "import.meta.client": "true", "import.meta.server": "false", __BUILD__: JSON.stringify(String(Date.now())) },
  plugins: [
    creatorServer(),
    houseIcons(["creator", "src/components/house", "src/utils/item-icons.ts"]),
    inlineLogo,
    vue(),
    ui({ router: false, colorMode: false, ui: { colors: { primary: "amber", neutral: "zinc" } }, autoImport: { dts: false, imports: ["vue"] }, components: { dts: false } }),
  ],
  build: {
    outDir: `${FRONTEND}/creator`, emptyOutDir: true, target: "safari16", chunkSizeWarningLimit: 3000,
    rollupOptions: { input: [here("index.html"), here("preview.html")] },
  },
  server: { port: 5190, hmr: false, open: !process.env.NO_OPEN && "/dev.html", fs: { allow: [here("..")] } },
})

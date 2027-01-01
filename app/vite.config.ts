import { fileURLToPath } from "node:url"
import ui from "@nuxt/ui/vite"
import vue from "@vitejs/plugin-vue"
import { defineConfig, type Plugin } from "vite"
import { FRONTEND, frameHouse } from "../tools/house-plugin"
import { houseIcons, inlineLogo } from "../tools/plugins"

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const app = here("../src")

const plainScript: Plugin = {
  name: "plain-script", enforce: "post",
  transformIndexHtml: (html) => html.replaceAll(/\.\/app\.(js|css)/g, `./app.$1?v=${Date.now()}`).replace(/<script type="module" crossorigin/, "<script defer").replace(/<link rel="stylesheet" crossorigin/, '<link rel="stylesheet"'),
}

export default defineConfig({
  root: here("."),
  base: "./",
  cacheDir: here("../.cache/app"),
  resolve: { alias: { "~": app } },
  define: { "import.meta.dev": "false", "import.meta.client": "true", "import.meta.server": "false" },
  plugins: [
    frameHouse(),
    houseIcons(["src/components/live", "src/components/house", "src/composables/useDeviceDetails.ts", "src/utils/item-icons.ts", "src/utils/detections.ts", "app/App.vue"]),
    inlineLogo,
    vue(),
    ui({
      router: false, colorMode: false,
      ui: { colors: { primary: "amber", neutral: "zinc" } },
      autoImport: {
        dts: false,
        imports: ["vue", { [here("shims.ts")]: ["ask", "useState"] }],
        dirs: [here("../src/composables/useEnergy.ts")],
      },
      components: { dts: false },
    }),
    plainScript,
  ],
  build: {
    outDir: `${FRONTEND}/app`, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, chunkSizeWarningLimit: 3000, target: "safari16",
    rollupOptions: { output: { format: "iife", inlineDynamicImports: true, entryFileNames: "app.js", assetFileNames: "app[extname]" } },
  },
})

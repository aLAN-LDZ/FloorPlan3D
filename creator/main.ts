import { addCollection } from "@iconify/vue"
import icons from "virtual:house-icons"
import ui from "@nuxt/ui/vue-plugin"
import { createApp } from "vue"
import App from "./App.vue"
import "./style.css"

// Poza Home Assistantem kreator dostaje udawany: lampy, sceny i czujniki dają się klikać. `?solo` zostawia go samego.
if (import.meta.env.DEV && window === window.top && !location.search.includes("solo")) location.replace(`./dev.html${location.hash}`)
else {
  addCollection(icons)
  createApp(App).use(ui).mount("#app")
}

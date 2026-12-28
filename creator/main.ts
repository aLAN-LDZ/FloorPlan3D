import { addCollection } from "@iconify/vue"
import icons from "virtual:house-icons"
import ui from "@nuxt/ui/vue-plugin"
import { createApp } from "vue"
import App from "./App.vue"
import "./style.css"

addCollection(icons)
createApp(App).use(ui).mount("#app")

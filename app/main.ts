import { addCollection } from "@iconify/vue"
import ui from "@nuxt/ui/vue-plugin"
import icons from "virtual:house-icons"
import { createApp } from "vue"
import HouseLogoLoader from "~/components/house/LogoLoader.vue"
import HouseScene from "~/components/house/Scene.vue"
import App from "./App.vue"
import "./main.css"

addCollection(icons)
createApp(App).use(ui).component("HouseScene", HouseScene).component("HouseLogoLoader", HouseLogoLoader).mount("#app")

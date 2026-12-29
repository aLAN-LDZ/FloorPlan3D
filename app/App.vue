<script setup lang="ts">
import Backdrop from "~/components/house/Backdrop.vue"
import LiveHouse from "~/components/live/House.vue"
import TabletBattery from "~/components/live/TabletBattery.vue"
import { config, host } from "./shims"

const energy = useEnergy()
const failed = ref(false)
const past = useState<boolean>("house.past", () => false)
const trouble = computed(() => {
  if (past.value || config.demo) return ""
  if (!energy.hasData.value) return "Czekamy na odczyt"
  return energy.stale.value ? "Brak świeżych danych" : ""
})
if (host) host.changed = () => { if (!document.hidden) energy.refresh() }
const tablet = shallowRef(host?.tablet() ?? null)
if (host) host.tabletChanged = () => { tablet.value = host?.tablet() ?? null }
const onReturn = () => { if (!document.hidden) energy.refresh() }

onMounted(() => document.addEventListener("visibilitychange", onReturn))
onBeforeUnmount(() => document.removeEventListener("visibilitychange", onReturn))
</script>

<template>
  <Backdrop class="house-app">
    <TabletBattery v-if="tablet" :battery="tablet" class="tablet-battery glass pointer-events-none absolute z-10 max-sm:hidden" />
    <p v-if="failed" class="py-16 text-center text-gray-300">To urządzenie nie potrafi pokazać domu w 3D.</p>
    <LiveHouse v-else :trouble="trouble" @failed="failed = true" />
  </Backdrop>
</template>

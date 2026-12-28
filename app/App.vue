<script setup lang="ts">
import Backdrop from "~/components/house/Backdrop.vue"
import LiveHouse from "~/components/live/House.vue"
import StatusBadge from "~/components/live/StatusBadge.vue"
import TabletBattery from "~/components/live/TabletBattery.vue"
import { config, host } from "./shims"

const energy = useEnergy()
const failed = ref(false)
const past = useState<boolean>("house.past", () => false)
const badge = computed(() => {
  if (past.value) return { text: "Wehikuł czasu", color: "bg-violet-400" }
  if (config.demo) return { text: "Dane pokazowe", color: "bg-sky-400" }
  if (!energy.hasData.value) return { text: "Czekamy na odczyt", color: "bg-gray-400" }
  if (energy.stale.value) return { text: "Brak świeżych danych, pokazujemy ostatni odczyt", color: "bg-amber-400" }
  return { text: "Na żywo", color: "bg-emerald-400" }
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
    <div class="relative z-10 flex items-start gap-2 pointer-events-none">
      <StatusBadge :color="badge.color">{{ badge.text }}</StatusBadge>
      <TabletBattery v-if="tablet" :battery="tablet" class="shrink-0 max-sm:hidden" />
    </div>
    <p v-if="failed" class="py-16 text-center text-gray-300">To urządzenie nie potrafi pokazać domu w 3D.</p>
    <LiveHouse v-else @failed="failed = true" />
  </Backdrop>
</template>

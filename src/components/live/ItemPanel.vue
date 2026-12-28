<script setup lang="ts">
import type { RoomCommand } from "../../../card/types"
import type { RoomDevice } from "~/utils/house-scene"
import { ITEM_ICONS } from "~/utils/item-icons"
import DeviceList from "./DeviceList.vue"

const props = defineProps<{ item: RoomDevice; about: string }>()
const emit = defineEmits<{ close: []; toggle: [devices: RoomDevice[]]; act: [command: RoomCommand, guess?: Partial<RoomDevice>]; more: [id: string] }>()
const panel = ref<HTMLElement | null>(null)
defineExpose({ panel })
const members = computed(() => props.item.members ?? [])
const main = computed(() => members.value.find((one) => one.kind !== "sensor" && one.kind !== "run"))
const headline = computed(() => {
  const gauge = members.value.find((one) => one.temperature && one.current !== undefined)
  if (gauge) return gauge.available ? `${gauge.current!.toLocaleString("pl")}°C` : "–"
  if (main.value) return !main.value.available ? "–" : main.value.kind === "cover" ? (main.value.on ? "Otwarte" : "Zamknięte") : main.value.on ? "Działa" : "Wyłączone"
  return members.value.find((one) => one.kind === "sensor")?.value ?? ""
})
const chart = computed(() => (members.value.length === 1 && members.value[0]!.kind === "sensor" ? members.value[0] : undefined))
const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") emit("close") }
onMounted(() => document.addEventListener("keydown", onKey))
onBeforeUnmount(() => document.removeEventListener("keydown", onKey))
</script>

<template>
  <section ref="panel" :aria-label="item.name" data-item-panel class="side-panel glass space-y-6 rounded-3xl p-5 text-gray-300 max-lg:max-h-[38dvh]">
    <div>
      <div class="flex items-start gap-2">
        <h2 class="flex min-w-0 flex-1 items-center gap-2 pt-1 text-sm font-medium"><UIcon :name="ITEM_ICONS[item.icon ?? 'box'] ?? ITEM_ICONS.box" class="size-4 shrink-0 text-amber-400" /><span class="truncate">{{ item.name }}</span></h2>
        <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" aria-label="Zamknij" @click="emit('close')" />
      </div>
      <p v-if="headline" class="mt-1 text-4xl font-semibold text-white">{{ headline }}</p>
      <p class="mt-1 text-sm">{{ about }}</p>
    </div>
    <UButton v-if="chart" block size="lg" color="neutral" variant="soft" icon="i-lucide-chart-line" :disabled="!chart.available" @click="emit('more', chart.id)">Pokaż wykres</UButton>
    <DeviceList v-else :devices="members" @toggle="emit('toggle', $event)" @act="(command, guess) => emit('act', command, guess)" @more="emit('more', $event)" />
  </section>
</template>

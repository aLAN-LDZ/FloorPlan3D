<script setup lang="ts">
import { deviceLook, type DeviceDetails } from "~/composables/useDeviceDetails"
import type { SceneLabel } from "~/utils/house-scene"
import HourBars from "./HourBars.vue"

const props = defineProps<{
  details: DeviceDetails
  device: SceneLabel
  devices: SceneLabel[]
  hour: number | null
  loading: boolean
}>()
const emit = defineEmits<{ close: []; open: [device: SceneLabel]; pick: [hour: number | null] }>()

const panel = ref<HTMLElement | null>(null)
defineExpose({ panel })
watch(() => props.device, () => panel.value?.scrollTo({ top: 0 }))
const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") emit("close") }
const settled = ref(false)
let settle: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  document.addEventListener("keydown", onKey)
  settle = setTimeout(() => { settled.value = true }, 520)
})
onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKey)
  clearTimeout(settle)
})
</script>

<template>
  <section
    ref="panel" :aria-label="details.title"
    class="side-panel glass rounded-3xl p-5 text-gray-300 max-lg:h-[55dvh]"
  >
    <nav aria-label="Urządzenia" class="mb-4 flex items-center gap-1">
      <UButton
        v-for="one in devices" :key="one" :icon="deviceLook(one).icon" color="neutral" size="sm"
        :variant="one === device ? 'soft' : 'ghost'" :class="one === device && details.tint"
        :aria-label="deviceLook(one).title" :title="deviceLook(one).title" :aria-pressed="one === device" @click="emit('open', one)"
      />
      <UButton class="ml-auto" icon="i-lucide-x" color="neutral" variant="ghost" size="sm" aria-label="Zamknij" @click="emit('close')" />
    </nav>
    <div class="space-y-6">
      <div>
        <h2 class="flex items-center gap-2 text-sm font-medium text-gray-300">
          <UIcon :name="details.icon" class="size-4" :class="details.tint" />{{ details.title }}
        </h2>
        <p class="mt-1 text-5xl font-semibold text-white tabular-nums">{{ details.headline }}</p>
        <p class="mt-1 text-sm">{{ details.now }}</p>
        <div v-if="details.level !== undefined" class="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
          <div class="h-full rounded-full transition-[width] duration-700" :class="details.levelTone ?? 'bg-emerald-500'" :style="{ width: `${details.level}%` }" />
        </div>
      </div>
      <template v-if="settled">
      <HourBars v-for="chart in details.charts" :key="`${device}-${chart.title}`" :chart="chart" :current="hour" @pick="emit('pick', $event)" />
      <template v-if="details.forecast">
        <ul aria-label="Najbliższe godziny" class="-mx-5 flex gap-1 overflow-x-auto px-5 pb-1">
          <li v-for="one in details.forecast.hours" :key="one.name" class="flex w-14 shrink-0 flex-col items-center gap-1.5 rounded-2xl bg-white/5 py-2.5 text-xs tabular-nums">
            {{ one.name }}
            <UIcon :name="one.icon" class="size-5 text-white" />
            <span class="text-base font-semibold text-white">{{ one.temperature }}</span>
            <span class="h-4 text-sky-400">{{ one.rain }}</span>
          </li>
        </ul>
        <ul v-if="details.forecast.days.length" aria-label="Najbliższe dni" class="divide-y divide-white/10 text-sm tabular-nums">
          <li v-for="one in details.forecast.days" :key="one.name" class="flex items-center gap-3 py-2">
            <span class="w-12 font-medium text-white capitalize">{{ one.name }}</span>
            <UIcon :name="one.icon" class="size-5 shrink-0 text-white" />
            <span class="w-9 text-xs text-sky-400">{{ one.rain }}</span>
            <span class="w-8 text-right text-gray-400">{{ one.min }}</span>
            <span aria-hidden="true" class="relative h-1.5 flex-1 rounded-full bg-white/10">
              <span class="absolute inset-y-0 min-w-1.5 rounded-full bg-sky-400" :style="{ left: `${Math.min(one.from, 97)}%`, right: `${100 - one.to}%` }" />
            </span>
            <span class="w-8 text-white">{{ one.max }}</span>
          </li>
        </ul>
      </template>
      <p v-if="loading" class="flex items-center gap-2 text-sm text-gray-400">
        <UIcon name="i-lucide-loader-circle" class="size-4 animate-spin" />Wczytujemy szczegóły…
      </p>
      <p v-else-if="!details.charts.length && details.empty" class="text-sm">{{ details.empty }}</p>
      <dl v-if="details.facts.length" class="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-4">
        <div v-for="[name, value] in details.facts" :key="name">
          <dt class="text-xs text-gray-400">{{ name }}</dt>
          <dd class="font-semibold text-white tabular-nums">{{ value }}</dd>
        </div>
      </dl>
      </template>
    </div>
  </section>
</template>

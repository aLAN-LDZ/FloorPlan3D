<script setup lang="ts">
import type { DayChart } from "~/composables/useDeviceDetails"

const props = defineProps<{
  chart: DayChart
  current: number | null
}>()
const emit = defineEmits<{ pick: [hour: number | null] }>()

const picked = ref<number | null>(null)
const tabled = ref(false)
let table: ReturnType<typeof setTimeout> | undefined
onMounted(() => { table = setTimeout(() => { tabled.value = true }, 800) })
onBeforeUnmount(() => clearTimeout(table))
watch(picked, (hour) => emit("pick", hour))
const resting = computed(() => props.chart.settled ? props.chart.up.values.findLastIndex((one) => one !== null) : props.current)
const shown = computed(() => picked.value ?? resting.value)
const series = computed(() => [props.chart.up, props.chart.down, props.chart.ghost].filter((one) => !!one))
const top = computed(() => props.chart.max ?? Math.max(...series.value.flatMap((one) => one.values.map(Number)), 0.1))
const share = (value: number | null | undefined) => `${Math.min(Math.max((value ?? 0) / top.value, 0), 1) * 100}%`
const say = (value: number | null | undefined) => (value == null ? "brak danych" : props.chart.format(value))
const hours = (h: number) => `${h}:00–${h + 1}:00`
</script>

<template>
  <figure class="relative hour-bars">
    <figcaption class="mb-2 text-sm">
      <span class="flex justify-between gap-3">
        <span class="font-medium text-white">{{ chart.title }}</span>
        <span v-if="shown !== null" class="whitespace-nowrap text-gray-400 tabular-nums">{{ picked === null && !chart.settled ? "teraz" : hours(shown) }}</span>
      </span>
      <span class="mt-0.5 flex flex-wrap gap-x-4 text-gray-300 tabular-nums">
        <span v-for="one in series" :key="one.name" class="flex items-center gap-1.5">
          <span class="size-2 rounded-full" :class="one === chart.ghost ? ['border border-dashed', one.bar] : one.bar" />
          {{ one.name }} <span class="text-white">{{ shown === null ? "–" : say(one.values[shown]) }}</span>
        </span>
      </span>
    </figcaption>
    <div aria-hidden="true" class="flex touch-pan-y" @pointerleave="picked = null">
      <div
        v-for="(value, h) in chart.up.values" :key="h" class="flex-1 px-px"
        @pointerenter="picked = h" @pointerdown="picked = h"
      >
        <div class="relative flex items-end" :class="chart.down ? 'h-14' : 'h-24'">
          <div v-if="chart.ghost?.values[h]" class="absolute inset-x-0 bottom-0 rounded-t border border-b-0 border-dashed opacity-60" :class="chart.ghost.bar" :style="{ height: share(chart.ghost.values[h]) }" />
          <div class="relative w-full rounded-t transition-[height,opacity] duration-300" :class="[chart.up.bar, h === shown ? 'opacity-100' : 'opacity-55']" :style="{ height: share(value) }" />
        </div>
        <div class="h-px" :class="value === null ? 'bg-white/10' : 'bg-white/30'" />
        <div v-if="chart.down" class="h-14">
          <div class="w-full rounded-b transition-[height,opacity] duration-300" :class="[chart.down.bar, h === shown ? 'opacity-100' : 'opacity-55']" :style="{ height: share(chart.down.values[h]) }" />
        </div>
      </div>
    </div>
    <div aria-hidden="true" class="mt-1 flex justify-between text-xs text-gray-500 tabular-nums">
      <span v-for="h in [0, 6, 12, 18, 24]" :key="h">{{ h }}:00</span>
    </div>
    <div v-if="tabled" class="sr-only">
      <table>
        <caption>{{ chart.title }}</caption>
        <thead><tr><th>Godzina</th><th v-for="one in series" :key="one.name">{{ one.name }}</th></tr></thead>
        <tbody>
          <tr v-for="(_, h) in chart.up.values" :key="h"><td>{{ hours(h) }}</td><td v-for="one in series" :key="one.name">{{ say(one.values[h]) }}</td></tr>
        </tbody>
      </table>
    </div>
  </figure>
</template>

<style>
.hour-bars { animation: hour-bars-in .3s ease-out }
@keyframes hour-bars-in { from { opacity: 0 } }
</style>

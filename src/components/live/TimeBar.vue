<script setup lang="ts">
import type { Past } from "../../../card/past"
import { sunAt, type Place } from "~/utils/daytime"

const props = defineProps<{ past: Past; at: number; playing: boolean; place?: Place }>()
const emit = defineEmits<{ seek: [ms: number]; play: []; pause: []; leave: [] }>()

const share = (ms: number) => (ms - props.past.from) / (props.past.to - props.past.from)
const left = (ms: number) => `calc(0.75rem + (100% - 1.5rem) * ${share(ms).toFixed(4)})`
const clock = (ms: number) => new Date(ms).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })
const label = computed(() => `${new Date(props.at).toDateString() === new Date(props.past.to).toDateString() ? "Dziś" : "Wczoraj"}, ${clock(props.at)}`)
const STEPS = 48
const sky = computed(() => {
  const { from, to } = props.past
  const stops = Array.from({ length: STEPS + 1 }, (_, i) => {
    const { altitude } = sunAt(new Date(from + (to - from) * i / STEPS), props.place)
    const light = Math.min(Math.max((altitude + 6) / 14, 0), 1)
    return `color-mix(in oklab, #7dd3fc ${Math.round(light * 100)}%, #1e293b)`
  })
  return `linear-gradient(to right, ${stops.join(", ")})`
})
</script>

<template>
  <div role="group" aria-label="Wehikuł czasu" class="pointer-events-auto glass w-[min(40rem,calc(100vw-2rem))] lg:w-[min(40rem,calc(100vw-27rem))] rounded-3xl p-2 text-white">
    <div class="flex items-center gap-2">
      <UButton
        :icon="playing ? 'i-lucide-pause' : 'i-lucide-play'" color="primary" class="size-10 shrink-0 justify-center rounded-2xl"
        :aria-label="playing ? 'Zatrzymaj' : 'Odtwórz dobę'" @click="playing ? emit('pause') : emit('play')"
      />
      <div class="relative h-10 min-w-0 flex-1">
        <div class="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full" :style="{ background: sky }" />
        <span v-for="(one, i) in past.events" :key="i" class="absolute top-1.5 h-1.5 w-0.5 -translate-x-1/2 rounded-full bg-amber-300" :style="{ left: left(one.at) }" />
        <input
          type="range" :min="past.from" :max="past.to" step="60000" :value="at" aria-label="Chwila z ostatniej doby" :aria-valuetext="label"
          class="absolute inset-0 h-full w-full cursor-pointer touch-none appearance-none bg-transparent [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:bg-amber-400 [&::-webkit-slider-thumb]:shadow-lg [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-amber-400"
          @input="emit('seek', Number(($event.target as HTMLInputElement).value))"
        >
      </div>
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" class="size-10 shrink-0 justify-center rounded-2xl" aria-label="Wróć do teraz" title="Wróć do teraz" @click="emit('leave')" />
    </div>
  </div>
</template>

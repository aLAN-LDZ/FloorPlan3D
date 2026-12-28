<script setup lang="ts">
import type { HeatSpan } from "~/composables/useHeat"
import { HEAT_RAMP } from "~/utils/heat-ramp"

defineProps<{ span: HeatSpan; loading: boolean }>()
const emit = defineEmits<{ pick: [span: HeatSpan]; leave: [] }>()
const SPANS = [{ key: "today", label: "Dziś" }, { key: "day", label: "Doba" }, { key: "week", label: "Tydzień" }] as const
const ramp = `linear-gradient(to right, ${HEAT_RAMP.map((one) => `rgb(${one.join(" ")})`).join(", ")})`
</script>

<template>
  <div role="group" aria-label="Mapa ciepła" class="pointer-events-auto glass overflow-hidden rounded-3xl p-2 text-white w-[min(30rem,calc(100vw-2rem))]">
    <div class="flex items-center gap-1">
      <UButton
        v-for="one in SPANS" :key="one.key" class="rounded-2xl px-2.5 sm:px-3 py-2" :color="span === one.key ? 'primary' : 'neutral'" :variant="span === one.key ? 'solid' : 'ghost'"
        :aria-pressed="span === one.key" :loading="loading && span === one.key" @click="emit('pick', one.key)"
      >
        {{ one.label }}
      </UButton>
      <div class="ml-2 flex min-w-0 flex-1 items-center gap-2 text-xs text-gray-300 whitespace-nowrap">
        <span class="max-sm:hidden">rzadko</span><span aria-hidden="true" class="h-2 min-w-4 flex-1 rounded-full" :style="{ background: ramp }" /><span class="max-sm:hidden">często</span>
      </div>
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" class="size-10 shrink-0 justify-center rounded-2xl" aria-label="Ukryj mapę ciepła" @click="emit('leave')" />
    </div>
  </div>
</template>

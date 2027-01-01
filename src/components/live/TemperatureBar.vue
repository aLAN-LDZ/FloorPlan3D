<script setup lang="ts">
import { HEAT_RAMP } from "~/utils/heat-ramp"

defineProps<{ from: number; to: number }>()
const ramp = `linear-gradient(to right, ${HEAT_RAMP.map((one) => `rgb(${one.join(" ")})`).join(", ")})`
</script>

<template>
  <div role="group" aria-label="Skala temperatur" data-temperature-bar class="flex min-h-9 items-center gap-2 px-2 text-sm tabular-nums text-gray-200">
    {{ from }}°<span aria-hidden="true" class="h-2 min-w-4 flex-1 rounded-full" :style="{ background: ramp }" />{{ to }}°
  </div>
</template>

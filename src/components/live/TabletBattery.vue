<script setup lang="ts">
import type { TabletBattery } from "../../../card/types"

const props = defineProps<{ battery: TabletBattery }>()
const LOW = 20
const MIDDLE = 50
const look = computed(() => {
  const { level } = props.battery
  if (level <= LOW) return { text: "text-red-300", fill: "bg-red-400" }
  return level <= MIDDLE ? { text: "text-amber-300", fill: "bg-amber-400" } : { text: "text-emerald-300", fill: "bg-emerald-400" }
})
const label = computed(() => `Bateria tabletu: ${props.battery.level}%${props.battery.charging ? ", ładuje się" : ""}`)
</script>

<template>
  <div role="img" :aria-label="label" :title="label" class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium tabular-nums" :class="look.text">
    <span class="relative h-2.5 w-5 rounded-[3px] border border-current p-px after:absolute after:-right-[3px] after:top-1/2 after:h-1 after:w-0.5 after:-translate-y-1/2 after:rounded-r-sm after:bg-current">
      <span class="block h-full rounded-[1px]" :class="look.fill" :style="{ width: `${Math.max(battery.level, 8)}%` }" />
    </span>
    <span class="flex items-center gap-0.5">{{ battery.level }}%<UIcon v-if="battery.charging" name="i-lucide-zap" class="size-3.5" /></span>
  </div>
</template>

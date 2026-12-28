<script setup lang="ts">
const shown = ref<{ perSecond: number; longest: number } | null>(null)
let request = 0
let since = 0
let last = 0
let frames = 0
let longest = 0
function count(now: number) {
  if (last) {
    frames++
    longest = Math.max(longest, now - last)
  } else since = now
  last = now
  if (now - since >= 1000) {
    shown.value = { perSecond: Math.round(frames * 1000 / (now - since)), longest: Math.round(longest) }
    since = now
    frames = longest = 0
  }
  request = requestAnimationFrame(count)
}
onMounted(() => { request = requestAnimationFrame(count) })
onBeforeUnmount(() => cancelAnimationFrame(request))
</script>

<template>
  <p v-if="shown" class="pointer-events-none rounded-lg bg-gray-950/80 px-2 py-1 text-xs text-gray-300 tabular-nums">
    <span class="font-semibold" :class="shown.perSecond >= 50 ? 'text-emerald-400' : shown.perSecond >= 28 ? 'text-amber-400' : 'text-red-400'">{{ shown.perSecond }} FPS</span>,
    najdłuższa klatka {{ shown.longest }} ms
  </p>
</template>

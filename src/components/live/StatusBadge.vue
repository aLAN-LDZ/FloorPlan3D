<script setup lang="ts">
defineProps<{ color: string }>()
</script>

<template>
  <div class="inline-flex items-center gap-2 px-3 py-1 mb-5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-emerald-300">
    <span class="relative flex h-2 w-2">
      <span class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" :class="color" />
      <span class="relative inline-flex rounded-full h-2 w-2" :class="color" />
    </span>
    <slot />
  </div>
</template>

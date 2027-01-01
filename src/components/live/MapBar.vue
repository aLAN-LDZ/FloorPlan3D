<script setup lang="ts">
defineProps<{ title: string; icon: string; sample?: boolean }>()
const emit = defineEmits<{ leave: [] }>()
</script>

<template>
  <div role="group" :aria-label="`Mapa: ${title}`" data-map-bar class="pointer-events-auto glass w-[min(34rem,calc(100vw-1rem))] rounded-3xl p-2 text-white">
    <div class="flex items-center gap-2 pl-2">
      <UIcon :name="icon" class="size-4 shrink-0 text-amber-400" />
      <p class="min-w-0 flex-1 truncate text-sm font-semibold">{{ title }}<span v-if="sample" data-sample class="ml-2 font-normal text-gray-300">przykładowe dane</span></p>
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" class="size-9 shrink-0 justify-center rounded-2xl" aria-label="Zamknij mapę" @click="emit('leave')" />
    </div>
    <slot />
  </div>
</template>

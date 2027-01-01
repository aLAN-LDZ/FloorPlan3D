<script setup lang="ts">
import type { SceneView } from "../../../card/types"

const props = defineProps<{ scenes: SceneView[] }>()
const emit = defineEmits<{ run: [id: string] }>()
const HELD_MS = 4000
const pressed = ref("")
let timer: ReturnType<typeof setTimeout> | undefined
const latest = computed(() => pressed.value || props.scenes.reduce<SceneView | undefined>((best, one) => (one.at > (best?.at ?? 0) ? one : best), undefined)?.id)
function run(id: string) {
  pressed.value = id
  clearTimeout(timer)
  timer = setTimeout(() => { pressed.value = "" }, HELD_MS)
  emit("run", id)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div role="group" aria-label="Sceny" data-scene-bar class="pointer-events-auto glass flex max-w-[calc(100vw-1rem)] gap-1 overflow-x-auto rounded-3xl p-2">
    <UButton
      v-for="one in scenes" :key="one.id" class="rounded-2xl px-3 py-2 whitespace-nowrap" icon="i-lucide-sparkles" :data-scene="one.id"
      :color="latest === one.id ? 'primary' : 'neutral'" :variant="latest === one.id ? 'soft' : 'ghost'" :aria-pressed="latest === one.id" @click="run(one.id)"
    >
      {{ one.name }}
    </UButton>
  </div>
</template>

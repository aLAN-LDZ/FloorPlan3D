<script setup lang="ts">
import type { CameraView } from "../../../card/types"
import LivePicture from "./LivePicture.vue"

const props = defineProps<{ id: string; cameras: CameraView[] }>()
const wide = defineModel<boolean>("wide", { default: false })
const emit = defineEmits<{ close: []; open: [id: string] }>()

const camera = computed(() => props.cameras.find((one) => one.id === props.id))
const FRESH_MS = 15_000
const turn = ref(Date.now())
const source = (one: CameraView) => (!one.picture || one.picture.startsWith("data:") ? one.picture : `${one.picture}${one.picture.includes("?") ? "&" : "?"}t=${turn.value}`)

let refresh: ReturnType<typeof setInterval> | undefined
const onKey = (e: KeyboardEvent) => {
  if (e.key !== "Escape") return
  if (wide.value) wide.value = false
  else emit("close")
}
onMounted(() => {
  refresh = setInterval(() => { if (!document.hidden) turn.value = Date.now() }, FRESH_MS)
  document.addEventListener("keydown", onKey)
})
onBeforeUnmount(() => {
  clearInterval(refresh)
  document.removeEventListener("keydown", onKey)
})
</script>

<template>
  <section :aria-label="`Kamera: ${camera?.name}`" class="side-panel camera-panel glass flex flex-col gap-4 rounded-3xl p-4 text-gray-300" :class="wide && 'camera-wide'">
    <header class="flex items-center gap-2">
      <UIcon name="i-lucide-cctv" class="size-5 text-amber-400" />
      <h2 class="min-w-0 flex-1 truncate text-base font-medium text-white">{{ camera?.name }}</h2>
      <UButton
        :icon="wide ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'" color="neutral" variant="ghost"
        :aria-label="wide ? 'Zmniejsz obraz' : 'Obraz na cały ekran'" :title="wide ? 'Zmniejsz' : 'Na cały ekran'" @click="wide = !wide"
      />
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" aria-label="Zamknij kamerę" @click="emit('close')" />
    </header>
    <LivePicture :camera="camera" :source="camera && source(camera)" />
    <nav v-if="cameras.length > 1" aria-label="Kamery" class="grid auto-cols-fr grid-flow-col gap-2" :class="wide && 'mx-auto w-full max-w-2xl'">
      <button
        v-for="one in cameras" :key="one.id" type="button" class="min-w-0 cursor-pointer overflow-hidden rounded-xl bg-black/40 text-xs font-medium ring-2 transition-colors"
        :class="one.id === id ? 'text-white ring-amber-400' : 'ring-white/10 hover:ring-white/40'" :aria-pressed="one.id === id" @click="emit('open', one.id)"
      >
        <span class="grid h-12 place-items-center overflow-hidden sm:h-16">
          <img v-if="one.available && one.picture" :src="source(one)" alt="" draggable="false" class="size-full object-cover">
          <UIcon v-else name="i-lucide-video-off" class="size-5 text-gray-500" />
        </span>
        <span class="block truncate px-1.5 py-1.5">{{ one.name }}</span>
      </button>
    </nav>
  </section>
</template>

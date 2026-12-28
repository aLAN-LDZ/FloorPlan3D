<script setup lang="ts">
import type { CameraView } from "../../../card/types"
import LivePicture from "./LivePicture.vue"

const props = defineProps<{
  at: Date
  silent: boolean
  quietTo?: string
  blocked: boolean
  camera?: CameraView
  wicket?: { operable: boolean; open: boolean }
  gate?: { operable: boolean; label: string }
}>()
const emit = defineEmits<{ close: []; mute: []; wicket: []; gate: [] }>()
const time = computed(() => props.at.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }))
const PAUSE_MS = 3000
const asked = ref<"wicket" | "gate" | null>(null)
let pause: ReturnType<typeof setTimeout> | undefined
function ask(what: "wicket" | "gate") {
  if (asked.value) return
  asked.value = what
  pause = setTimeout(() => { asked.value = null }, PAUSE_MS)
  if (what === "wicket") emit("wicket")
  else emit("gate")
}
const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") emit("close") }
onMounted(() => document.addEventListener("keydown", onKey))
onBeforeUnmount(() => {
  clearTimeout(pause)
  document.removeEventListener("keydown", onKey)
})
</script>

<template>
  <section role="alertdialog" aria-label="Ktoś dzwoni domofonem" class="side-panel camera-panel camera-wide glass flex flex-col gap-4 rounded-3xl p-4 text-gray-300">
    <header class="flex items-center gap-3">
      <span class="grid size-11 shrink-0 place-items-center rounded-full bg-amber-400 text-gray-950"><UIcon :name="silent ? 'i-lucide-bell-off' : 'i-lucide-bell-ring'" class="size-6" :class="!silent && 'animate-pulse'" /></span>
      <div class="min-w-0 flex-1">
        <h2 class="text-xl font-semibold text-white">Ktoś dzwoni</h2>
        <p class="text-sm">{{ blocked ? "Dotknij ekranu, żeby włączyć dźwięk" : `Furtka, ${time}${quietTo ? `. Bez dźwięku: godziny ciszy do ${quietTo}` : ""}` }}</p>
      </div>
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="xl" aria-label="Zamknij domofon" @click="emit('close')" />
    </header>
    <LivePicture v-if="camera" :camera="camera" :source="camera.picture" />
    <p v-else class="grid flex-1 place-items-center text-sm">Domofon nie ma jeszcze kamery. Wybierz ją w kreatorze.</p>
    <footer class="flex flex-wrap justify-center gap-2 sm:gap-3">
      <UButton v-if="wicket" size="xl" color="primary" class="min-h-12 rounded-2xl px-5" :icon="asked === 'wicket' ? 'i-lucide-loader-circle' : 'i-lucide-door-open'" :disabled="!wicket.operable || !!asked" @click="ask('wicket')">
        {{ asked === "wicket" ? "Otwieram furtkę" : wicket.open ? "Furtka otwarta" : "Otwórz furtkę" }}
      </UButton>
      <UButton v-if="gate" size="xl" color="neutral" variant="soft" class="min-h-12 rounded-2xl px-5" :icon="asked === 'gate' ? 'i-lucide-loader-circle' : 'i-lucide-fence'" :disabled="!gate.operable || !!asked" @click="ask('gate')">{{ gate.label }}</UButton>
      <UButton v-if="!silent" size="xl" color="neutral" variant="soft" class="min-h-12 rounded-2xl px-5" icon="i-lucide-bell-off" @click="emit('mute')">Wycisz</UButton>
    </footer>
  </section>
</template>

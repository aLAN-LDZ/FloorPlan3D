<script setup lang="ts">
import type { TrailRun, TrailView } from "../../../card/types"
import type { TrailKind } from "~/composables/useTrail"

const props = defineProps<{ run: TrailRun; view: TrailView; kind: TrailKind; loading: boolean; older?: TrailRun; newer?: TrailRun }>()
const emit = defineEmits<{ pick: [run: TrailRun]; kind: [kind: TrailKind] }>()
const KINDS = [{ key: "all", label: "Oba" }, { key: "vacuum", label: "Odkurzanie", dot: "bg-[repeating-linear-gradient(90deg,#fff_0_3px,#7c8798_3px_6px)]" }, { key: "mop", label: "Mopowanie", dot: "bg-[#1d7dff]" }] as const
const DAY_MS = 24 * 3_600_000
const when = computed(() => {
  const { at, busy } = props.run
  if (!at) return busy ? "Teraz" : "Ostatnie"
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / DAY_MS)
  const day = days === 0 ? "dziś" : days === 1 ? "wczoraj" : new Date(at).toLocaleDateString("pl", { day: "numeric", month: "short" })
  return `${day} ${new Date(at).toLocaleTimeString("pl", { hour: "2-digit", minute: "2-digit" })}`
})
</script>

<template>
  <div role="group" aria-label="Mapa sprzątania" data-trail-bar class="flex flex-wrap items-center justify-center gap-1">
    <UButton icon="i-lucide-chevron-left" color="neutral" variant="ghost" class="size-10 justify-center rounded-2xl" aria-label="Wcześniejsze sprzątanie" data-older :disabled="!older || loading" @click="older && emit('pick', older)" />
    <p class="min-w-24 text-center text-sm leading-tight tabular-nums" aria-live="polite" data-when><span class="font-semibold">{{ loading ? "Wczytuję…" : when }}</span><span v-if="view.area && !loading" class="block text-xs text-gray-300">{{ Math.round(view.area) }} m²</span></p>
    <UButton icon="i-lucide-chevron-right" color="neutral" variant="ghost" class="size-10 justify-center rounded-2xl" aria-label="Późniejsze sprzątanie" data-newer :disabled="!newer || loading" @click="newer && emit('pick', newer)" />
    <UButton
      v-for="one in KINDS" :key="one.key" class="rounded-2xl px-2.5 py-2" :color="kind === one.key ? 'primary' : 'neutral'" :variant="kind === one.key ? 'solid' : 'ghost'"
      :aria-pressed="kind === one.key" :data-kind="one.key" @click="emit('kind', one.key)"
    >
      <span v-if="'dot' in one" aria-hidden="true" class="size-3 rounded-full ring-1 ring-black/20" :class="one.dot" />{{ one.label }}
    </UButton>
  </div>
</template>

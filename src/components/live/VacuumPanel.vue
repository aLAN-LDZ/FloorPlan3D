<script setup lang="ts">
import type { RoomCommand, VacuumView } from "../../../card/types"
import { nearestRoom, wx, wz } from "~/utils/house-scene/building/plan"

const WAIT_MS = 3000
const props = defineProps<{ robot: VacuumView }>()
const emit = defineEmits<{ close: []; act: [what: RoomCommand["do"]]; more: [] }>()
const state = computed(() => props.robot.pose.state)
const place = computed(() => {
  const { spot, dock } = props.robot.pose
  const at = state.value === "docked" ? dock : spot
  return at ? nearestRoom(at.level, wx(at.at[0]), wz(at.at[1]))?.name ?? "" : ""
})
const asked = ref<RoomCommand["do"] | null>(null)
let wait: ReturnType<typeof setTimeout> | undefined
function press(what: RoomCommand["do"]) {
  asked.value = what
  clearTimeout(wait)
  wait = setTimeout(() => { asked.value = null }, WAIT_MS)
  emit("act", what)
}
watch(state, () => { asked.value = null })
const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") emit("close") }
onMounted(() => document.addEventListener("keydown", onKey))
onBeforeUnmount(() => {
  clearTimeout(wait)
  document.removeEventListener("keydown", onKey)
})
</script>

<template>
  <section :aria-label="robot.name" data-vacuum-panel class="side-panel glass space-y-6 rounded-3xl p-5 text-gray-300 max-lg:max-h-[38dvh]">
    <div>
      <div class="flex items-start gap-2">
        <h2 class="flex min-w-0 flex-1 items-center gap-2 pt-1 text-sm font-medium"><UIcon name="i-lucide-disc-3" class="size-4 shrink-0 text-amber-400" /><span class="truncate">{{ robot.name }}</span></h2>
        <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" aria-label="Zamknij" @click="emit('close')" />
      </div>
      <p class="mt-1 text-3xl font-semibold text-white">{{ robot.text }}</p>
      <p class="mt-1 text-sm">{{ [place, robot.battery === null ? "" : `bateria ${robot.battery}%`].filter(Boolean).join(" · ") }}</p>
    </div>
    <div class="grid gap-2">
      <UButton v-if="state === 'cleaning' || state === 'returning'" block size="lg" icon="i-lucide-pause" :loading="asked === 'pause'" :disabled="!!asked" @click="press('pause')">Wstrzymaj</UButton>
      <UButton v-else block size="lg" icon="i-lucide-play" :loading="asked === 'clean'" :disabled="!!asked || !robot.available" @click="press('clean')">{{ state === "paused" ? "Sprzątaj dalej" : "Posprzątaj cały dom" }}</UButton>
      <UButton v-if="state !== 'docked' && state !== 'returning'" block size="lg" color="neutral" variant="soft" icon="i-lucide-house" :loading="asked === 'dock'" :disabled="!!asked || !robot.available" @click="press('dock')">Do stacji</UButton>
      <UButton block size="lg" color="neutral" variant="ghost" icon="i-lucide-sliders-horizontal" @click="emit('more')">Więcej w Home Assistancie</UButton>
    </div>
  </section>
</template>

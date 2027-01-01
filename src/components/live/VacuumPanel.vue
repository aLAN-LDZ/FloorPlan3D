<script setup lang="ts">
import type { RoomCommand, VacuumView } from "../../../card/types"
import { nearestRoom, wx, wz } from "~/utils/house-scene/building/plan"
import type { SweepRoom } from "~/utils/house-scene/house/vacuum"

const WAIT_MS = 3000
const MODE_WAIT_MS = 10_000
const MODES: Record<string, { label: string; icon: string }> = {
  sweeping: { label: "Odkurza", icon: "i-lucide-vacuum" },
  mopping: { label: "Mopuje", icon: "i-lucide-droplets" },
  sweeping_and_mopping: { label: "Jedno i drugie", icon: "i-lucide-layers" },
  mopping_after_sweeping: { label: "Odkurza, potem mopuje", icon: "i-lucide-list-ordered" },
}
const RULERS = { genius: "Teraz o trybie decyduje CleanGenius. Wybór tutaj go wyłączy.", rooms: "Teraz każdy pokój ma własne ustawienia w aplikacji robota. Wybór tutaj je wyłączy." }
const props = defineProps<{ robot: VacuumView; rooms: SweepRoom[]; picks: SweepRoom[]; onPlan: boolean }>()
const emit = defineEmits<{ close: []; act: [what: Omit<RoomCommand, "ids">]; more: []; toggle: [key: string]; clear: [] }>()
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
  emit("act", { do: what, ...(what === "clean" && canPick.value && props.picks.length ? { segments: props.picks.flatMap(({ ids }) => ids) } : {}) })
}
const canPick = computed(() => !!props.robot.rooms?.ready && props.rooms.length > 0)
const listed = computed(() => (props.onPlan ? [...props.picks, ...props.rooms.filter((one) => !one.room && !props.picks.includes(one))] : props.rooms))
const turnOf = (key: string) => props.picks.findIndex((one) => one.key === key) + 1
const queue = computed(() => {
  const { queue: ids = [], now = null } = props.robot.rooms ?? {}
  const all = ids.flatMap((id) => props.rooms.find((one) => one.ids.includes(id)) ?? [])
  return [...new Set(all)].map((one) => ({ ...one, now: now !== null && one.ids.includes(now) }))
})
const wanted = ref<string | null>(null)
let modeWait: ReturnType<typeof setTimeout> | undefined
function pickMode(mode: string) {
  if (mode === props.robot.modes?.now) return
  wanted.value = mode
  clearTimeout(modeWait)
  modeWait = setTimeout(() => { wanted.value = null }, MODE_WAIT_MS)
  emit("act", { do: "mode", mode })
}
watch(() => props.robot.modes?.now, (now) => { if (now === wanted.value) wanted.value = null })
watch(state, () => { asked.value = null })
const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") emit("close") }
onMounted(() => document.addEventListener("keydown", onKey))
onBeforeUnmount(() => {
  clearTimeout(wait)
  clearTimeout(modeWait)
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
    <div v-if="robot.modes" role="group" aria-label="Co ma robić" class="space-y-2" data-sweep-modes>
      <h3 class="text-sm font-medium">Co ma robić</h3>
      <div class="grid grid-cols-2 gap-2">
        <UButton
          v-for="one in robot.modes.all" :key="one" :icon="MODES[one]?.icon" :color="(wanted ?? robot.modes.now) === one ? 'primary' : 'neutral'" :variant="(wanted ?? robot.modes.now) === one ? 'solid' : 'soft'" class="min-h-11 rounded-2xl text-left"
          :aria-pressed="robot.modes.now === one" :data-mode="one" :loading="wanted === one" :disabled="!robot.available || !robot.modes.ready || !!wanted" @click="pickMode(one)"
        >{{ MODES[one]?.label ?? one }}</UButton>
      </div>
      <p v-if="robot.modes.by" class="text-xs">{{ RULERS[robot.modes.by] }}</p>
      <p v-else-if="!robot.modes.ready && robot.available" class="text-xs">Robot nie pozwala teraz zmienić trybu.</p>
    </div>
    <div v-if="canPick" role="group" aria-label="Które pokoje" class="space-y-2" data-sweep-rooms>
      <div class="flex min-h-7 items-center justify-between gap-2">
        <h3 class="text-sm font-medium">Które pokoje</h3>
        <UButton v-if="picks.length" size="xs" color="neutral" variant="ghost" data-sweep-clear @click="emit('clear')">Wyczyść</UButton>
      </div>
      <p class="text-sm">{{ onPlan ? "Klikaj pokoje na planie w takiej kolejności, w jakiej robot ma je sprzątać. Drugie kliknięcie usuwa pokój." : "Wybierz pokoje w takiej kolejności, w jakiej robot ma je sprzątać." }}</p>
      <div v-if="listed.length" class="flex flex-wrap gap-2">
        <UButton
          v-for="one in listed" :key="one.key" :color="turnOf(one.key) ? 'primary' : 'neutral'" :variant="turnOf(one.key) ? 'solid' : 'soft'" class="min-h-10 rounded-full px-3"
          :aria-pressed="!!turnOf(one.key)" :data-pick-room="one.key" @click="emit('toggle', one.key)"
        ><span v-if="turnOf(one.key)" class="tabular-nums">{{ turnOf(one.key) }}.</span>{{ one.name }}<UIcon v-if="onPlan && turnOf(one.key)" name="i-lucide-x" class="size-3.5" /></UButton>
      </div>
    </div>
    <div v-else-if="queue.length" class="space-y-2" data-sweep-queue>
      <h3 class="text-sm font-medium">Sprząta po kolei</h3>
      <ol class="flex flex-wrap gap-2">
        <li v-for="(one, i) in queue" :key="one.key" class="rounded-full px-3 py-1.5 text-sm" :class="one.now ? 'bg-primary text-gray-950 font-semibold' : 'bg-white/10'" :aria-current="one.now || undefined">{{ i + 1 }}. {{ one.name }}</li>
      </ol>
    </div>
    <div class="grid gap-2">
      <UButton v-if="state === 'cleaning' || state === 'returning'" block size="lg" icon="i-lucide-pause" :loading="asked === 'pause'" :disabled="!!asked" @click="press('pause')">Wstrzymaj</UButton>
      <UButton v-else block size="lg" icon="i-lucide-play" :loading="asked === 'clean'" :disabled="!!asked || !robot.available" @click="press('clean')">{{ state === "paused" ? "Sprzątaj dalej" : canPick && picks.length ? `Posprzątaj wybrane (${picks.length})` : rooms.length ? "Posprzątaj wszystko" : "Posprzątaj cały dom" }}</UButton>
      <UButton v-if="state !== 'docked' && state !== 'returning'" block size="lg" color="neutral" variant="soft" icon="i-lucide-house" :loading="asked === 'dock'" :disabled="!!asked || !robot.available" @click="press('dock')">Do stacji</UButton>
      <UButton block size="lg" color="neutral" variant="ghost" icon="i-lucide-sliders-horizontal" @click="emit('more')">Więcej w Home Assistancie</UButton>
    </div>
  </section>
</template>

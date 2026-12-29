<script setup lang="ts">
import type { Chore } from "~/utils/house-scene"
import type { Season } from "~/utils/year-season"
import { APARTMENT } from "~/utils/house-scene/building/plan"
import { SCENE_CHORES, SCENE_CONDITIONS, type SceneChoice, type SceneCondition } from "~/utils/house-scene-preview"

const choice = defineModel<SceneChoice>({ required: true })
const props = defineProps<{
  current: SceneChoice
  season: Season
  snow: boolean
  temperature?: number
  time: Date
}>()
const emit = defineEmits<{ play: [chore: Chore]; ring: [] }>()

const open = ref(false)
const conditions = Object.entries(SCENE_CONDITIONS) as [SceneCondition, { label: string; options: Record<string, { label: string }> }][]
const chores = computed(() => (Object.entries(SCENE_CHORES) as [Chore, (typeof SCENE_CHORES)[Chore]][])
  .filter(([, { seasons, snow }]) => !APARTMENT && (!seasons || seasons.includes(props.season)) && (!snow || props.snow)))
const changed = computed(() => Object.values(choice.value).some(Boolean))

const isForced = (condition: SceneCondition, option: string) => choice.value[condition] === option
const isActive = (condition: SceneCondition, option: string) => (choice.value[condition] ?? props.current[condition]) === option

function toggle(condition: SceneCondition, option: string) {
  choice.value = { ...choice.value, [condition]: choice.value[condition] === option ? undefined : option }
}
const minutes = computed(() => props.time.getHours() * 60 + props.time.getMinutes())
const clock = computed(() => props.time.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }))
const setTemperature = (event: Event) => { choice.value = { ...choice.value, temperature: (event.target as HTMLInputElement).value } }
const setTime = (event: Event) => { choice.value = { ...choice.value, sun: (event.target as HTMLInputElement).value } }
</script>

<template>
  <div class="flex flex-col items-end gap-2">
    <UButton
      size="sm" :color="changed ? 'warning' : 'neutral'" variant="ghost" class="glass rounded-full px-3" icon="i-lucide-sliders-horizontal"
      :aria-expanded="open" @click="open = !open"
    >
      {{ changed ? "Warunki testowe" : "Warunki" }}
    </UButton>
    <div v-if="open" class="w-72 max-w-[calc(100vw-4rem)] max-h-[60dvh] overflow-y-auto glass rounded-3xl p-4 space-y-4 text-sm">
      <div>
        <p class="mb-1.5 text-gray-400">Akcje</p>
        <div class="flex flex-wrap gap-1.5">
          <UButton v-for="[chore, { label }] in chores" :key="chore" size="xs" color="primary" variant="soft" @click="emit('play', chore)">{{ label }}</UButton>
          <UButton size="xs" color="primary" variant="soft" @click="emit('ring')">Dzwonek domofonu</UButton>
        </div>
      </div>
      <label class="block">
        <span class="mb-1.5 flex justify-between text-gray-400">Godzina <span class="tabular-nums" :class="choice.sun ? 'text-amber-400' : 'text-gray-200'">{{ clock }}</span></span>
        <input type="range" min="0" max="1439" step="5" :value="minutes" class="w-full h-6 cursor-pointer" :class="choice.sun ? 'accent-amber-400' : 'accent-emerald-400'" @input="setTime">
      </label>
      <label class="block">
        <span class="mb-1.5 flex justify-between text-gray-400">Temperatura <span class="tabular-nums" :class="choice.temperature ? 'text-amber-400' : 'text-gray-200'">{{ temperature ?? "–" }}°C</span></span>
        <input type="range" min="-20" max="35" step="1" :value="temperature ?? 0" class="w-full h-6 cursor-pointer" :class="choice.temperature ? 'accent-amber-400' : 'accent-emerald-400'" @input="setTemperature">
        <span v-if="season === 'winter'" class="text-xs text-gray-500">{{ snow ? "Śnieg leży. Na plusie stopnieje." : "Śnieg stopniał. Wróci na mrozie albo gdy zacznie padać." }}</span>
      </label>
      <div v-for="[condition, { label, options }] in conditions" :key="condition">
        <p class="mb-1.5 text-gray-400">{{ label }}</p>
        <div class="flex flex-wrap gap-1.5">
          <UButton
            v-for="(option, key) in options" :key="key" size="xs"
            :color="isForced(condition, String(key)) ? 'warning' : isActive(condition, String(key)) ? 'success' : 'neutral'"
            :variant="isActive(condition, String(key)) ? 'solid' : 'soft'"
            :aria-pressed="isActive(condition, String(key))" @click="toggle(condition, String(key))"
          >
            {{ option.label }}
          </UButton>
        </div>
      </div>
      <UButton v-if="changed" size="xs" color="neutral" variant="outline" icon="i-lucide-rotate-ccw" @click="choice = {}">Wróć do prawdziwych danych</UButton>
      <p class="text-xs text-gray-500">Zielone = prawdziwe dane, pomarańczowe = podstawione. Zmienia się sam obraz, urządzenia działają bez zmian.</p>
    </div>
  </div>
</template>

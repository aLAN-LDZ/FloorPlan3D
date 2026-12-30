<script setup lang="ts">
import type { FamilyMember } from "../../../card/types"
import { faceOf } from "~/utils/faces"
import type { Household } from "~/utils/house-scene"
import type { AgendaLine } from "~/utils/agenda"
import { WASTE, type WasteKind } from "~/utils/waste"

const props = defineProps<{ weather?: { temperature: number; description: string } | null; trouble?: string; now: Date; past?: boolean; told?: string; household?: Household; family: FamilyMember[]; waste: { kinds: readonly WasteKind[]; tomorrow: boolean }; plans: readonly AgendaLine[] }>()
const emit = defineEmits<{ person: [who: FamilyMember["who"]]; weather: [] }>()

const LOW = 20
const time = computed(() => props.now.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }))
const day = computed(() => props.now.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" }))
const people = computed(() => props.family.map(({ who, person, name, battery }) => {
  const at = props.household?.people ?? {}
  const home = at[who] ?? Object.values(at).some(Boolean)
  return { who, image: faceOf(person), home, battery, label: `${name}: ${home ? "w domu" : "poza domem"}${battery === null ? "" : `, telefon ${battery}%`}` }
}))
</script>

<template>
  <div class="home-corner glass absolute left-3 max-sm:right-3 sm:left-5 flex sm:w-40 lg:w-52 max-sm:flex-wrap max-sm:items-center sm:flex-col gap-3 rounded-3xl px-3 max-sm:px-4 py-3.5 max-sm:py-2.5 max-sm:text-left lg:px-3 lg:py-4 text-center [text-shadow:0_1px_12px_rgb(3_7_18/0.55)]">
    <div class="max-sm:min-w-0 max-sm:flex-1">
      <time :datetime="time" class="block text-[2.8rem] max-sm:text-[2.4rem] lg:text-[3.4rem] font-extralight leading-none tracking-tight tabular-nums transition-colors duration-500" :class="past ? 'text-amber-300' : 'text-white'">{{ time }}</time>
      <p class="mt-1.5 max-sm:mt-1 text-xs lg:text-sm text-gray-300">{{ day }}</p>
      <p v-if="past" aria-live="polite" class="mt-1 min-h-5 text-xs lg:text-sm font-medium text-amber-300">
        <Transition mode="out-in" enter-active-class="transition-opacity duration-300" leave-active-class="transition-opacity duration-200" enter-from-class="opacity-0" leave-to-class="opacity-0">
          <span :key="told">{{ told }}</span>
        </Transition>
      </p>
      <button v-if="weather" type="button" class="pointer-events-auto mt-1.5 max-sm:mt-0.5 flex w-full cursor-pointer flex-wrap items-baseline justify-center max-sm:justify-start gap-x-1.5 text-xs leading-tight hover:opacity-80" @pointerdown.stop @click="emit('weather')">
        <span class="font-semibold text-white tabular-nums">{{ weather.temperature }}°C</span><span class="text-gray-300">{{ weather.description }}</span>
      </button>
      <p v-if="trouble" role="status" class="mt-2 text-xs font-medium text-amber-300">{{ trouble }}</p>
    </div>
    <ul v-if="people.length" aria-label="Domownicy" class="flex flex-wrap justify-center max-sm:max-w-[58%] max-sm:justify-end gap-x-2 gap-y-2 border-white/10 sm:border-t sm:pt-3">
      <li v-for="one in people" :key="one.who">
        <button type="button" class="pointer-events-auto flex w-15 lg:w-19 cursor-pointer flex-col items-center gap-1" :title="one.label" :aria-label="one.label" @pointerdown.stop @click="emit('person', one.who)">
          <img :src="one.image" alt="" draggable="false" class="size-15 lg:size-19 max-w-none" :class="!one.home && 'grayscale opacity-70'">
          <span v-if="one.battery !== null" class="flex items-center gap-1 text-xs font-medium tabular-nums" :class="one.home ? 'text-gray-100' : 'text-gray-400'">
            <span class="relative h-2 w-4 rounded-[3px] border border-current p-px after:absolute after:-right-[3px] after:top-1/2 after:h-1 after:w-0.5 after:-translate-y-1/2 after:rounded-r-sm after:bg-current">
              <span class="block h-full rounded-[1px]" :class="one.battery <= LOW ? 'bg-red-400' : one.home ? 'bg-emerald-400' : 'bg-gray-400'" :style="{ width: `${Math.max(one.battery, 8)}%` }" />
            </span>
            {{ one.battery }}%
          </span>
        </button>
      </li>
    </ul>
    <div v-if="!past && waste.kinds.length" class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 max-sm:w-full max-sm:pt-2 text-xs font-medium text-white">
      <span class="flex items-center justify-center gap-1 text-gray-300 sm:max-lg:w-full"><UIcon name="i-lucide-trash-2" class="size-3.5 shrink-0" />{{ waste.tomorrow ? "Jutro" : "Dziś" }}</span>
      <span v-for="kind in waste.kinds" :key="kind" class="flex items-center gap-1">
        <span class="size-2 rounded-full ring-1 ring-white/50" :style="{ background: `#${WASTE[kind].color.toString(16).padStart(6, '0')}` }" />{{ WASTE[kind].name }}
      </span>
    </div>
    <ul v-if="plans.length" aria-label="Najbliższe wydarzenia" class="space-y-2 border-t border-white/10 pt-3 text-xs lg:text-sm leading-tight text-white max-sm:hidden">
      <li v-for="(one, i) in plans" :key="i">
        <span class="block text-xs text-gray-300 tabular-nums">{{ one.tomorrow ? "Jutro" : "Dziś" }} {{ one.when }}</span>
        <span class="block truncate font-medium" :title="one.title">{{ one.title }}</span>
      </li>
    </ul>
  </div>
</template>

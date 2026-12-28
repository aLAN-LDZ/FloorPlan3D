<script setup lang="ts">
import type { FamilyMember } from "../../../card/types"
import { faceOf } from "~/utils/faces"
import type { Household } from "~/utils/house-scene"
import type { AgendaLine } from "~/utils/agenda"
import { WASTE, type WasteKind } from "~/utils/waste"

const props = defineProps<{ now: Date; past?: boolean; told?: string; household?: Household; family: FamilyMember[]; waste: { kinds: readonly WasteKind[]; tomorrow: boolean }; plans: readonly AgendaLine[] }>()
const emit = defineEmits<{ person: [who: FamilyMember["who"]] }>()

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
  <div class="home-corner absolute left-6 sm:left-10 [text-shadow:0_1px_12px_rgb(3_7_18/0.55)]">
    <div class="w-fit">
      <time :datetime="time" class="block text-6xl sm:text-7xl lg:text-8xl font-extralight leading-none tracking-tight tabular-nums transition-colors duration-500" :class="past ? 'text-amber-300' : 'text-white'">{{ time }}</time>
      <p class="mt-1.5 text-center text-sm sm:text-base text-gray-300">{{ day }}</p>
      <div class="grid transition-[grid-template-rows] duration-500 ease-out" :class="past || waste.kinds.length ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
        <div class="min-h-0 overflow-hidden max-sm:overflow-visible">
          <p v-if="past || !waste.kinds.length" aria-live="polite" class="h-[1.875rem] w-0 min-w-full whitespace-nowrap pt-1.5 text-sm sm:text-base font-medium text-amber-300 sm:text-center">
            <Transition mode="out-in" enter-active-class="transition-opacity duration-300" leave-active-class="transition-opacity duration-200" enter-from-class="opacity-0" leave-to-class="opacity-0">
              <span :key="told">{{ told }}</span>
            </Transition>
          </p>
          <p v-else class="pt-1.5 flex w-0 min-w-full max-sm:whitespace-nowrap sm:flex-wrap sm:justify-center items-center gap-x-2 sm:gap-x-2.5 gap-y-1 text-xs sm:text-base font-medium text-white">
            <UIcon name="i-lucide-trash-2" class="-mr-1 size-4 shrink-0 text-gray-300" />{{ waste.tomorrow ? "Jutro:" : "Dziś:" }}
            <span v-for="kind in waste.kinds" :key="kind" class="flex items-center gap-1 sm:gap-1.5">
              <span class="size-2.5 rounded-full ring-1 ring-white/50" :style="{ background: `#${WASTE[kind].color.toString(16).padStart(6, '0')}` }" />{{ WASTE[kind].name }}
            </span>
          </p>
        </div>
      </div>
    </div>
    <ul v-if="people.length" aria-label="Domownicy" class="-ml-1 mt-3 flex gap-2 sm:gap-3" :class="people.length > 3 && 'max-w-xs flex-wrap sm:max-w-sm'">
      <li v-for="one in people" :key="one.who">
        <button type="button" class="pointer-events-auto flex cursor-pointer flex-col items-center gap-1" :title="one.label" :aria-label="one.label" @pointerdown.stop @click="emit('person', one.who)">
          <img :src="one.image" alt="" draggable="false" class="max-w-none" :class="[people.length > 3 ? 'size-14 sm:size-20' : 'size-20 sm:size-28', !one.home && 'grayscale opacity-70']">
          <span v-if="one.battery !== null" class="flex items-center gap-1 text-xs sm:text-sm font-medium tabular-nums" :class="one.home ? 'text-gray-100' : 'text-gray-400'">
            <span class="relative h-2.5 w-5 rounded-[3px] border border-current p-px after:absolute after:-right-[3px] after:top-1/2 after:h-1 after:w-0.5 after:-translate-y-1/2 after:rounded-r-sm after:bg-current">
              <span class="block h-full rounded-[1px]" :class="one.battery <= LOW ? 'bg-red-400' : one.home ? 'bg-emerald-400' : 'bg-gray-400'" :style="{ width: `${Math.max(one.battery, 8)}%` }" />
            </span>
            {{ one.battery }}%
          </span>
        </button>
      </li>
    </ul>
    <Transition enter-active-class="transition-opacity duration-500" leave-active-class="transition-opacity duration-300" enter-from-class="opacity-0" leave-to-class="opacity-0">
      <ul v-if="plans.length" aria-label="Najbliższe wydarzenia" class="mt-4 max-w-64 space-y-1 text-sm lg:text-base text-white max-sm:hidden">
        <li v-for="(one, i) in plans" :key="i" class="flex items-baseline gap-2">
          <span class="shrink-0 text-gray-300 tabular-nums">{{ one.tomorrow ? "Jutro" : one.when ? "" : "Dziś" }} {{ one.when }}</span>
          <span class="min-w-0 truncate font-medium">{{ one.title }}</span>
        </li>
      </ul>
    </Transition>
  </div>
</template>

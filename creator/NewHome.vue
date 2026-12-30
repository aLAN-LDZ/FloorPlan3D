<script setup lang="ts">
import { computed, ref } from "vue"
import type { House } from "../src/utils/house-scene/house/format"
import CloseButton from "./CloseButton.vue"
import { t } from "./i18n"
import { rectOf } from "./model"
import { blank, doc, examples, openFile, ui } from "./store"

const props = defineProps<{ asking?: boolean }>()
const emit = defineEmits<{ start: [house: House, auto: boolean]; know: [kind: NonNullable<House["kind"]>, garage?: House["garage"]]; close: [] }>()
type Step = "kind" | "garage" | "begin"
type Garage = NonNullable<House["garage"]>
const KINDS = [{ id: "house", icon: "i-lucide-house" }, { id: "apartment", icon: "i-lucide-building-2" }] as const
const GARAGES: { id: Garage; home: string; garage?: string; free?: string }[] = [
  { id: "built", home: "M8 40V22L26 10L44 22V40Z", garage: "M44 40V27H66V40Z" },
  { id: "free", home: "M4 40V22L22 10L40 22V40Z", free: "M50 40V29L61 22L72 29V40Z" },
  { id: "both", home: "M2 40V24L15 14L28 24V40Z", garage: "M28 40V28H46V40Z", free: "M54 40V30L64 23L74 30V40Z" },
  { id: "none", home: "M18 40V22L38 10L58 22V40Z" },
]
const step = ref<Step>("kind")
const kind = ref<NonNullable<House["kind"]>>("house")
const garage = ref<Garage>("none")
const opener = ref<HTMLInputElement | null>(null)
const shown = computed(() => Object.entries(examples.value).filter(([, one]) => (one.kind ?? "house") === kind.value))
const steps = computed<Step[]>(() => ["kind", ...(kind.value === "house" ? ["garage" as const] : []), ...(props.asking ? [] : ["begin" as const])])
const garageDoor = (house: House) => house.levels.some(({ openings }) => openings.some((one) => one.kind === "garage"))
const guess = computed(() => (props.asking && doc.house && garageDoor(doc.house) ? "built" : null))
const storeys = computed(() => !!props.asking && doc.house!.levels.length > 1)
const pickExample = (one: House) => emit("start", { ...JSON.parse(JSON.stringify(one)), kind: kind.value, ...(kind.value === "house" ? { garage: garageDoor(one) ? "built" : "none" } : {}) }, false)
function pickKind(id: typeof kind.value) {
  kind.value = id
  if (props.asking && id === "apartment") return emit("know", id)
  step.value = id === "house" ? "garage" : "begin"
}
function pickGarage(id: Garage) {
  garage.value = id
  if (props.asking) return emit("know", "house", id)
  step.value = "begin"
}
const back = () => { step.value = steps.value[steps.value.indexOf(step.value) - 1] ?? "kind" }
const draw = () => emit("start", { ...blank(), kind: kind.value, ...(kind.value === "house" ? { garage: garage.value } : {}) }, true)
async function openHouse(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""
  if (!file) return
  try {
    emit("start", await openFile(file), false)
  } catch (error) { ui.notice = (error as Error).message }
}
</script>

<template>
  <div class="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-black/60 p-4" @keydown.esc="doc.house && !asking && emit('close')">
    <section role="dialog" aria-modal="true" aria-labelledby="new-home" class="panel relative w-full max-w-2xl space-y-5 p-6" data-new-home>
      <CloseButton v-if="doc.house && !asking" @click="emit('close')" />
      <div class="flex items-center gap-2">
        <UButton v-if="step !== 'kind'" icon="i-lucide-chevron-left" color="neutral" variant="ghost" data-back :aria-label="t('start.back')" :title="t('start.back')" @click="back()" />
        <h2 id="new-home" class="text-2xl">{{ t(asking ? `known.${step}` : `start.${step}`) }}</h2>
        <span class="ml-auto flex gap-1.5" aria-hidden="true"><i v-for="one in steps" :key="one" class="h-1.5 w-6 rounded-full" :class="steps.indexOf(one) <= steps.indexOf(step) ? 'bg-amber-400' : 'bg-white/15'" /></span>
      </div>
      <div v-if="step === 'kind'" class="grid gap-4 sm:grid-cols-2">
        <button v-for="one in KINDS" :key="one.id" type="button" class="start disabled:cursor-not-allowed disabled:opacity-45" :disabled="one.id === 'apartment' && storeys" :data-home="one.id" @click="pickKind(one.id)"><UIcon :name="one.icon" class="size-12 text-amber-400" /><b>{{ t(`home.${one.id}`) }}</b><span>{{ t(one.id === "apartment" && storeys ? "known.storeys" : `home.${one.id}Hint`) }}</span></button>
      </div>
      <div v-else-if="step === 'garage'" class="grid gap-3 sm:grid-cols-2">
        <button v-for="one in GARAGES" :key="one.id" type="button" class="start" :class="guess === one.id && 'border-amber-400!'" :data-garage="one.id" @click="pickGarage(one.id)">
          <svg viewBox="0 0 76 44" class="h-16 w-full" aria-hidden="true"><path :d="one.home" fill="#cbd5e1" /><path v-if="one.garage" :d="one.garage" fill="#fbbf24" /><path v-if="one.free" :d="one.free" fill="#fbbf24" /><path d="M0 41H76" stroke="#4ade80" stroke-width="2" /></svg>
          <b>{{ t(`garage.${one.id}`) }}</b><span>{{ t(`garage.${one.id}Hint`) }}</span>
        </button>
      </div>
      <div v-else class="grid gap-4 sm:grid-cols-2">
        <button type="button" class="start" data-blank @click="draw()"><UIcon name="i-lucide-pencil-ruler" class="size-12 text-amber-400" /><b>{{ t("start.blank") }}</b><span>{{ t("start.blankHint") }}</span></button>
        <button v-for="[id, one] in shown" :key="id" type="button" class="start" :data-example="id" @click="pickExample(one)">
          <svg viewBox="-60 -60 1480 1120" class="h-16 w-full" aria-hidden="true"><rect v-for="wall in one.levels[0]!.walls" :key="wall.id" :x="rectOf(wall)[0]" :y="rectOf(wall)[2]" :width="rectOf(wall)[1] - rectOf(wall)[0]" :height="rectOf(wall)[3] - rectOf(wall)[2]" fill="#cbd5e1" /></svg>
          <b>{{ t("start.example", { name: one.name }) }}</b><span>{{ t(kind === "apartment" ? "start.flatHint" : "start.exampleHint") }}</span>
        </button>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <p class="small max-w-sm">{{ t(asking ? "known.lead" : doc.house ? "start.replace" : "start.lead") }}</p>
        <input ref="opener" type="file" accept=".json,application/json" class="hidden" @change="openHouse">
        <UButton v-if="!asking" icon="i-lucide-folder-open" color="neutral" variant="soft" :label="t('start.file')" @click="opener?.click()" />
      </div>
      <p v-if="ui.notice" class="text-center text-red-400" role="alert">{{ ui.notice }}</p>
    </section>
  </div>
</template>

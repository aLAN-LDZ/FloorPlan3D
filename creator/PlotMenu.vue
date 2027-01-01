<script setup lang="ts">
import { computed, nextTick } from "vue"
import type { FenceKind, Point } from "../src/utils/house-scene/house/format"
import { areaOf } from "../src/utils/house-scene/house/land"
import { t } from "./i18n"
import PlanPicture from "./PlanPicture.vue"
import { around, rectOf } from "./model"
import { groundsOf } from "../src/utils/house-scene/house/grounds"
import { commit, doc, result, ui, type Yard } from "./store"
import { dropUsual, resetWicket } from "./yard"

const YARD: { id: Yard; icon: string }[] = [{ id: "plot", icon: "i-lucide-land-plot" }, { id: "paving", icon: "i-lucide-grid-2x2" }, { id: "zone", icon: "i-lucide-radar" }, { id: "gate", icon: "i-lucide-fence" }, { id: "path", icon: "i-lucide-footprints" }, { id: "wicket", icon: "i-lucide-door-open" }, { id: "garage", icon: "i-lucide-warehouse" }]
function open(id: Yard) {
  ui.yard = id
  ui.selected = null
  ui.shape = ""
  ui.scaling = ui.laying = false
}
function shuffle() {
  doc.house!.outside.seed = Math.floor(Math.random() * 1e6)
  commit()
}
const emit = defineEmits<{ fit: [] }>()
const FENCES: (FenceKind | "none")[] = ["panels", "wood", "hedge", "none"]
const plot = computed(() => doc.house!.outside.plot)
const metres = computed(() => Math.round(Math.abs(areaOf(plot.value?.ring ?? [])) / 10_000))
const hasWalls = computed(() => !!doc.house!.levels[0]?.walls.length)
function choose(kind: FenceKind | "none") {
  if (kind === "none") delete plot.value!.fence
  else plot.value!.fence = kind
  commit()
}
function rectangle() {
  const [x0, x1, z0, z1] = around(doc.house!.levels[0]!.walls.map(rectOf)).map((one) => Math.round(one / 10) * 10) as [number, number, number, number]
  const ring: Point[] = [[x0 - 400, z0 - 1500], [x1 + 400, z0 - 1500], [x1 + 400, z1 + 700], [x0 - 400, z1 + 700]]
  doc.house!.outside.plot = { ring, fence: "panels" }
  commit()
  void nextTick(() => emit("fit"))
}
const usual = computed(() => {
  if (!hasWalls.value) return null
  if (ui.yard === "paving") return groundsOf(result()).paved ? "driveway" : null
  return ui.yard === "path" && groundsOf(result()).trail ? "path" : null
})
function drop() {
  delete doc.house!.outside.plot
  ui.selected = null
  commit()
}
</script>

<template>
  <div class="panel w-64 space-y-3 overflow-y-auto p-3">
    <div class="grid grid-cols-3 gap-1" role="group" :aria-label="t('tool.plot')">
      <button v-for="one in YARD" :key="one.id" type="button" class="tool" :aria-pressed="ui.yard === one.id" :data-yard="one.id" @click="open(one.id)"><UIcon :name="one.icon" class="size-5" />{{ t(`yard.${one.id}`) }}</button>
      <button type="button" class="tool" data-plants @click="shuffle"><UIcon name="i-lucide-trees" class="size-5" />{{ t("yard.plants") }}</button>
    </div>
    <p v-if="ui.yard !== 'plot'" class="small border-t border-white/10 pt-3">{{ t(`yard.${ui.yard}Hint`) }}</p>
    <UButton v-if="usual" block color="error" variant="soft" icon="i-lucide-trash-2" :label="t(`yard.drop_${usual}`)" :data-drop-usual="usual" @click="dropUsual(usual)" />
    <UButton v-if="ui.yard === 'wicket' && doc.house!.outside.wicket !== undefined" block color="neutral" variant="soft" icon="i-lucide-rotate-ccw" :label="t('yard.wicketAuto')" data-wicket-auto @click="resetWicket" />
    <template v-if="ui.yard === 'plot' && plot">
      <h2>{{ t("yard.plot") }}: {{ metres.toLocaleString() }} m²</h2>
      <div class="grid gap-1" role="group" :aria-label="t('plot.fence')">
        <span class="text-xs text-gray-400">{{ t("plot.fence") }}</span>
        <button v-for="one in FENCES" :key="one" type="button" class="choice" :aria-pressed="(plot.fence ?? 'none') === one" :data-fence="one" @click="choose(one)">{{ t(`plot.${one}`) }}</button>
      </div>
      <p class="small">{{ t("plot.edit") }}</p>
      <UButton block color="error" variant="soft" icon="i-lucide-trash-2" :label="t('plot.remove')" data-plot-remove @click="drop" />
    </template>
    <template v-else-if="ui.yard === 'plot'">
      <h2>{{ t("yard.plot") }}</h2>
      <p class="small">{{ t("plot.how") }}</p>
      <UButton v-if="hasWalls" block color="neutral" variant="soft" icon="i-lucide-square" :label="t('plot.rectangle')" data-plot-rectangle @click="rectangle" />
    </template>
    <div v-if="ui.yard === 'plot' || ui.yard === 'paving'" class="space-y-3 border-t border-white/10 pt-3" data-plot-picture><PlanPicture @fit="emit('fit')" /></div>
  </div>
</template>

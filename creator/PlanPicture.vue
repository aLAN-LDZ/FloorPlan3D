<script setup lang="ts">
import { nextTick, ref } from "vue"
import { t } from "./i18n"
import { around, rectOf } from "./model"
import { commit, doc, plan, planKey, ui, uploadPlan } from "./store"

const emit = defineEmits<{ fit: [] }>()
const PLOT_WIDTH = 6000
const picker = ref<HTMLInputElement | null>(null)
const houseMiddle = () => {
  const walls = doc.house!.levels[0]!.walls
  if (!walls.length) return null
  const [x0, x1, z0, z1] = around(walls.map(rectOf))
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
}
async function upload(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  field.value = ""
  if (!file) return
  const key = planKey.value
  try {
    const picture = await createImageBitmap(file)
    const name = await uploadPlan(file)
    const { plans } = doc.extra
    const old = plans[key]
    const start = key === "plot" ? { width: PLOT_WIDTH, ...(houseMiddle() ?? { x: 600, z: 500 }) } : plans.ground ?? { width: 1400, x: 600, z: 500 }
    const { width, x, z } = old ?? start
    plans[key] = { file: name, x, z, width, height: (width * picture.height) / picture.width, turn: old?.turn ?? 0, opacity: old?.opacity ?? 0.5 }
    if (key === "plot") ui.laying = true
    commit()
    await nextTick()
    if (key === "plot" || !doc.house!.levels.find(({ id }) => id === key)?.walls.length) emit("fit")
  } catch (error) { ui.notice = (error as Error).message }
}
function turnTo(value: number) {
  const one = plan.value!
  const by = ((value - one.turn) * Math.PI) / 180
  const middle = planKey.value === "plot" ? houseMiddle() : null
  if (middle) {
    const [dx, dz] = [one.x - middle.x, one.z - middle.z]
    one.x = middle.x + dx * Math.cos(by) - dz * Math.sin(by)
    one.z = middle.z + dx * Math.sin(by) + dz * Math.cos(by)
  }
  one.turn = value
}
const numberOf = (event: Event) => Number((event.target as HTMLInputElement).value) || 0
function drop() {
  delete doc.extra.plans[planKey.value]
  ui.laying = ui.scaling = false
  commit()
}
</script>

<template>
  <input ref="picker" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" data-plan-file @change="upload">
  <UButton block icon="i-lucide-upload" :color="plan || planKey === 'plot' ? 'neutral' : 'primary'" :variant="plan || planKey === 'plot' ? 'soft' : 'solid'" :label="t(plan ? 'plan.replace' : planKey === 'plot' ? 'plan.uploadPlot' : 'plan.upload')" @click="picker?.click()" />
  <p v-if="!plan" class="small">{{ t(planKey === "plot" ? "plan.plotWhy" : "plan.pdf") }}</p>
  <template v-else>
    <UButton block icon="i-lucide-ruler" :color="planKey === 'plot' ? 'neutral' : 'primary'" :variant="planKey === 'plot' ? 'soft' : 'solid'" :label="t('plan.scale')" data-plan-scale @click="ui.scaling = true" />
    <p v-if="ui.scaling" class="small">{{ t(planKey === "plot" ? "plan.howPlot" : "plan.how") }}</p>
    <UButton v-if="planKey === 'plot'" block :icon="ui.laying ? 'i-lucide-check' : 'i-lucide-move'" :color="ui.laying ? 'primary' : 'neutral'" :variant="ui.laying ? 'solid' : 'soft'" :label="t(ui.laying ? 'plan.laid' : 'plan.move')" :aria-pressed="ui.laying" data-plan-lay @click="ui.laying = !ui.laying; ui.scaling = false" />
    <template v-if="planKey !== 'plot' || ui.laying">
      <label>{{ t(planKey === "plot" ? "plan.turnPlot" : "plan.turn") }}<input :value="Math.round(plan.turn * 10) / 10" type="number" step="0.5" data-plan-turn @change="turnTo(numberOf($event)); commit()"></label>
      <input v-if="planKey === 'plot'" :value="plan.turn" type="range" class="w-full" min="-180" max="180" step="0.5" :aria-label="t('plan.turnPlot')" data-plan-slide @input="turnTo(numberOf($event))" @change="commit()">
    </template>
    <label>{{ t("field.opacity") }}<input v-model.number="plan.opacity" type="range" min="0" max="1" step="0.05" @change="commit()"></label>
    <UButton block color="error" variant="soft" icon="i-lucide-trash-2" :label="t(planKey === 'plot' ? 'plan.removePlot' : 'plan.remove')" data-plan-remove @click="drop" />
  </template>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import type { VacuumSpec } from "../src/utils/house-scene/house/format"
import EntityPicker from "./EntityPicker.vue"
import { t } from "./i18n"
import { apartment, commit, doc, plan, ui } from "./store"
import { dropMap, dropVacuum, fetchMap, layAgain, mapFor, mapsNow, relatives } from "./vacuum"

const emit = defineEmits<{ back: [] }>()
const FIELDS = [{ key: "entity", domains: ["vacuum"] }, { key: "battery", domains: ["sensor"] }, { key: "camera", domains: ["camera"] }] as const
const spec = computed(() => doc.house!.vacuum)
const maps = ref(mapsNow())
const source = ref("")
const busy = ref(false)
function choose() {
  maps.value = mapsNow()
  source.value = mapFor(ui.level)
}
watch([() => ui.level, () => spec.value?.camera], choose, { immediate: true })
onMounted(() => { ui.mapping = true })
onBeforeUnmount(() => { ui.mapping = false })
function put(key: (typeof FIELDS)[number]["key"], id: string | undefined) {
  const next: VacuumSpec = { ...spec.value }
  if (id) next[key] = id
  else delete next[key]
  doc.house!.vacuum = key === "entity" && id ? { ...relatives(id), ...next } : next
  commit()
}
async function get() {
  busy.value = true
  try { ui.notice = t(`vacuum.${await fetchMap(ui.level, source.value)}`) } catch { ui.notice = t("vacuum.failed") }
  busy.value = false
}
const numberOf = (event: Event) => Number((event.target as HTMLInputElement).value) || 0
const again = () => { ui.notice = t(layAgain(ui.level) ? "vacuum.laid" : "vacuum.loose") }
function remove() {
  dropVacuum()
  emit("back")
}
</script>

<template>
  <div class="space-y-3" data-vacuum-menu>
    <h2 class="flex items-center gap-1"><UButton icon="i-lucide-chevron-left" size="sm" color="neutral" variant="ghost" data-back :aria-label="t('device.back')" :title="t('device.back')" @click="emit('back')" />{{ t("vacuum.title") }}</h2>
    <EntityPicker v-for="one in spec?.entity ? FIELDS : FIELDS.slice(0, 1)" :key="one.key" one :label="t(`vacuum.${one.key}`)" :domains="[...one.domains]" :data-field="`vacuum.${one.key}`" :model-value="spec?.[one.key] ? [spec[one.key]!] : []" @update:model-value="put(one.key, $event[0])" />
    <template v-if="spec?.entity">
      <h3 v-if="!apartment" class="border-t border-white/10 pt-3 text-sm font-semibold text-white">{{ t(`level.${ui.level}`) }}</h3>
      <p v-if="!plan" class="small">{{ t("vacuum.why") }}</p>
      <p v-if="!maps.length" class="small text-amber-300!">{{ t("vacuum.noMaps") }}</p>
      <template v-else>
        <label v-if="maps.length > 1">{{ t("vacuum.source") }}<select v-model="source" data-map-source><option v-for="one in maps" :key="one.id" :value="one.id">{{ one.name }}</option></select></label>
        <UButton block icon="i-lucide-map" :color="plan ? 'neutral' : 'primary'" :variant="plan ? 'soft' : 'solid'" :loading="busy" :disabled="!source" :label="t(plan ? 'vacuum.again' : 'vacuum.fetch')" data-map-fetch @click="get" />
      </template>
      <template v-if="plan">
        <UButton v-if="plan.map?.rooms.length" block color="neutral" variant="soft" icon="i-lucide-wand-sparkles" :label="t('vacuum.guess')" data-map-guess @click="again" />
        <label>{{ t("vacuum.turn") }}<input :value="Math.round(plan.turn * 10) / 10" type="number" step="0.5" data-map-turn @change="plan.turn = numberOf($event); commit()"></label>
        <input :value="plan.turn" type="range" class="w-full" min="-180" max="180" step="0.5" :aria-label="t('vacuum.turn')" @input="plan.turn = numberOf($event)" @change="commit()">
        <label>{{ t("field.opacity") }}<input v-model.number="plan.opacity" type="range" min="0" max="1" step="0.05" @change="commit()"></label>
        <UButton block size="sm" color="error" variant="ghost" icon="i-lucide-trash-2" :label="t('vacuum.removeMap')" data-map-remove @click="dropMap(ui.level)" />
      </template>
      <p v-if="plan && doc.house!.levels.length > 1" class="small">{{ t("vacuum.floors") }}</p>
      <UButton block size="sm" color="error" variant="soft" icon="i-lucide-trash-2" :label="t('vacuum.remove')" data-vacuum-remove @click="remove" />
    </template>
  </div>
</template>

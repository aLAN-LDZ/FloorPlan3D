<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import type { VacuumSpec } from "../src/utils/house-scene/house/format"
import EntityPicker from "./EntityPicker.vue"
import { t } from "./i18n"
import { commit, doc, plan, ui } from "./store"
import type { LevelId } from "./model"
import { dropMap, dropVacuum, fetchAll, fetchMap, fitsWell, layAgain, mapsByLevel, mapsNow, pickVacuum, vacuums } from "./vacuum"

const emit = defineEmits<{ back: [] }>()
const FIELDS = [{ key: "battery", domains: ["sensor"] }, { key: "camera", domains: ["camera"] }] as const
const spec = computed(() => doc.house!.vacuum)
const maps = ref(mapsNow())
const source = ref("")
const busy = ref(false)
const floors = computed(() => doc.house!.levels.map(({ id }) => {
  const level = id as LevelId
  return { level, state: !spec.value?.maps?.[level] ? "missing" : fitsWell(level) || !doc.extra.plans[`vacuum_${level}`] ? "good" : "check" }
}))
function choose() {
  maps.value = mapsNow()
  source.value = mapsByLevel()[ui.level] ?? maps.value[0]?.id ?? ""
}
watch([() => ui.level, () => spec.value?.camera], choose, { immediate: true })
async function setUp() {
  choose()
  if (busy.value || !maps.value.length) return
  busy.value = true
  ui.notice = t("vacuum.working")
  const missed = await fetchAll()
  const shown = floors.value.find(({ state }) => state === "check") ?? floors.value.find(({ level, state }) => level === ui.level && state !== "missing") ?? floors.value.find(({ state }) => state !== "missing")
  if (shown && ui.mapping) ui.level = shown.level
  ui.notice = missed.length || !shown ? `${t("vacuum.failed")} ${missed.join(", ")}` : t( shown.state === "check" ? "vacuum.loose" : "vacuum.done")
  busy.value = false
}
function pick(id: string | undefined) {
  if (!id) {
    const { entity: _, ...rest } = spec.value ?? {}
    doc.house!.vacuum = rest
    return commit()
  }
  pickVacuum(id)
  if (!Object.keys(spec.value?.maps ?? {}).length) void setUp()
}
onMounted(() => {
  ui.mapping = true
  const all = vacuums()
  const entity = spec.value?.entity ?? (all.length === 1 ? all[0] : undefined)
  if (entity && !Object.keys(spec.value?.maps ?? {}).length) pick(entity)
})
onBeforeUnmount(() => { ui.mapping = false })
function put(key: (typeof FIELDS)[number]["key"], id: string | undefined) {
  const next: VacuumSpec = { ...spec.value }
  if (id) next[key] = id
  else delete next[key]
  doc.house!.vacuum = next
  commit()
}
async function get() {
  busy.value = true
  try { ui.notice = t(`vacuum.${await fetchMap(ui.level, source.value)}`) } catch (error) { ui.notice = `${t("vacuum.failed")} ${error instanceof Error ? error.message : error}` }
  busy.value = false
}
const numberOf = (event: Event) => Number((event.target as HTMLInputElement).value) || 0
const again = () => { ui.notice = t(layAgain(ui.level) ? "vacuum.laid" : "vacuum.loose") }
function quarter() {
  plan.value!.turn = ((plan.value!.turn + 270) % 360) - 180
  commit()
}
function remove() {
  dropVacuum()
  emit("back")
}
</script>

<template>
  <div class="space-y-3" data-vacuum-menu>
    <h2 class="flex items-center gap-1"><UButton icon="i-lucide-chevron-left" size="sm" color="neutral" variant="ghost" data-back :aria-label="t('device.back')" :title="t('device.back')" @click="emit('back')" />{{ t("vacuum.title") }}</h2>
    <EntityPicker one :label="t('vacuum.entity')" :domains="['vacuum']" data-field="vacuum.entity" :model-value="spec?.entity ? [spec.entity] : []" @update:model-value="pick($event[0])" />
    <template v-if="spec?.entity">
      <p v-if="!maps.length" class="small text-amber-300!">{{ t("vacuum.noMaps") }}</p>
      <template v-else>
        <ul class="space-y-1">
          <li v-for="{ level, state } in floors" :key="level">
            <button type="button" class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm" :class="level === ui.level ? 'bg-white/15 text-white' : 'bg-white/5 text-gray-300'" :data-floor="level" :data-state="state" @click="ui.level = level">
              <UIcon :name="state === 'good' ? 'i-lucide-check' : state === 'check' ? 'i-lucide-triangle-alert' : 'i-lucide-minus'" class="size-4 shrink-0" :class="state === 'good' ? 'text-emerald-300' : 'text-amber-300'" />
              <span class="flex-1">{{ t(`level.${level}`) }}</span><small>{{ t(`vacuum.${state}`) }}</small>
            </button>
          </li>
        </ul>
        <UButton block icon="i-lucide-wand-sparkles" :color="plan ? 'neutral' : 'primary'" :variant="plan ? 'soft' : 'solid'" :loading="busy" :label="t('vacuum.auto')" data-map-auto @click="setUp" />
      </template>
      <template v-if="plan">
        <p class="small">{{ t("vacuum.how") }}</p>
        <UButton block color="neutral" variant="soft" icon="i-lucide-rotate-cw" :label="t('vacuum.quarter')" data-map-quarter @click="quarter" />
        <label>{{ t("vacuum.turn") }}<input :value="Math.round(plan.turn * 10) / 10" type="number" step="0.5" data-map-turn @change="plan.turn = numberOf($event); commit()"></label>
        <input :value="plan.turn" type="range" class="w-full" min="-180" max="180" step="0.5" :aria-label="t('vacuum.turn')" @input="plan.turn = numberOf($event)" @change="commit()">
      </template>
      <details class="space-y-3 border-t border-white/10 pt-3">
        <summary class="cursor-pointer text-sm text-gray-300" data-manual>{{ t("vacuum.manual") }}</summary>
        <EntityPicker v-for="one in FIELDS" :key="one.key" one :label="t(`vacuum.${one.key}`)" :domains="[...one.domains]" :data-field="`vacuum.${one.key}`" :model-value="spec[one.key] ? [spec[one.key]!] : []" @update:model-value="put(one.key, $event[0])" />
        <template v-if="maps.length">
          <label>{{ t("vacuum.source") }}<select v-model="source" data-map-source><option v-for="one in maps" :key="one.id" :value="one.id">{{ one.name }}</option></select></label>
          <UButton block color="neutral" variant="soft" icon="i-lucide-map" :loading="busy" :disabled="!source" :label="t(plan ? 'vacuum.again' : 'vacuum.fetch')" data-map-fetch @click="get" />
        </template>
        <template v-if="plan">
          <UButton v-if="plan.map?.rooms.length" block color="neutral" variant="soft" icon="i-lucide-wand-sparkles" :label="t('vacuum.guess')" data-map-guess @click="again" />
          <label>{{ t("field.opacity") }}<input v-model.number="plan.opacity" type="range" min="0" max="1" step="0.05" @change="commit()"></label>
          <UButton block size="sm" color="error" variant="ghost" icon="i-lucide-trash-2" :label="t('vacuum.removeMap')" data-map-remove @click="dropMap(ui.level)" />
        </template>
      </details>
      <UButton block size="sm" color="error" variant="soft" icon="i-lucide-trash-2" :label="t('vacuum.remove')" data-vacuum-remove @click="remove" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import type { DeviceId } from "../src/utils/house-scene/house/format"
import { OUTDOOR } from "../src/utils/house-scene/house/plot"
import { KIND_ICONS } from "../src/utils/item-icons"
import { OWN } from "./claude"
import { DEVICE_GROUPS, kindOf, outdoorOnly, type DeviceKind } from "./entities"
import { language, t } from "./i18n"
import { addThing, apartment, devices, doc, library, ui } from "./store"
import { frameOf, topView } from "./topview"
import VacuumMenu from "./VacuumMenu.vue"

const THING_ICONS: Record<string, string> = {
  suv: "i-lucide-car", sedan: "i-lucide-car", wallbox: "i-lucide-plug", station: "i-lucide-cloud-sun", heatPump: "i-lucide-fan", powerBox: "i-lucide-zap", water: "i-lucide-droplet", septic: "i-lucide-cylinder", inverter: "i-lucide-cpu", battery: "i-lucide-battery-charging", panels: "i-lucide-solar-panel",
}
const open = ref<string | null>(null)
const charted = computed(() => Object.keys(doc.house!.vacuum?.maps ?? {}).length > 0)
const groups = computed(() => !apartment.value ? DEVICE_GROUPS : DEVICE_GROUPS.filter(({ id }) => !["gates", "cars", "heating"].includes(id)).map((one) => ({
  ...one, kinds: one.kinds?.filter((kind) => !outdoorOnly(kind)), things: one.things?.filter((id) => id !== "panels" && !OUTDOOR.includes(id as DeviceId)),
})))
const group = computed(() => groups.value.find(({ id }) => id === open.value))
const nameOf = (id: string) => library.value[id]?.name[language.value] ?? library.value[id]?.name.en ?? id
const models = computed(() => Object.entries(library.value).filter(([, item]) => item.device && item.device === open.value).map(([id, item]) => ({ id, item })))
const standing = (kind: DeviceKind) => (["camera", "sensor", "other"].includes(kind) ? undefined : doc.house!.buttons?.find((one) => !one.lamp && kindOf(one) === kind))
const placing = computed(() => (ui.device ? t(`button.${ui.device}`) : ui.dragging ? nameOf(ui.dragging) : ""))
function enter(id: string) {
  if (id === "other") place("other")
  else open.value = id
}
function place(kind: DeviceKind) {
  const old = standing(kind)
  ui.device = old ? "" : kind
  ui.selected = old ? { type: "button", id: old.id } : null
  if (old) ui.level = old.level
}
const ready = computed(() => !!doc.house!.levels[0]!.rooms.length && doc.house!.levels[0]!.openings.some(({ kind }) => kind === "entry"))
const stands = (id: string) => (id === "panels" ? !!doc.house!.panels?.length : devices.value.includes(id as DeviceId))
function show(id: string) {
  if (id === "panels") {
    ui.tool = "roof"
    ui.roof.panels = true
    if (doc.house!.roofs?.length && !doc.house!.roofs.some(({ level }) => level === ui.level)) ui.level = doc.house!.roofs[0]!.level
  } else if (!ready.value) ui.notice = t("canvas.needsEntry")
  else addThing(id as DeviceId)
}
function back() {
  if (!placing.value) open.value = null
  ui.device = ui.dragging = ""
  ui.selected = null
}
</script>

<template>
  <div v-if="placing || ui.selected" class="panel flex items-center gap-2 p-2 text-sm">
    <span v-if="placing" class="pl-2">{{ placing }}</span>
    <UButton :icon="placing ? 'i-lucide-x' : 'i-lucide-plus'" size="sm" color="neutral" variant="soft" data-devices :label="t(placing ? 'device.cancel' : 'device.more')" @click="back()" />
  </div>
  <div v-else class="panel flex max-h-full w-64 flex-col gap-3 overflow-y-auto p-3">
    <VacuumMenu v-if="ui.mapping" @back="ui.mapping = false" />
    <template v-else-if="!group">
      <h2>{{ t("device.title") }}</h2>
      <div class="grid grid-cols-2 gap-1">
        <button v-for="one in groups" :key="one.id" type="button" class="tool" :data-group="one.id" @click="enter(one.id)"><UIcon :name="one.icon" class="size-5" />{{ t(`device.${one.id}`) }}</button>
      </div>
      <UButton block size="sm" color="neutral" variant="soft" icon="i-lucide-sparkles" :label="t('claude.item')" data-design @click="ui.claude = { kind: 'item' }" />
    </template>
    <template v-else>
      <h2 class="flex items-center gap-1"><UButton icon="i-lucide-chevron-left" size="sm" color="neutral" variant="ghost" data-back :aria-label="t('device.back')" :title="t('device.back')" @click="open = null" />{{ t(`device.${group.id}`) }}</h2>
      <div class="grid grid-cols-2 gap-1">
        <button v-for="one in group.kinds" :key="one" type="button" class="tool" :data-device="one" @click="place(one)"><UIcon :name="KIND_ICONS[one]" class="size-5" />{{ t(`button.${one}`) }}<small v-if="standing(one)" class="text-emerald-300">{{ t("device.standing") }}</small></button>
        <button v-for="one in group.things" :key="one" type="button" class="tool" :data-standing="one" @click="show(one)"><UIcon :name="THING_ICONS[one]!" class="size-5" />{{ t(`thing.${one}`) }}<small v-if="stands(one)" class="text-emerald-300">{{ t("device.standing") }}</small></button>
        <button v-if="group.id === 'home'" type="button" class="tool" data-robot @click="ui.mapping = true"><UIcon name="i-lucide-disc-3" class="size-5" />{{ t("vacuum.title") }}<small v-if="doc.house!.vacuum" :class="charted ? 'text-emerald-300' : 'text-amber-300'">{{ t(charted ? "device.standing" : "vacuum.noMap") }}</small></button>
        <div v-for="{ id, item } in models" :key="id" class="relative">
          <button type="button" class="tool w-full" :data-model="id" @click="ui.dragging = id"><svg :viewBox="frameOf(item).join(' ')" class="h-10 w-16" v-html="topView(item)" />{{ nameOf(id) }}</button>
          <UButton v-if="id.startsWith(OWN)" icon="i-lucide-ellipsis" size="xs" color="neutral" variant="soft" class="absolute right-0 top-0" :aria-label="t('claude.own')" :title="t('claude.own')" :data-own="id" @click="ui.claude = { kind: 'own', id }" />
        </div>
      </div>
    </template>
  </div>
</template>

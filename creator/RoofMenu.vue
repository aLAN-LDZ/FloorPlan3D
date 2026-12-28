<script setup lang="ts">
import type { RoofArea } from "../src/utils/house-scene/house/format"
import { t } from "./i18n"
import RoofColors from "./RoofColors.vue"
import { commit, doc, ui } from "./store"

const SLOPES: RoofArea["slopes"][] = [0, 1, 2, 4]
function choose(slopes: RoofArea["slopes"]) {
  ui.roof.panels = false
  ui.roof.slopes = slopes
}
function removeOwn() {
  const house = doc.house!
  for (const key of ["roof", "flats", "solar", "chimney"] as const) delete house[key]
  commit()
}
</script>

<template>
  <div class="panel w-60 space-y-3 p-4">
    <h2>{{ t("tool.roof") }}</h2>
    <template v-if="!doc.extra.auto && (doc.house!.roof || doc.house!.flats?.length)">
      <p class="small">{{ t("roof.own") }}</p>
      <UButton block color="error" variant="soft" icon="i-lucide-trash-2" :label="t('roof.removeOwn')" data-own-roof @click="removeOwn" />
    </template>
    <template v-else>
      <div class="grid gap-1"><button v-for="one in SLOPES" :key="one" type="button" class="choice" :aria-pressed="!ui.roof.panels && ui.roof.slopes === one" :data-slopes="one" @click="choose(one)">{{ t(`roof.slopes${one}`) }}</button></div>
      <button type="button" class="choice flex w-full items-center gap-2" :aria-pressed="ui.roof.panels" data-panels @click="ui.roof.panels = true; ui.selected = null"><UIcon name="i-lucide-solar-panel" class="size-4" />{{ t("panels.title") }}</button>
      <p v-if="ui.roof.panels" class="small">{{ t(doc.house!.roofs?.length ? "panels.how" : "panels.noRoof") }}</p>
      <RoofColors v-if="!ui.roof.panels" :model-value="ui.roof.color" @update:model-value="(value) => ui.roof.color = value" />
      <p v-if="!ui.roof.panels" class="small">{{ t("roof.how") }}</p>
    </template>
  </div>
</template>

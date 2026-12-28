<script setup lang="ts">
import type { KitchenSpec } from "../src/utils/house-scene/house/format"
import { t } from "./i18n"
import { ui } from "./store"

const KINDS: { id: KitchenSpec["kind"]; icon: string }[] = [{ id: "counter", icon: "i-lucide-cooking-pot" }, { id: "island", icon: "i-lucide-table-2" }, { id: "tall", icon: "i-lucide-refrigerator" }]
function choose(kind: KitchenSpec["kind"]) {
  ui.kitchen.kind = kind
  ui.selected = null
}
</script>

<template>
  <div class="panel w-60 space-y-2 p-2">
    <div class="grid gap-1">
      <button v-for="one in KINDS" :key="one.id" type="button" class="choice flex items-center gap-2" :aria-pressed="ui.kitchen.kind === one.id" :data-kitchen="one.id" @click="choose(one.id)"><UIcon :name="one.icon" class="size-4" />{{ t(`kitchen.${one.id}`) }}</button>
    </div>
    <p class="small px-1">{{ t("kitchen.how") }}</p>
  </div>
</template>

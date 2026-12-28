<script setup lang="ts">
import { t } from "./i18n"
import { ui } from "./store"

const WAYS = [{ id: "x", icon: "i-lucide-separator-vertical" }, { id: "z", icon: "i-lucide-separator-horizontal" }] as const
</script>

<template>
  <div class="panel w-60 space-y-2 p-2">
    <div class="grid gap-1">
      <button v-for="one in WAYS" :key="one.id" type="button" class="choice flex items-center gap-2" :aria-pressed="ui.split === one.id" :data-split="one.id" @click="ui.split = one.id"><UIcon :name="one.icon" class="size-4" />{{ t(`split.${one.id}`) }}</button>
    </div>
    <p class="small px-1">{{ t("split.how") }}</p>
  </div>
</template>

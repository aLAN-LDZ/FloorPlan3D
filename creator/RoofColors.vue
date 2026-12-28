<script setup lang="ts">
import { t } from "./i18n"
import { COLORS } from "./store"

defineProps<{ modelValue: string }>()
const emit = defineEmits<{ "update:modelValue": [value: string] }>()
</script>

<template>
  <fieldset class="space-y-1">
    <legend class="text-xs text-gray-300">{{ t("field.color") }}</legend>
    <div class="flex flex-wrap items-center gap-1.5">
      <button v-for="one in COLORS" :key="one" type="button" class="swatch" :style="{ background: one }" :aria-pressed="modelValue === one" :aria-label="t(`color.${one.slice(1)}`)" :title="t(`color.${one.slice(1)}`)" :data-color="one" @click="emit('update:modelValue', one)" />
      <input type="color" class="swatch" :value="modelValue" :aria-label="t('color.own')" :title="t('color.own')" @change="emit('update:modelValue', ($event.target as HTMLInputElement).value)">
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import EntityPicker from "./EntityPicker.vue"
import { setValue, valueOf, type Field } from "./entities"
import { t } from "./i18n"
import { commit } from "./store"

defineProps<{ fields: Field[] }>()
const nameOf = (one: Field) => t(`entity.${one.name ?? one.key}`)
function put(key: string, value: unknown) {
  setValue(key, value)
  commit()
}
</script>

<template>
  <template v-for="one in fields" :key="one.key">
    <label v-if="one.kind === 'check'" class="flex! flex-row! items-center gap-2"><input type="checkbox" class="w-auto!" :checked="!!valueOf(one.key)" @change="put(one.key, ($event.target as HTMLInputElement).checked)">{{ nameOf(one) }}</label>
    <label v-else-if="one.kind === 'text'">{{ nameOf(one) }}<input :value="valueOf(one.key) ?? ''" @change="put(one.key, ($event.target as HTMLInputElement).value.trim())"></label>
    <EntityPicker v-else :label="nameOf(one)" :domains="one.domains!" :one="one.kind !== 'many'" :order="one.kind === 'many'" :data-field="one.key" :model-value="[valueOf(one.key) ?? []].flat()" @update:model-value="(ids) => put(one.key, one.kind === 'many' ? ids : ids[0])" />
  </template>
</template>

<script setup lang="ts">
const props = defineProps<{ label: string; modelValue: number; min: number; max: number }>()
const emit = defineEmits<{ "update:modelValue": [value: number] }>()
function change(event: Event) {
  const field = event.target as HTMLInputElement
  const value = Number(field.value)
  const next = field.value === "" || !Number.isFinite(value) ? props.modelValue : Math.min(props.max, Math.max(props.min, value))
  field.value = String(Math.round(next * 10) / 10)
  if (next !== props.modelValue) emit("update:modelValue", next)
}
</script>

<template>
  <label>{{ label }}<input type="number" :min="min" :max="max" :value="Math.round(modelValue * 10) / 10" @change="change" @keydown.enter="($event.target as HTMLInputElement).blur()"></label>
</template>

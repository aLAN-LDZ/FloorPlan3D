<script setup lang="ts">
import { computed, ref } from "vue"
import { host } from "./host"
import { t } from "./i18n"

const props = defineProps<{ modelValue: string[]; label: string; domains: string[]; extra?: { id: string; name: string }[]; one?: boolean; order?: boolean }>()
const emit = defineEmits<{ "update:modelValue": [ids: string[]] }>()
const text = ref("")
const open = ref(false)
const all = ref<{ id: string; name: string }[]>([])
const known = (id: string) => props.domains.includes(id.split(".")[0]!)
function show() {
  all.value = [...props.extra ?? [], ...(host?.entities() ?? []).filter(({ id }) => known(id)).sort((a, b) => a.name.localeCompare(b.name))]
  open.value = true
}
show()
open.value = false
const plain = (one: string) => one.toLowerCase().replaceAll("ł", "l").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
const found = computed(() => {
  const words = plain(text.value).split(/\s+/).filter(Boolean)
  return all.value.filter(({ id, name }) => !props.modelValue.includes(id) && words.every((word) => plain(`${name} ${id}`).includes(word))).slice(0, 40)
})
const nameOf = (id: string) => [...props.extra ?? [], ...all.value].find((one) => one.id === id)?.name ?? id
function add(id: string) {
  text.value = ""
  open.value = false
  if (!props.modelValue.includes(id)) emit("update:modelValue", props.one ? [id] : [...props.modelValue, id])
}
function up(at: number) {
  const ids = [...props.modelValue]
  ;[ids[at - 1], ids[at]] = [ids[at]!, ids[at - 1]!]
  emit("update:modelValue", ids)
}
function enter() {
  const typed = text.value.trim()
  if (/^[a-z_]+\.[a-z0-9_]+$/.test(typed) && known(typed)) add(typed)
  else if (found.value[0] && typed) add(found.value[0].id)
}
</script>

<template>
  <div class="space-y-2" @focusout="(event) => { if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node)) open = false }">
    <p v-if="one && modelValue.length" class="small">{{ label }}</p>
    <ul v-if="modelValue.length" class="space-y-1">
      <li v-for="(id, at) in modelValue" :key="id" :data-entity="id" class="flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1 text-sm text-white" :title="id">
        <span class="min-w-0 flex-1 truncate">{{ nameOf(id) }}</span>
        <UButton v-if="order && at" icon="i-lucide-chevron-up" size="xs" color="neutral" variant="ghost" :aria-label="`${t('item.up')}: ${nameOf(id)}`" :title="t('item.up')" @click="up(at)" />
        <UButton icon="i-lucide-x" size="xs" color="neutral" variant="ghost" :aria-label="`${t('action.delete')}: ${nameOf(id)}`" @click="emit('update:modelValue', modelValue.filter((one) => one !== id))" />
      </li>
    </ul>
    <label v-if="!one || !modelValue.length">{{ label }}<input v-model="text" type="search" autocomplete="off" :placeholder="host ? t('item.search') : 'switch.…'" @focus="show" @input="open = true" @keydown.enter.prevent="enter" @keydown.esc.stop="open = false"></label>
    <ul v-if="open && found.length" @mousedown.prevent class="max-h-52 overflow-y-auto rounded-lg border border-white/15 bg-gray-950">
      <li v-for="one in found" :key="one.id"><button type="button" :data-pick="one.id" class="block w-full cursor-pointer px-2 py-1.5 text-left hover:bg-white/10 focus-visible:bg-white/10" @click="add(one.id)"><span class="block truncate text-sm text-white">{{ one.name }}</span><span class="block truncate text-xs text-gray-400">{{ one.id }}</span></button></li>
    </ul>
    <p v-else-if="open && text && host" class="small">{{ t("item.none") }}</p>
  </div>
</template>

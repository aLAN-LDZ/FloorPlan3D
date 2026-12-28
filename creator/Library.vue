<script setup lang="ts">
import { computed, ref } from "vue"
import { OWN } from "./claude"
import { language, t } from "./i18n"
import { doc, library, ui } from "./store"
import { frameOf, topView } from "./topview"

const category = ref("all")
const search = ref("")
const all = computed(() => Object.entries(library.value).filter(([, item]) => !item.device).map(([id, item]) => ({ id, item, name: item.name[language.value] ?? item.name.en })))
const categories = computed(() => ["all", ...(all.value.some(({ id }) => id.startsWith(OWN)) ? ["own"] : []), ...new Set(all.value.map(({ item }) => item.category))])
const shown = computed(() => all.value.filter(({ id, item, name }) => (category.value === "all" || (category.value === "own" && id.startsWith(OWN)) || item.category === category.value) && name.toLowerCase().includes(search.value.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, language.value)))
const frame = (item: (typeof all.value)[number]["item"]) => { const [x, z, w, d] = frameOf(item); const side = Math.max(w, d) * 1.1; return `${x + w / 2 - side / 2} ${z + d / 2 - side / 2} ${side} ${side}` }
function start(event: DragEvent, id: string) {
  ui.dragging = id
  event.dataTransfer!.effectAllowed = "copy"
  event.dataTransfer!.setData("text/plain", id)
}
</script>

<template>
  <div class="panel flex max-h-full w-64 flex-col gap-3 p-3">
    <UButton block icon="i-lucide-sparkles" :disabled="!doc.house?.levels.some(({ rooms }) => rooms.length)" :label="t('claude.furnish')" data-furnish @click="ui.claude = { kind: 'furnish' }" />
    <UButton block size="sm" color="neutral" variant="soft" icon="i-lucide-pencil-ruler" :label="t('claude.item')" data-design @click="ui.claude = { kind: 'item' }" />
    <select v-model="category" :aria-label="t('field.kind')"><option v-for="one in categories" :key="one" :value="one">{{ t(`category.${one}`) }}</option></select>
    <input v-model="search" type="search" placeholder="…" :aria-label="t('field.name')">
    <ul class="grid grid-cols-2 gap-2 overflow-y-auto">
      <li v-for="{ id, item, name } in shown" :key="id" draggable="true" class="relative cursor-grab rounded-xl bg-white/5 p-2 text-center text-xs hover:bg-white/10" :data-item="id" :title="`${name}, ${item.size.join(' × ')} cm`" @dragstart="start($event, id)" @dragend="ui.dragging = ''">
        <svg :viewBox="frame(item)" class="pointer-events-none mx-auto h-16 w-16" v-html="topView(item)" />
        <span class="line-clamp-2">{{ name }}</span>
        <UButton v-if="id.startsWith(OWN)" icon="i-lucide-ellipsis" size="xs" color="neutral" variant="soft" class="absolute right-1 top-1" :aria-label="t('claude.own')" :title="t('claude.own')" :data-own="id" @click="ui.claude = { kind: 'own', id }" />
      </li>
    </ul>
  </div>
</template>

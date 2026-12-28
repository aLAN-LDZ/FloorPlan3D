<script setup lang="ts">
import { computed, ref } from "vue"
import type { PersonSpec } from "../src/utils/house-scene/house/format"
import { GROWN, MOST_PEOPLE, peopleOf } from "../src/utils/house-scene/house/people"
import { faceOf } from "../src/utils/faces"
import EntityFields from "./EntityFields.vue"
import { personFields, setValue, valueOf } from "./entities"
import { faceFromFile } from "./faces"
import { t } from "./i18n"
import { listPeople } from "./people"
import NumberField from "./NumberField.vue"
import { commit, doc, ui } from "./store"

const SKIN = ["#f0c9a8", "#e0b08e", "#d8a582", "#c98f6e", "#a56a48", "#7a4a30", "#4f2f20"]
const HAIR = ["#17120f", "#35241a", "#4a2a1a", "#6b4a30", "#a5713c", "#d9b36a", "#a2452a", "#9a9a9a", "#e6e2da"]
const TOPS = ["#3b6ea5", "#8c3b4a", "#4b6b55", "#d9902f", "#6a5a9c", "#2f7f86"]
const people = computed(() => peopleOf(doc.house!))
const person = computed(() => people.value.find(({ id }) => id === ui.person))
const nameOf = (one: PersonSpec) => one.name || valueOf(`household.${one.id}_name`) || t("people.number", { number: people.value.indexOf(one) + 1 })
const list = () => listPeople(doc.house!)
function put<K extends keyof PersonSpec>(key: K, value: PersonSpec[K] | undefined) {
  const one = list().find(({ id }) => id === ui.person)
  if (!one) return
  if (value === undefined || value === false || value === "") delete one[key]
  else one[key] = value
  commit()
}
function add(kid: boolean) {
  const all = list()
  let i = 1
  while (all.some(({ id }) => id === `person_${i}`)) i++
  all.push({ id: `person_${i}`, age: kid ? 8 : 35, figure: i % 2 ? "broad" : "slim", skin: SKIN[2]!, hair: HAIR[(i + 1) % 5]!, style: i % 2 ? "short" : "long", top: TOPS[i % TOPS.length]! })
  ui.person = `person_${i}`
  commit()
}
function remove() {
  const id = ui.person
  doc.house!.people = list().filter((one) => one.id !== id)
  for (const end of ["", "_name", "_battery"]) setValue(`household.${id}${end}`, undefined)
  ui.person = ""
  commit()
}
const picker = ref<HTMLInputElement | null>(null)
async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""
  if (!file) return
  const found = await faceFromFile(file, false)
  if ("face" in found) put("face", found.face)
  else ui.notice = t(`face.${found.fault}`)
}
const text = (event: Event) => (event.target as HTMLInputElement).value.trim()
</script>

<template>
  <div class="panel max-h-full w-72 space-y-3 overflow-y-auto p-4" data-people>
    <h2>{{ t("people.title", { count: people.length }) }}</h2>
    <ul v-if="people.length" class="grid grid-cols-3 gap-1">
      <li v-for="one in people" :key="one.id"><button type="button" class="choice w-full text-center!" :aria-pressed="ui.person === one.id" :data-person="one.id" :title="nameOf(one)" @click="ui.person = ui.person === one.id ? '' : one.id"><img :src="faceOf(one)" alt="" class="mx-auto size-12"><span class="block truncate text-xs">{{ nameOf(one) }}</span></button></li>
    </ul>
    <p v-else class="small">{{ t("people.nobody") }}</p>
    <div class="grid grid-cols-2 gap-2">
      <UButton block size="sm" icon="i-lucide-plus" :disabled="people.length >= MOST_PEOPLE" :label="t('people.adult')" data-add="adult" @click="add(false)" />
      <UButton block size="sm" icon="i-lucide-plus" :disabled="people.length >= MOST_PEOPLE" :label="t('people.child')" data-add="child" @click="add(true)" />
    </div>
    <p v-if="!person" class="small">{{ t("people.lead") }}</p>
    <template v-if="person">
      <div class="space-y-3 border-t border-white/10 pt-3" :key="person.id">
        <label>{{ t("people.name") }}<input :value="person.name ?? valueOf(`household.${person.id}_name`) ?? ''" maxlength="40" data-name @change="put('name', text($event))"></label>
        <div class="flex items-center gap-3">
          <img :src="faceOf(person)" alt="" class="size-20" data-face>
          <div class="flex-1 space-y-1">
            <input ref="picker" type="file" accept="image/*" class="hidden" data-face-file @change="upload">
            <UButton block size="xs" icon="i-lucide-sparkles" :label="t('face.ai')" data-face-ai @click="ui.facing = person.id" />
            <UButton block size="xs" color="neutral" variant="soft" icon="i-lucide-upload" :label="t('face.upload')" @click="picker?.click()" />
            <UButton v-if="person.face" block size="xs" color="neutral" variant="soft" icon="i-lucide-pencil" :label="t('face.drawn')" data-face-drawn @click="put('face', undefined)" />
          </div>
        </div>
        <p v-if="!person.face" class="small">{{ t("face.drawnHint") }}</p>
        <div class="grid grid-cols-2 gap-2">
          <NumberField :label="t('people.age')" :model-value="person.age" :min="2" :max="110" data-age @update:model-value="(value) => put('age', value)" />
          <label>{{ t("people.figure") }}<select :value="person.figure" data-figure @change="put('figure', text($event) as PersonSpec['figure'])"><option v-for="one in (['broad', 'slim'] as const)" :key="one" :value="one">{{ t(`people.${one}`) }}</option></select></label>
        </div>
        <p class="small">{{ t(person.age >= GROWN ? "people.works" : "people.plays") }}</p>
        <label>{{ t("people.hairstyle") }}<select :value="person.style" data-style @change="put('style', text($event) as PersonSpec['style'])"><option v-for="one in (['short', 'long', 'bald'] as const)" :key="one" :value="one">{{ t(`people.${one}`) }}</option></select></label>
        <div v-for="[key, colors] in ([['skin', SKIN], ['hair', HAIR]] as const)" :key="key" class="space-y-1">
          <p class="text-xs text-gray-300">{{ t(`people.${key}`) }}</p>
          <div class="flex flex-wrap items-center gap-1.5">
            <button v-for="one in colors" :key="one" type="button" class="size-6 cursor-pointer rounded-full border-2" :class="person[key] === one ? 'border-amber-400' : 'border-white/20'" :style="{ background: one }" :aria-label="`${t(`people.${key}`)} ${one}`" :aria-pressed="person[key] === one" :data-color="`${key}:${one}`" @click="put(key, one)" />
            <input type="color" class="h-6 w-8 cursor-pointer" :value="person[key]" :aria-label="t(`people.${key}`)" @change="put(key, text($event))">
          </div>
        </div>
        <label v-if="person.age >= 14" class="flex! flex-row! items-center gap-2"><input type="checkbox" class="w-auto!" :checked="!!person.beard" data-beard @change="put('beard', ($event.target as HTMLInputElement).checked)">{{ t("people.beard") }}</label>
        <div v-for="key in (['top', 'pants'] as const)" :key="key" class="flex items-center gap-2 text-xs text-gray-300">
          <span class="flex-1">{{ t(`people.${key}`) }}</span>
          <input type="color" class="h-6 w-10 cursor-pointer" :value="person[key] ?? '#8c9096'" :aria-label="t(`people.${key}`)" :data-wear="key" @change="put(key, text($event))">
          <UButton v-if="person[key]" size="xs" color="neutral" variant="soft" :label="t('people.season')" @click="put(key, undefined)" />
          <span v-else class="text-gray-400">{{ t("people.season") }}</span>
        </div>
        <EntityFields :key="person.id" :fields="personFields(person.id)" />
        <p class="small">{{ t("people.shown") }}</p>
        <UButton block color="error" variant="soft" icon="i-lucide-trash-2" :label="t('people.remove')" data-remove @click="remove" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import { peopleOf } from "../src/utils/house-scene/house/people"
import { faceFromFile, facePrompt, svgFrom } from "./faces"
import { t } from "./i18n"
import { listPeople } from "./people"
import { commit, doc, ui } from "./store"

const box = ref<HTMLElement | null>(null)
const person = computed(() => peopleOf(doc.house!).find(({ id }) => id === ui.facing))
const [wish, pasted, fault, fromFile, copied, manual, grid] = [ref(""), ref(""), ref(""), ref(""), ref(false), ref(""), ref(true)]
const LINKS = [["ChatGPT", "https://chatgpt.com/"], ["Gemini", "https://gemini.google.com/app"], ["Claude", "https://claude.ai/new"]] as const
async function copy() {
  const text = facePrompt(person.value!, wish.value)
  manual.value = ""
  try { await navigator.clipboard.writeText(text) } catch {
    const area = Object.assign(document.createElement("textarea"), { value: text, readOnly: true })
    box.value!.append(area)
    area.select()
    const done = document.execCommand("copy")
    area.remove()
    if (!done) { manual.value = text; return }
  }
  copied.value = true
}
let last: File | null = null
async function read(file: File | null) {
  if (!file) return
  last = file
  fault.value = pasted.value = fromFile.value = ""
  const found = await faceFromFile(file, grid.value)
  if ("face" in found) fromFile.value = found.face
  else fault.value = t(`face.${found.fault}`)
}
function pick(event: Event) {
  const input = event.target as HTMLInputElement
  void read(input.files?.[0] ?? null)
  input.value = ""
}
function paste(event: ClipboardEvent) {
  const file = [...event.clipboardData?.files ?? []].find(({ type }) => type.startsWith("image/"))
  if (!file) return
  event.preventDefault()
  void read(file)
}
const face = computed(() => fromFile.value || (pasted.value ? svgFrom(pasted.value) : null))
function apply() {
  const house = doc.house!
  if (!face.value || !person.value) return
  listPeople(house).find(({ id }) => id === ui.facing)!.face = face.value
  commit()
  ui.facing = ""
}
onMounted(() => box.value?.focus())
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-4" @keydown.stop @keydown.esc="ui.facing = ''" @paste="paste">
    <section v-if="person" ref="box" role="dialog" aria-modal="true" :aria-label="t('face.ai')" tabindex="-1" data-face-dialog class="panel w-full max-w-xl space-y-4 p-5 outline-none">
      <div class="flex items-center gap-2"><h2 class="flex-1">{{ t("face.ai") }}</h2><UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" :aria-label="t('app.close')" @click="ui.facing = ''" /></div>
      <p class="small">{{ t("face.lead") }}</p>
      <label>{{ t("face.wish") }}<input v-model="wish" :placeholder="t('face.wishHint')" data-wish @input="copied = false"></label>
      <div class="flex flex-wrap items-center gap-2">
        <UButton :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'" :label="t(copied ? 'claude.copied' : 'claude.copy')" data-copy @click="copy" />
        <span class="text-xs text-gray-300">{{ t("face.open") }}</span>
        <UButton v-for="[name, to] in LINKS" :key="name" size="sm" color="neutral" variant="soft" :to="to" target="_blank" rel="noopener" :label="name" />
      </div>
      <label v-if="manual">{{ t("claude.manual") }}<textarea readonly rows="4" :value="manual" class="area font-mono" /></label>
      <label>{{ t("face.file") }}<input type="file" accept="image/*" data-file @change="pick"></label>
      <label class="flex! flex-row! items-center gap-2"><input v-model="grid" type="checkbox" class="w-auto!" data-grid @change="read(last)">{{ t("face.grid") }}</label>
      <label>{{ t("face.svg") }}<textarea v-model="pasted" rows="3" spellcheck="false" class="area font-mono" data-svg @input="fromFile = fault = ''" /></label>
      <p v-if="fault || (pasted && !face)" class="text-sm text-red-400" role="alert">{{ fault || t("face.unread") }}</p>
      <div v-if="face" class="flex items-center gap-4"><img :src="face" alt="" class="size-28" data-result><img :src="face" alt="" class="size-14"><p class="small">{{ t("face.check") }}</p></div>
      <div class="flex justify-end gap-2">
        <UButton color="neutral" variant="ghost" :label="t('action.cancel')" @click="ui.facing = ''" />
        <UButton :disabled="!face" :label="t('face.apply')" data-apply @click="apply" />
      </div>
    </section>
  </div>
</template>

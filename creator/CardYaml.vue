<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import { t } from "./i18n"
import { doc } from "./store"

const emit = defineEmits<{ close: [] }>()
const area = ref<HTMLTextAreaElement | null>(null)
const copied = ref(false)
const box = ref<HTMLElement | null>(null)
const yaml = computed(() => `views:
  - title: ${JSON.stringify(doc.house?.name || t("card.view"))}
    type: panel
    cards:
      - type: custom:floorplan3d-card
`)
async function copy() {
  copied.value = false
  try {
    await navigator.clipboard.writeText(yaml.value)
    copied.value = true
  } catch {
    area.value!.select()
    copied.value = document.execCommand("copy")
  }
}
onMounted(() => box.value?.focus())
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-4" @click.self="emit('close')" @keydown.esc="emit('close')">
    <section ref="box" role="dialog" aria-modal="true" :aria-label="t('card.title')" tabindex="-1" data-card-yaml class="panel w-full max-w-lg space-y-4 p-5 outline-none">
      <div class="flex items-center gap-2"><h2 class="flex-1">{{ t("card.title") }}</h2><UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" :aria-label="t('app.close')" @click="emit('close')" /></div>
      <ol class="list-decimal space-y-1 pl-5 text-sm text-gray-300"><li v-for="one in 4" :key="one">{{ t(`card.step${one}`) }}</li></ol>
      <textarea ref="area" readonly rows="5" spellcheck="false" :value="yaml" :aria-label="t('card.yaml')" class="block w-full resize-none rounded-lg border border-white/15 bg-gray-950 p-3 font-mono text-sm text-white" @focus="area!.select()" />
      <UButton block size="lg" :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'" :label="t(copied ? 'card.copied' : 'card.copy')" @click="copy()" />
      <p class="small">{{ t("card.warning") }}</p>
    </section>
  </div>
</template>

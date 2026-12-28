<script setup lang="ts">
import { t } from "./i18n"
import { type Build, ui } from "./store"

defineProps<{ bare: boolean }>()
const emit = defineEmits<{ copy: [] }>()
const PARTS: { id: Build; icon: string }[] = [{ id: "wall", icon: "i-lucide-brick-wall" }, { id: "girder", icon: "i-lucide-rectangle-horizontal" }, { id: "beam", icon: "i-lucide-align-justify" }, { id: "post", icon: "i-lucide-square" }, { id: "deck", icon: "i-lucide-fence" }]
const WIDTHS = { wall: [44, 24, 12], girder: [44, 24, 12], beam: [5, 10, 15], post: [5, 10, 20] }
function choose(part: Build) {
  ui.build.part = part
  ui.selected = null
}
</script>

<template>
  <div class="panel w-56 space-y-2 p-2">
    <div class="grid gap-1">
      <button v-for="one in PARTS" :key="one.id" type="button" class="choice flex items-center gap-2" :aria-pressed="ui.build.part === one.id" :data-build="one.id" @click="choose(one.id)"><UIcon :name="one.icon" class="size-4" />{{ t(`build.${one.id}`) }}</button>
    </div>
    <div v-if="ui.build.part !== 'deck'" role="group" :aria-label="t('field.thick')" class="flex gap-1 border-t border-white/10 pt-2">
      <button v-for="one in WIDTHS[ui.build.part]" :key="one" type="button" class="choice px-2!" :aria-pressed="ui.build.thick[ui.build.part] === one" :data-thick="one" @click="ui.build.thick[ui.build.part] = one">{{ one }} cm</button>
    </div>
    <UButton v-if="bare && ui.build.part === 'wall'" block color="neutral" variant="soft" icon="i-lucide-copy" :label="t('level.copy')" data-copy-outline @click="emit('copy')" />
  </div>
</template>

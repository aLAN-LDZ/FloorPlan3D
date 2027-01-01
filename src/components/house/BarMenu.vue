<script setup lang="ts">
import { inject, onBeforeUnmount, ref, watch, type Ref } from "vue"

const props = defineProps<{ id: string; label: string; icon: string; active?: boolean; loading?: boolean; home?: boolean }>()
const UNUSED_MS = 8000
const HOME = "tools"
const WAIT = "i-lucide-loader-circle"
const openMenu = inject<Ref<string | null>>("openMenu", ref(null))
const open = computed(() => openMenu.value === props.id)
const face = computed(() => (open.value ? "i-lucide-x" : props.loading ? WAIT : props.icon))
let timer: ReturnType<typeof setTimeout> | undefined
function keep() {
  clearTimeout(timer)
  if (open.value && !props.home) timer = setTimeout(close, UNUSED_MS)
}
function close() {
  clearTimeout(timer)
  if (open.value) openMenu.value = HOME
}
function toggle() {
  if (!open.value) openMenu.value = props.id
  else if (props.home) openMenu.value = null
  else close()
}
watch(open, keep)
onBeforeUnmount(close)
</script>

<template>
  <div
    role="group" :aria-label="label" :data-menu="id" class="glass flex w-fit flex-col p-1 transition-[border-radius] duration-350 motion-reduce:transition-none" :class="open ? 'rounded-2xl' : 'rounded-[1.375rem]'"
    @pointerdown="keep" @pointermove="keep" @focusin="keep" @click="keep"
  >
    <UButton
      square data-menu-toggle :color="active && !open ? 'primary' : 'neutral'" :variant="active && !open ? 'solid' : 'ghost'" class="transition-[background-color,border-radius,color] duration-300" :class="open ? 'rounded-xl' : 'rounded-full'"
      :aria-label="open ? `Zwiń: ${label}` : label" :title="open ? 'Zwiń' : label" :aria-expanded="open" @click="toggle"
    >
      <Transition
        mode="out-in" enter-active-class="transition duration-200 ease-out motion-reduce:transition-none" leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
        enter-from-class="opacity-0 -rotate-90 scale-50" leave-to-class="opacity-0 rotate-90 scale-50"
      >
        <UIcon :key="face" :name="face" class="size-5 shrink-0" :class="face === WAIT && 'animate-spin'" />
      </Transition>
    </UButton>
    <Transition
      enter-active-class="transition-[grid-template-rows,opacity] duration-350 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none" leave-active-class="pointer-events-none transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none"
      enter-from-class="grid-rows-[0fr] opacity-0" enter-to-class="grid-rows-[1fr]" leave-from-class="grid-rows-[1fr]" leave-to-class="grid-rows-[0fr] opacity-0"
    >
      <div v-if="open" class="grid">
        <div class="min-h-0 overflow-hidden"><div class="mt-1 flex flex-col gap-1 border-t border-white/25 pt-1"><slot /></div></div>
      </div>
    </Transition>
  </div>
</template>

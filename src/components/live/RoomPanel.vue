<script setup lang="ts">
import type { RoomCommand } from "../../../card/types"
import type { RoomDevice } from "~/utils/house-scene"
import DeviceList from "./DeviceList.vue"

const props = defineProps<{
  id: string
  name: string
  about: string
  devices: RoomDevice[]
  rooms: { id: string; name: string; icon: string }[]
  plan: boolean
  switchable: boolean
  marked: { id: string; at: number } | null
}>()
const emit = defineEmits<{ leave: []; mode: []; turn: [by: 1 | -1]; tilt: []; open: [id: string]; toggle: [devices: RoomDevice[]]; act: [command: RoomCommand, guess?: Partial<RoomDevice>]; more: [id: string]; item: [device: RoomDevice] }>()

const thermo = computed(() => props.devices.find((one) => one.temperature))
const things = computed(() => props.devices.filter((one) => one.kind !== "sensor" && one.kind !== "item"))
const lights = computed(() => props.devices.filter((one) => one.kind === "light"))
const panel = ref<HTMLElement | null>(null)
defineExpose({ panel })
watch(() => props.id, () => panel.value?.scrollTo({ top: 0 }))
function showMarked() {
  const row = [...panel.value?.querySelectorAll<HTMLElement>("[data-device]") ?? []].find((one) => one.dataset.device === props.marked?.id)
  row?.scrollIntoView({ block: "center", behavior: "smooth" })
}
watch(() => props.marked, () => nextTick(showMarked))
onMounted(showMarked)
const icon = computed(() => props.rooms.find((one) => one.id === props.id)?.icon)
const headline = computed(() => {
  if (thermo.value) return thermo.value.available && thermo.value.current !== undefined ? `${thermo.value.current.toLocaleString("pl")}°C` : "–"
  if (lights.value.length) return lit.value ? "Świeci" : "Ciemno"
  return things.value.length ? `${things.value.filter((one) => one.on).length} z ${things.value.length}` : ""
})
const now = computed(() => {
  const on = lights.value.filter((one) => one.on).length
  const light = lights.value.length ? (on ? `Światła: ${on} z ${lights.value.length} włączone.` : "Światła zgaszone.") : ""
  return [`${props.about}.`, light].filter(Boolean).join(" ")
})
const lit = computed(() => lights.value.some((one) => one.on))
const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") emit("leave") }
onMounted(() => document.addEventListener("keydown", onKey))
onBeforeUnmount(() => document.removeEventListener("keydown", onKey))
</script>

<template>
  <section ref="panel" :aria-label="name" class="side-panel glass rounded-3xl p-5 text-gray-300 max-lg:max-h-[38dvh]">
    <nav aria-label="Pokoje" class="mb-4 flex items-start gap-1">
      <div class="flex flex-wrap gap-1">
        <UButton
          v-for="one in rooms" :key="one.id" :icon="one.icon" color="neutral" size="sm"
          :variant="one.id === id ? 'soft' : 'ghost'" :class="one.id === id && 'text-amber-400'"
          :aria-label="one.name" :title="one.name" :aria-pressed="one.id === id" @click="emit('open', one.id)"
        />
      </div>
      <UButton
        v-if="switchable" class="ml-auto" :icon="plan ? 'i-lucide-box' : 'i-lucide-map'" color="neutral" variant="ghost" size="sm"
        :aria-label="plan ? 'Wejdź do środka' : 'Pokaż na planie'" :title="plan ? 'Wejdź do środka' : 'Pokaż na planie'" @click="emit('mode')"
      />
      <UButton icon="i-lucide-x" :class="!switchable && 'ml-auto'" color="neutral" variant="ghost" size="sm" aria-label="Zamknij" @click="emit('leave')" />
    </nav>
    <div class="space-y-6">
      <div>
        <h2 class="flex items-center gap-2 text-sm font-medium text-gray-300">
          <UIcon v-if="icon" :name="icon" class="size-4 text-amber-400" />{{ name }}
          <span v-if="plan" role="group" aria-label="Skąd patrzeć" class="-my-1 ml-auto flex gap-1">
            <UButton icon="i-lucide-rotate-ccw" color="neutral" variant="soft" size="sm" aria-label="Obejdź pokój w lewo" title="Obejdź pokój w lewo" @click="emit('turn', -1)" />
            <UButton icon="i-lucide-rotate-cw" color="neutral" variant="soft" size="sm" aria-label="Obejdź pokój w prawo" title="Obejdź pokój w prawo" @click="emit('turn', 1)" />
            <UButton icon="i-lucide-video" color="neutral" variant="soft" size="sm" aria-label="Zmień kąt: zwykły, z góry, niżej" title="Zmień kąt" @click="emit('tilt')" />
          </span>
        </h2>
        <button
          v-if="thermo" type="button" class="mt-1 flex cursor-pointer items-center gap-2 rounded-xl text-5xl font-semibold text-white tabular-nums hover:text-amber-200"
          :aria-label="`${headline}. Otwórz ${thermo.kind === 'climate' ? 'termostat' : 'wykres temperatury'}`" @click="emit('more', thermo.id)"
        >
          {{ headline }}<UIcon name="i-lucide-chevron-right" class="size-6 text-gray-400" />
        </button>
        <p v-else-if="headline" class="mt-1 text-5xl font-semibold text-white tabular-nums">{{ headline }}</p>
        <p class="mt-1 text-sm">{{ now }}</p>
        <UButton
          v-if="lights.length" class="mt-4" block size="lg" icon="i-lucide-lightbulb" :color="lit ? 'primary' : 'neutral'" :variant="lit ? 'solid' : 'soft'"
          :aria-pressed="lit" :disabled="!lights.some((one) => one.available)" @click="emit('toggle', lights)"
        >
          {{ lit ? "Zgaś światło" : "Zapal światło" }}
        </UButton>
      </div>
      <DeviceList :devices="devices.filter((one) => one.kind !== 'sensor' || !one.temperature)" :marked="marked?.id" @toggle="emit('toggle', $event)" @act="(command, guess) => emit('act', command, guess)" @more="emit('more', $event)" @item="emit('item', $event)" />
      <p v-if="!devices.length" class="text-sm">Ten pokój nie ma jeszcze urządzeń. Dodaj je w kreatorze: FloorPlan3D w menu bocznym.</p>
    </div>
  </section>
</template>

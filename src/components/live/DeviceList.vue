<script setup lang="ts">
import type { RoomCommand } from "../../../card/types"
import type { RoomDevice } from "~/utils/house-scene"
import { ITEM_ICONS } from "~/utils/item-icons"

const props = defineProps<{ devices: RoomDevice[]; marked?: string }>()
const emit = defineEmits<{ toggle: [devices: RoomDevice[]]; act: [command: RoomCommand, guess?: Partial<RoomDevice>]; more: [id: string]; item: [device: RoomDevice] }>()
const things = computed(() => props.devices.filter((one) => one.kind !== "sensor"))
const sensors = computed(() => props.devices.filter((one) => one.kind === "sensor"))
const ICONS: Record<RoomDevice["kind"], string> = {
  light: "i-lucide-lightbulb", switch: "i-lucide-power", media: "i-lucide-tv", cover: "i-lucide-blinds", climate: "i-lucide-thermometer", run: "i-lucide-play", sensor: "i-lucide-activity", item: "i-lucide-box",
}
function note(one: RoomDevice) {
  if (one.kind === "item") return one.members?.some(({ kind }) => kind !== "sensor" && kind !== "run") ? (one.on ? "włączone" : "wyłączone") : one.members?.find(({ kind }) => kind === "sensor")?.value ?? ""
  if (!one.available) return "niedostępne"
  if (one.moving) return one.moving === "opening" ? "otwiera się" : "zamyka się"
  if (one.gate && one.kind === "switch") return one.on ? "otwarta" : "zamknięta"
  if (one.kind === "cover") return one.level === undefined ? (one.on ? "otwarte" : "zamknięte") : `otwarte w ${Math.round(one.level * 100)}%`
  if (one.kind === "climate") return one.current === undefined ? "" : `teraz ${one.current.toLocaleString("pl")}°C`
  if (one.kind === "run") return ""
  if (one.kind === "light" && one.on && one.level !== undefined) return `${Math.round(one.level * 100)}%`
  return one.on ? "włączone" : "wyłączone"
}
function warm(one: RoomDevice, by: number) {
  const target = Math.min(Math.max((one.target ?? 20) + by * (one.step ?? 0.5), one.min ?? 5), one.max ?? 35)
  emit("act", { ids: [one.id], do: "temperature", value: target }, { target })
}
function dim(one: RoomDevice, e: Event) {
  const level = Number((e.target as HTMLInputElement).value) / 100
  emit("act", { ids: [one.id], do: "brightness", value: level }, { on: true, level })
}
</script>

<template>
  <div class="space-y-6">
  <ul v-if="things.length" class="divide-y divide-white/10 border-t border-white/10">
    <li v-for="one in things" :key="one.id" :data-device="one.id" class="-mx-2 rounded-xl px-2 py-3 transition-colors duration-500" :class="marked === one.id && 'bg-amber-400/15'">
      <div class="flex items-center gap-3">
        <UIcon :name="one.gate ? 'i-lucide-warehouse' : one.tree ? 'i-lucide-tree-pine' : one.icon ? ITEM_ICONS[one.icon] : ICONS[one.kind]" class="size-5 shrink-0" :class="one.on ? 'text-amber-400' : 'text-gray-400'" />
        <button type="button" class="min-w-0 flex-1 cursor-pointer text-left" @click="one.kind === 'item' ? emit('item', one) : emit('more', one.id)">
          <span class="block truncate text-sm font-medium text-white">{{ one.name }}</span>
          <span class="block text-xs">{{ note(one) }}</span>
        </button>
        <UButton v-if="one.kind === 'item'" icon="i-lucide-chevron-right" color="neutral" variant="ghost" :aria-label="`Otwórz: ${one.name}`" @click="emit('item', one)" />
        <template v-else-if="one.kind === 'cover'">
          <UButton icon="i-lucide-chevron-up" color="neutral" variant="soft" :aria-label="`Otwórz: ${one.name}`" :disabled="!one.available" @click="emit('act', { ids: [one.id], do: 'open' })" />
          <UButton icon="i-lucide-square" color="neutral" variant="soft" :aria-label="`Zatrzymaj: ${one.name}`" :disabled="!one.available" @click="emit('act', { ids: [one.id], do: 'stop' })" />
          <UButton icon="i-lucide-chevron-down" color="neutral" variant="soft" :aria-label="`Zamknij: ${one.name}`" :disabled="!one.available" @click="emit('act', { ids: [one.id], do: 'close' })" />
        </template>
        <template v-else-if="one.kind === 'climate'">
          <template v-if="one.target !== undefined">
            <UButton icon="i-lucide-minus" color="neutral" variant="soft" :aria-label="`Chłodniej: ${one.name}`" :disabled="!one.available" @click="warm(one, -1)" />
            <span class="w-12 text-center text-sm font-semibold text-white tabular-nums">{{ one.target.toLocaleString("pl") }}°</span>
            <UButton icon="i-lucide-plus" color="neutral" variant="soft" :aria-label="`Cieplej: ${one.name}`" :disabled="!one.available" @click="warm(one, 1)" />
          </template>
        </template>
        <UButton v-else-if="one.kind === 'run'" color="neutral" variant="soft" :disabled="!one.available" @click="emit('act', { ids: [one.id], do: 'run' })">Uruchom</UButton>
        <USwitch v-else :model-value="one.on" :disabled="!one.available" :aria-label="one.name" @update:model-value="emit('toggle', [one])" />
      </div>
      <input
        v-if="one.kind === 'light' && one.dimmable && (one.on || marked === one.id)" type="range" min="1" max="100" :value="one.on ? Math.round((one.level ?? 1) * 100) : 1"
        :aria-label="`Jasność: ${one.name}`" class="mt-3 block h-6 w-full cursor-pointer accent-amber-400" @change="dim(one, $event)"
      >
    </li>
  </ul>
  <dl v-if="sensors.length" class="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-4">
    <div v-for="one in sensors" :key="one.id">
      <dt class="text-xs text-gray-400">{{ one.name }}</dt>
      <dd><button type="button" class="cursor-pointer text-left font-semibold text-white tabular-nums hover:text-amber-200" :aria-label="`${one.name}: ${one.value}. Otwórz wykres`" @click="emit('more', one.id)">{{ one.value }}</button></dd>
    </div>
  </dl>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import type { House, OpeningSpec, Point } from "../src/utils/house-scene/house/format"
import logo from "../src/logo.png"
import CardYaml from "./CardYaml.vue"
import ClaudeDialog from "./ClaudeDialog.vue"
import CloseButton from "./CloseButton.vue"
import Devices from "./Devices.vue"
import Inspector from "./Inspector.vue"
import FaceDialog from "./FaceDialog.vue"
import People from "./People.vue"
import KitchenMenu from "./KitchenMenu.vue"
import SplitMenu from "./SplitMenu.vue"
import Library from "./Library.vue"
import PlanCanvas from "./PlanCanvas.vue"
import BuildMenu from "./BuildMenu.vue"
import RoofMenu from "./RoofMenu.vue"
import type { CardConfig, Draft, Place } from "../card/types"
import { host } from "./host"
import { LANGUAGES, language, t } from "./i18n"
import { standing } from "../src/utils/house-scene/house/outline"
import { freeId, has, rectOf, roofable } from "./model"
import { begin, blank, canRedo, canUndo, commit, doc, download, examples, failure, level, load, openFile, packed, problems, redo, revision, status, ui, undo, uploadPlan, type Tool } from "./store"

const loaded = ref(false)
const starting = ref(false)
const showsYaml = ref(false)
const mode = ref<"plan" | "both" | "scene">("plan")
const canvas = ref<InstanceType<typeof PlanCanvas> | null>(null)
const TOOLS: { id: Tool; icon: string }[] = [
  { id: "select", icon: "i-lucide-mouse-pointer-2" }, { id: "plan", icon: "i-lucide-image" }, { id: "build", icon: "i-lucide-brick-wall" }, { id: "opening", icon: "i-lucide-door-open" },
  { id: "room", icon: "i-lucide-paint-bucket" }, { id: "split", icon: "i-lucide-scissors" }, { id: "stairs", icon: "i-lucide-chart-no-axes-column-increasing" }, { id: "road", icon: "i-lucide-route" }, { id: "roof", icon: "i-lucide-tent" }, { id: "kitchen", icon: "i-lucide-cooking-pot" }, { id: "item", icon: "i-lucide-armchair" }, { id: "light", icon: "i-lucide-lightbulb" }, { id: "device", icon: "i-lucide-cctv" }, { id: "people", icon: "i-lucide-users" }, { id: "house", icon: "i-lucide-house" }, { id: "setup", icon: "i-lucide-settings" },
]
const KINDS: OpeningSpec["kind"][] = ["window", "sliding", "door", "entry", "passage", "garage", "gap", "glass"]
const hasUpper = computed(() => !!doc.house?.levels.some(({ id }) => id === "upper"))
onMounted(async () => {
  try {
    await load()
    starting.value = !doc.house
  } catch (error) { blocked.value = (error as Error).message }
  loaded.value = true
  addEventListener("keydown", keys)
})
onBeforeUnmount(() => removeEventListener("keydown", keys))
function keys(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || (event.target as HTMLElement).matches?.("input, textarea")) return
  const key = event.key.toLowerCase()
  if (key === "z" || key === "y") {
    event.preventDefault()
    if (key === "y" || event.shiftKey) redo()
    else undo()
  }
}
watch(() => ui.notice, (text) => { if (text) setTimeout(() => { if (ui.notice === text) ui.notice = "" }, 4500) })
function choose(tool: Tool) {
  ui.tool = tool
  ui.scaling = false
  if (tool !== "select") ui.selected = null
  ui.roof.panels = false
  if (tool === "stairs" || tool === "road") ui.level = "ground"
  ui.device = ui.dragging = ""
}
const blocked = ref("")
const opener = ref<HTMLInputElement | null>(null)
async function openHouse(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""
  if (!file) return
  try {
    await start(await openFile(file), false)
  } catch (error) { ui.notice = (error as Error).message }
}
async function start(house: House, auto: boolean) {
  try {
    await begin(house, auto)
    starting.value = false
    mode.value = "plan"
    if (auto) ui.tool = "plan"
    await nextTick()
    canvas.value?.fit()
  } catch (error) { ui.notice = (error as Error).message }
}

function addUpper() {
  const house = doc.house!
  house.levels.push({ id: "upper", name: t("level.upper"), walls: [], openings: [], rooms: [] })
  house.heights.upper = house.heights.ceiling + 34
  house.heights.upperCeiling = house.heights.upper + 265
  ui.level = "upper"
  ui.build.part = "wall"
  choose("build")
  ui.selected = null
  commit()
}
const bareUpper = computed(() => ui.level === "upper" && !level.value?.walls.length)
function copyOutline() {
  const house = doc.house!
  level.value!.walls = house.levels[0]!.walls.filter(({ outside }) => outside).map((wall) => ({ ...JSON.parse(JSON.stringify(wall)), id: freeId(house, `g_${wall.id}`) }))
  for (const one of house.roofs ?? []) if (roofable(house, "ground").some((rect) => has(rect, (one.over[0] + one.over[1]) / 2, (one.over[2] + one.over[3]) / 2))) one.level = "upper"
  commit()
}
function removeUpper() {
  if (!confirm(t("level.removeAsk"))) return
  const house = doc.house!
  const rooms = new Set(house.levels.find(({ id }) => id === "upper")!.rooms.map(({ id }) => id))
  house.items = house.items?.filter(({ room }) => !rooms.has(room))
  house.buttons = house.buttons?.filter(({ level }) => level !== "upper")
  house.levels = house.levels.filter(({ id }) => id !== "upper")
  for (const one of house.roofs ?? []) one.level = "ground"
  house.parts = house.parts?.filter(({ level }) => level !== "upper")
  house.kitchen = house.kitchen?.filter(({ level }) => level !== "upper")
  delete house.stairs
  delete house.heights.upper
  delete house.heights.upperCeiling
  ui.level = "ground"
  ui.selected = null
  commit()
}

const plan = computed(() => doc.extra.plans[ui.level])
const picker = ref<HTMLInputElement | null>(null)
async function upload(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  field.value = ""
  if (!file) return
  try {
    const picture = await createImageBitmap(file)
    const name = await uploadPlan(file)
    const old = plan.value
    const width = old?.width ?? doc.extra.plans.ground?.width ?? 1400
    const { x, z } = old ?? doc.extra.plans.ground ?? { x: 600, z: 500 }
    doc.extra.plans[ui.level] = { file: name, x, z, width, height: (width * picture.height) / picture.width, turn: old?.turn ?? 0, opacity: old?.opacity ?? 0.5 }
    commit()
    if (!level.value?.walls.length) canvas.value?.fit()
  } catch (error) { ui.notice = (error as Error).message }
}
const measured = ref<{ points: [Point, Point]; value: string } | null>(null)
function calibrate(points: [Point, Point]) {
  ui.scaling = false
  measured.value = { points, value: "" }
}
function applyScale() {
  const [one, now] = [plan.value, measured.value]
  const wanted = Number(now?.value.replace(",", "."))
  if (!one || !now || !(wanted > 0)) return
  const [[ax, az], [bx, bz]] = now.points
  const drawn = Math.hypot(bx - ax, bz - az)
  measured.value = null
  if (drawn < 1) return
  const by = wanted / drawn
  Object.assign(one, { x: ax + (one.x - ax) * by, z: az + (one.z - az) * by, width: one.width * by, height: one.height * by })
  commit()
  if (!level.value?.walls.length) canvas.value?.fit()
  ui.notice = t("plan.ready")
}

function saveForHa() {
  try {
    download()
    ui.notice = t("app.downloaded")
  } catch (error) { ui.notice = (error as Error).message }
}

const ready3d = computed(() => !!doc.house?.levels[0]?.walls.length && !!doc.house.levels[0].rooms.length)
const frames = ref<{ key: string; built: boolean }[]>([])
const followers = new Map<Window, () => void>()
let place: Place | undefined
const readers = new Map<string, () => Place>()
function lookNow() {
  const read = readers.get(frames.value.findLast(({ built }) => built)?.key ?? "")
  if (read) place = read()
  return place
}
let shownRevision = -1
const alive = (page: Window) => { try { return !!page.frameElement?.isConnected } catch { return false } }
const shared = {
  house: null as House | null, host, config: {} as CardConfig,
  follow(page: Window, tell: () => void) { followers.set(page, tell) },
  draftOf: (key: string, page: Window): Draft => ({
    start: lookNow(),
    latest: () => (frames.value.find(({ built }) => built)?.key === key ? undefined : lookNow()),
    built(now) {
      readers.set(key, now)
      place ??= { view: "outside", room: null }
      const at = frames.value.findIndex((one) => one.key === key)
      if (at >= 0) frames.value = frames.value.slice(at).map((one) => (one.key === key ? { ...one, built: true } : one))
      for (const old of readers.keys()) if (!frames.value.some((one) => one.key === old)) readers.delete(old)
    },
    place(id, at) {
      const one = doc.house?.buttons?.find((button) => button.id === id)
      if (!one) return
      one.at = at
      ui.level = one.level
      ui.selected = { type: "button", id }
      commit()
    },
    player: host && {
      stop: () => { if (frames.value[0]?.key === key) host!.showCamera(undefined, null) },
      show(entity, box) {
        const at = page.frameElement?.getBoundingClientRect()
        host!.showCamera(entity, box && at ? { ...box, left: box.left + at.left, top: box.top + at.top } : null)
      },
      update: () => {},
    },
  }),
}
;(window as unknown as { floorplan3d: typeof shared }).floorplan3d = shared
if (host) host.changed = () => { for (const [page, tell] of followers) if (alive(page)) tell(); else followers.delete(page) }
const settings = host?.config().then((one) => { shared.config = one }).catch(() => {})
async function refresh() {
  if (!ready3d.value || mode.value === "plan" || shownRevision === revision.value) return
  await settings
  const first = !frames.value.length
  shownRevision = revision.value
  shared.house = standing(packed())
  const key = String(Date.now())
  frames.value = [...frames.value.filter(({ built }) => built).slice(-1), { key, built: first }]
}
const CALM_MS = 1200
let calm: ReturnType<typeof setTimeout> | undefined
watch([mode, ready3d], () => {
  if (mode.value === "plan" || !ready3d.value) {
    lookNow()
    if (!ready3d.value && place) place = { view: "outside", room: null }
    frames.value = []
    readers.clear()
  }
  if (!frames.value.length) shownRevision = -1
  void refresh()
})
watch(revision, () => {
  clearTimeout(calm)
  calm = setTimeout(refresh, CALM_MS)
})
watch(mode, () => setTimeout(() => canvas.value?.fit(), 80))
</script>

<template>
  <UApp :toaster="null">
    <div class="flex h-dvh flex-col bg-gray-950 text-gray-200">
      <header class="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2">
        <UButton v-if="host" class="min-[870px]:hidden" icon="i-lucide-menu" color="neutral" variant="ghost" :title="t('app.menu')" :aria-label="t('app.menu')" @click="host.menu()" />
        <img :src="logo" alt="" class="h-8 w-8 rounded-lg">
        <h1 class="mr-2 font-semibold text-white">FloorPlan3D</h1>
        <template v-if="doc.house">
          <div role="group" class="flex rounded-xl bg-white/5 p-1">
            <UButton v-for="one in doc.house.levels" :key="one.id" size="sm" :color="ui.level === one.id ? 'primary' : 'neutral'" :variant="ui.level === one.id ? 'solid' : 'ghost'" :label="t(`level.${one.id}`)" @click="ui.level = one.id; ui.selected = null" />
            <UButton v-if="!hasUpper" size="sm" color="neutral" variant="ghost" icon="i-lucide-plus" :label="t('level.add')" :disabled="!doc.house.levels[0]?.walls.length" @click="addUpper" />
            <UButton v-else-if="ui.level === 'upper'" size="sm" color="neutral" variant="ghost" icon="i-lucide-trash-2" :title="t('level.remove')" :aria-label="t('level.remove')" @click="removeUpper" />
          </div>
          <UButton icon="i-lucide-undo-2" color="neutral" variant="ghost" :disabled="!canUndo" :title="`${t('app.undo')} (Ctrl+Z)`" :aria-label="t('app.undo')" @click="undo" />
          <UButton icon="i-lucide-redo-2" color="neutral" variant="ghost" :disabled="!canRedo" :title="`${t('app.redo')} (Ctrl+Y)`" :aria-label="t('app.redo')" @click="redo" />
          <UButton icon="i-lucide-maximize" color="neutral" variant="ghost" :title="t('app.fit')" :aria-label="t('app.fit')" @click="canvas?.fit()" />
          <UButton icon="i-lucide-trees" color="neutral" variant="ghost" :title="t('app.plot')" :aria-label="t('app.plot')" @click="canvas?.fit(true)" />
          <span class="text-xs" :class="status === 'error' ? 'text-red-400' : 'text-gray-400'" role="status">{{ status === "error" ? t("app.saveError", { error: failure }) : t(`app.${status}`) }}</span>
          <div role="group" class="ml-auto flex rounded-xl bg-white/5 p-1">
            <UButton v-for="one in (['plan', 'both', 'scene'] as const)" :key="one" size="sm" :color="mode === one ? 'primary' : 'neutral'" :variant="mode === one ? 'solid' : 'ghost'" :label="t(`app.${one}`)" @click="mode = one" />
          </div>
          <UButton icon="i-lucide-download" color="neutral" variant="ghost" :label="t('app.download')" :title="t('app.downloadHint')" :disabled="!ready3d" @click="saveForHa" />
          <UButton icon="i-lucide-monitor" color="neutral" variant="ghost" :label="t('app.card')" :title="t('card.title')" @click="showsYaml = true" />
          <UButton icon="i-lucide-file-plus-2" color="neutral" variant="ghost" :label="t('app.newHouse')" @click="starting = true" />
        </template>
        <select v-model="language" :aria-label="t('app.language')" class="w-auto!" :class="!doc.house && 'ml-auto'"><option v-for="(name, id) in LANGUAGES" :key="id" :value="id">{{ name }}</option></select>
      </header>

      <main v-if="loaded && doc.house && !starting" class="flex min-h-0 flex-1">
        <nav v-show="mode !== 'scene'" class="flex w-28 shrink-0 flex-col gap-1 overflow-y-auto border-r border-white/10 p-2">
          <button v-for="one in TOOLS" :key="one.id" type="button" class="tool" :aria-pressed="ui.tool === one.id" :data-tool="one.id" @click="choose(one.id)"><UIcon :name="one.icon" class="size-5" />{{ t(`tool.${one.id}`) }}</button>
        </nav>
        <section v-show="mode !== 'scene'" class="relative min-w-0 flex-1">
          <PlanCanvas ref="canvas" @calibrate="calibrate" />
          <div class="pointer-events-none absolute inset-3 bottom-14 flex items-start justify-between gap-3 *:pointer-events-auto">
            <div v-if="['item', 'kitchen', 'split', 'device', 'people', 'opening', 'road', 'roof', 'build', 'plan'].includes(ui.tool)" class="relative flex max-h-full" data-submenu>
              <Library v-if="ui.tool === 'item'" />
              <KitchenMenu v-else-if="ui.tool === 'kitchen'" />
              <SplitMenu v-else-if="ui.tool === 'split'" />
              <Devices v-else-if="ui.tool === 'device'" />
              <People v-else-if="ui.tool === 'people'" />
              <div v-else-if="ui.tool === 'opening'" class="panel grid gap-1 p-2">
                <button v-for="one in KINDS" :key="one" type="button" class="choice" :aria-pressed="ui.kind === one" :data-kind="one" @click="ui.kind = one">{{ t(`opening.${one}`) }}</button>
              </div>
              <div v-else-if="ui.tool === 'road'" class="panel grid w-56 gap-1 p-2">
                <button v-for="one in (['driveway', 'path'] as const)" :key="one" type="button" class="choice" :aria-pressed="ui.road === one" :data-road="one" @click="ui.road = one">{{ t(`road.${one}`) }}</button>
                <UButton block color="neutral" variant="soft" icon="i-lucide-trees" :label="t('road.plants')" data-plants @click="doc.house.outside.seed = Math.floor(Math.random() * 1e6); commit()" />
              </div>
              <RoofMenu v-else-if="ui.tool === 'roof'" />
              <BuildMenu v-else-if="ui.tool === 'build'" :bare="bareUpper" @copy="copyOutline" />
              <div v-else-if="ui.tool === 'plan'" class="panel w-64 space-y-3 p-4">
                <h2>{{ t("tool.plan") }}: {{ t(`level.${ui.level}`) }}</h2>
                <input ref="picker" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" @change="upload">
                <UButton block icon="i-lucide-upload" :color="plan ? 'neutral' : 'primary'" :variant="plan ? 'soft' : 'solid'" :label="t(plan ? 'plan.replace' : 'plan.upload')" @click="picker?.click()" />
                <p v-if="!plan" class="small">{{ t("plan.pdf") }}</p>
                <template v-else>
                  <UButton block icon="i-lucide-ruler" :label="t('plan.scale')" @click="ui.scaling = true" />
                  <p v-if="ui.scaling" class="small">{{ t("plan.how") }}</p>
                  <label>{{ t("field.opacity") }}<input v-model.number="plan.opacity" type="range" min="0" max="1" step="0.05" @change="commit()"></label>
                  <label>{{ t("plan.turn") }}<input v-model.number="plan.turn" type="number" step="0.5" @change="plan.turn = Number(plan.turn) || 0; commit()"></label>
                  <UButton block color="error" variant="soft" icon="i-lucide-trash-2" :label="t('plan.remove')" @click="delete doc.extra.plans[ui.level]; commit()" />
                </template>
              </div>
              <CloseButton @click="choose('select')" />
            </div>
            <span v-else />
            <Inspector class="max-h-full" @remove="canvas?.remove()" @rotate="canvas?.rotate()" />
          </div>
          <footer class="absolute inset-x-0 bottom-0 flex items-center gap-4 bg-gray-950/80 px-3 py-2 text-xs text-gray-300">
            <span>{{ ui.notice || t(`hint.${ui.scaling ? "scale" : ui.tool === "device" && (ui.device || ui.dragging) ? "place" : ui.tool === "build" ? ui.build.part : ui.tool === "roof" && ui.roof.panels ? "panels" : ui.tool}`) }}</span>
            <span class="ml-auto text-right" :class="problems.length ? 'text-amber-300' : 'text-emerald-300'">{{ problems[0] ? t(problems[0].key) : t("problem.none") }}</span>
          </footer>
        </section>
        <section v-if="mode !== 'plan'" class="relative min-w-0 flex-1 border-l border-white/10">
          <iframe v-for="one in ready3d ? frames : []" :key="one.key" :src="`./preview.html?${one.key}`" title="3D" class="absolute inset-0 h-full w-full border-0" :class="!one.built && 'pointer-events-none opacity-0'" />
          <p v-if="!ready3d" class="grid h-full place-items-center p-8 text-center text-gray-400">{{ t("room3d.empty") }}</p>
        </section>
      </main>

      <main v-else-if="blocked" class="grid flex-1 place-items-center p-6"><p class="max-w-lg text-center text-lg text-red-300" role="alert">{{ blocked }}</p></main>

      <main v-else-if="loaded" class="grid flex-1 place-items-center overflow-y-auto p-6">
        <div class="w-full max-w-3xl space-y-6">
          <div class="space-y-2 text-center"><h2 class="text-3xl! font-semibold">{{ t("start.title") }}</h2><p class="text-gray-400">{{ t("start.lead") }}</p></div>
          <div class="grid gap-4 sm:grid-cols-3">
            <button type="button" class="start" @click="start(blank(), true)"><UIcon name="i-lucide-pencil-ruler" class="size-8 text-amber-400" /><b>{{ t("start.blank") }}</b><span>{{ t("start.blankHint") }}</span></button>
            <button v-for="(one, id) in examples" :key="id" type="button" class="start" @click="start(JSON.parse(JSON.stringify(one)), false)">
              <svg :viewBox="`-60 -60 1480 1120`" class="h-16 w-full"><rect v-for="wall in one.levels[0]!.walls" :key="wall.id" :x="rectOf(wall)[0]" :y="rectOf(wall)[2]" :width="rectOf(wall)[1] - rectOf(wall)[0]" :height="rectOf(wall)[3] - rectOf(wall)[2]" fill="#cbd5e1" /></svg>
              <b>{{ t("start.example", { name: one.name }) }}</b><span>{{ t("start.exampleHint") }}</span>
            </button>
          </div>
          <p class="text-center"><input ref="opener" type="file" accept=".json,application/json" class="hidden" @change="openHouse"><UButton icon="i-lucide-folder-open" color="neutral" variant="soft" :label="t('start.file')" @click="opener?.click()" /></p>
          <p v-if="doc.house" class="text-center text-sm text-gray-400">{{ t("start.replace") }} <UButton color="neutral" variant="link" :label="t('action.cancel')" @click="starting = false" /></p>
          <p v-if="ui.notice" class="text-center text-red-400">{{ ui.notice }}</p>
        </div>
      </main>

      <ClaudeDialog v-if="ui.claude && doc.house" />
      <FaceDialog v-if="ui.facing && doc.house" />
      <CardYaml v-if="showsYaml" @close="showsYaml = false" />
      <div v-if="measured" class="fixed inset-0 z-50 grid place-items-center bg-black/60" @keydown.esc="measured = null">
        <form class="panel w-80 space-y-3 p-5" @submit.prevent="applyScale">
          <label>{{ t("plan.askLength") }}<input v-model="measured.value" inputmode="decimal" autofocus :ref="(one) => (one as HTMLInputElement | null)?.focus()"></label>
          <div class="flex justify-end gap-2"><UButton type="button" color="neutral" variant="ghost" :label="t('action.cancel')" @click="measured = null" /><UButton type="submit" :label="t('plan.apply')" /></div>
        </form>
      </div>
    </div>
  </UApp>
</template>

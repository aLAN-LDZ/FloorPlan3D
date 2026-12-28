<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue"
import type { LevelSpec, Rect } from "../src/utils/house-scene/house/format"
import { adopt, fixPrompt, furnish, furnishPrompt, itemPrompt, offerOf, planDrawing, planOf, readAnswer, replaceable } from "./claude"
import { language, t } from "./i18n"
import { around, rectOf } from "./model"
import { addOwn, commit, doc, dropOwn, library, ui } from "./store"
import { frameOf, lowFirst, topView } from "./topview"

const NICK = "floorplan3d.author"
const box = ref<HTMLElement | null>(null)
const mode = computed(() => ui.claude!)
const rooms = computed(() => doc.house!.levels.flatMap((one) => one.rooms.map((room) => ({ level: one, room }))))
const picked = ref(rooms.value.length > 1 ? "all" : rooms.value[0]?.room.id ?? "")
const chosen = computed(() => rooms.value.filter(({ room }) => picked.value === "all" || room.id === picked.value).map(({ room }) => room))
const group = ref<"item" | "device" | "car">(ui.tool === "device" ? "device" : "item")
const [wish, pasted, clear] = [ref(""), ref(""), ref(true)]
const old = computed(() => chosen.value.reduce((sum, { id }) => sum + replaceable(doc.house!, library.value, id).length, 0))

const copied = ref("")
const manual = ref("")
async function copy(text: string, what: string) {
  manual.value = ""
  copied.value = ""
  try { await navigator.clipboard.writeText(text) } catch {
    const area = Object.assign(document.createElement("textarea"), { value: text, readOnly: true })
    box.value!.append(area)
    area.select()
    const done = document.execCommand("copy")
    area.remove()
    if (!done) { manual.value = text; return }
  }
  copied.value = what
}
const prompt = () => (mode.value.kind === "furnish"
  ? furnishPrompt({ house: doc.house!, library: library.value, rooms: chosen.value, wish: wish.value, clear: clear.value, language: language.value })
  : itemPrompt({ wish: wish.value, group: group.value, language: language.value }))
watch([wish, picked, clear, group], () => { copied.value = "" })

async function drawing() {
  const { svg, width, height } = planDrawing(doc.house!, chosen.value)
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  const scale = Math.min(1, 2400 / Math.max(width, height))
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(width * scale), height: Math.round(height * scale) })
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
  Object.assign(document.createElement("a"), { href: canvas.toDataURL("image/png"), download: "plan.png" }).click()
}

const answer = computed(() => (pasted.value.trim() ? readAnswer(pasted.value) : null))
const plan = computed(() => {
  if (!answer.value || mode.value.kind === "own") return null
  if (mode.value.kind === "furnish") return planOf(doc.house!, library.value, chosen.value, answer.value, clear.value)
  const { items, left } = adopt(library.value, answer.value.made)
  return { made: items, placed: [], left }
})
const good = computed(() => (mode.value.kind === "furnish" ? plan.value?.placed.length : Object.keys(plan.value?.made ?? {}).length) ?? 0)
const known = computed(() => ({ ...library.value, ...plan.value?.made }))
const nameOf = (id: string) => known.value[id]?.name[language.value] ?? known.value[id]?.name.en ?? id
const views = computed(() => doc.house!.levels.flatMap((one: LevelSpec) => {
  const here = chosen.value.filter((room) => one.rooms.some(({ id }) => id === room.id))
  if (!here.length || !plan.value) return []
  const [x0, x1, z0, z1] = around(here.flatMap(({ inside }) => inside))
  const gone = new Set(clear.value ? here.flatMap(({ id }) => replaceable(doc.house!, library.value, id).map((item) => item.id)) : [])
  const mine = (room: string) => here.some(({ id }) => id === room)
  return [{ id: one.id, frame: `${x0 - 30} ${z0 - 30} ${x1 - x0 + 60} ${z1 - z0 + 60}`, floor: here.flatMap(({ inside }) => inside), walls: one.walls.map(rectOf), old: lowFirst((doc.house!.items ?? []).filter((item) => mine(item.room) && !gone.has(item.id)), library.value), fresh: lowFirst(plan.value.placed.filter(({ room }) => mine(room)), known.value) }]
}))
const shape = ([x0, x1, z0, z1]: Rect) => ({ x: x0, y: z0, width: x1 - x0, height: z1 - z0 })
const spot = ({ at: [x, z], turn = 0 }: { at: readonly [number, number]; turn?: number }) => `translate(${x} ${z}) rotate(${-turn})`

function apply() {
  const [ready, count] = [plan.value, good.value]
  if (!ready || !count) return
  const made = Object.keys(ready.made)
  addOwn(ready.made)
  if (mode.value.kind === "furnish") {
    const [first] = chosen.value
    furnish(doc.house!, library.value, chosen.value, ready, clear.value)
    ui.level = rooms.value.find(({ room }) => room.id === first?.id)?.level.id ?? ui.level
    ui.notice = t("claude.placed", { count })
  } else {
    ui.dragging = made[0]!
    ui.notice = t("claude.putIt")
  }
  ui.selected = null
  commit()
  ui.claude = null
}

const own = computed(() => (mode.value.kind === "own" ? library.value[mode.value.id] : undefined))
const author = ref(localStorage.getItem(NICK) ?? "")
const agreed = ref(false)
const offer = computed(() => (mode.value.kind === "own" && own.value ? offerOf(library.value, mode.value.id, author.value.trim()) : null))
const used = computed(() => mode.value.kind === "own" && (doc.house!.items ?? []).some(({ item }) => item === (mode.value as { id: string }).id))
const sent = ref(false)
async function send() {
  if (!offer.value) return
  localStorage.setItem(NICK, author.value.trim())
  const { url, paste, file } = offer.value
  if (paste) await copy(file, "file")
  sent.value = true
  window.open(url, "_blank", "noopener")
}
function remove() {
  if (mode.value.kind !== "own") return
  dropOwn(mode.value.id)
  ui.claude = null
}
onMounted(() => box.value?.focus())
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-4" @keydown.stop @keydown.esc="ui.claude = null">
    <section ref="box" role="dialog" aria-modal="true" :aria-label="t(`claude.${mode.kind}`)" tabindex="-1" :data-claude="mode.kind" class="panel w-full max-w-2xl space-y-4 p-5 outline-none">
      <div class="flex items-center gap-2"><h2 class="flex-1">{{ mode.kind === "own" ? nameOf(mode.id) : t(`claude.${mode.kind}`) }}</h2><UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" :aria-label="t('app.close')" @click="ui.claude = null" /></div>

      <template v-if="mode.kind === 'own' && own">
        <div class="flex items-center gap-4">
          <svg :viewBox="frameOf(own).join(' ')" class="h-28 w-40 shrink-0" v-html="topView(own)" />
          <p class="small">{{ own.size.join(" × ") }} cm<br>{{ t("claude.shareLead") }}</p>
        </div>
        <label>{{ t("claude.author") }}<input v-model="author" maxlength="60" data-author></label>
        <label class="flex! flex-row! items-center gap-2"><input v-model="agreed" type="checkbox" class="w-auto!" data-agreed>{{ t("claude.agree") }}</label>
        <p class="small">{{ t(offer?.paste ? "claude.sharePaste" : "claude.shareHow") }}</p>
        <p v-if="sent" class="text-sm text-emerald-300" role="status">{{ t("claude.sent") }}</p>
        <div class="flex flex-wrap justify-between gap-2">
          <UButton color="error" variant="soft" icon="i-lucide-trash-2" :disabled="used" :title="used ? t('claude.used') : ''" :label="t('action.delete')" data-drop @click="remove" />
          <UButton icon="i-lucide-send" :disabled="!agreed || !author.trim()" :label="t('claude.send')" data-send @click="send" />
        </div>
      </template>

      <template v-else>
        <p class="small">{{ t(`claude.${mode.kind}Lead`) }}</p>
        <label v-if="mode.kind === 'furnish'">{{ t("tool.room") }}
          <select v-model="picked" data-room><option v-for="{ level: one, room } in rooms" :key="room.id" :value="room.id">{{ t(`level.${one.id}`) }}: {{ room.name }}</option><option v-if="rooms.length > 1" value="all">{{ t("claude.all") }}</option></select>
        </label>
        <label v-else>{{ t("field.kind") }}<select v-model="group" data-kind-of><option v-for="one in (['item', 'device', 'car'] as const)" :key="one" :value="one">{{ t(`claude.kind.${one}`) }}</option></select></label>
        <label>{{ t(`claude.${mode.kind}Ask`) }}<textarea :rows="mode.kind === 'furnish' ? 4 : 2" v-model="wish" :placeholder="t(`claude.${mode.kind}Wish`)" class="area" data-wish /></label>
        <template v-if="mode.kind === 'furnish'">
          <label v-if="old" class="flex! flex-row! items-center gap-2"><input v-model="clear" type="checkbox" class="w-auto!" data-clear>{{ t("claude.clear", { count: old }) }}</label>
        </template>
        <div class="flex flex-wrap items-center gap-2">
          <UButton :icon="copied === 'prompt' ? 'i-lucide-check' : 'i-lucide-copy'" :disabled="mode.kind === 'furnish' && !chosen.length" :label="t(copied === 'prompt' ? 'claude.copied' : 'claude.copy')" data-copy @click="copy(prompt(), 'prompt')" />
          <UButton v-if="mode.kind === 'furnish'" icon="i-lucide-image-down" color="neutral" variant="soft" :disabled="!chosen.length" :label="t('claude.drawing')" data-drawing @click="drawing" />
          <UButton icon="i-lucide-external-link" color="neutral" variant="soft" to="https://claude.ai/new" target="_blank" rel="noopener" :label="t('claude.open')" />
        </div>
        <p class="small">{{ t(`claude.${mode.kind}How`) }}</p>
        <label>{{ t("claude.paste") }}<textarea v-model="pasted" rows="4" spellcheck="false" class="area font-mono" data-answer /></label>
        <p v-if="pasted.trim() && !answer" class="text-sm text-red-400" role="alert">{{ t("claude.unread") }}</p>
        <p v-if="answer?.broken" class="text-sm text-amber-300" role="status" data-broken>{{ t("claude.broken") }}</p>
        <template v-if="plan">
          <template v-if="mode.kind === 'furnish'">
            <svg v-for="view in views" :key="view.id" :viewBox="view.frame" class="max-h-72 w-full rounded-lg bg-gray-950" data-preview>
              <rect v-for="(one, i) in view.floor" :key="`f${i}`" v-bind="shape(one)" fill="#3f3524" />
              <rect v-for="(one, i) in view.walls" :key="`w${i}`" v-bind="shape(one)" fill="#cbd5e1" />
              <template v-for="one in view.old" :key="one.id"><g v-if="library[one.item]" :transform="spot(one)" opacity=".45" v-html="topView(library[one.item]!)" /></template>
              <g v-for="(one, i) in view.fresh" :key="`n${i}`" :transform="spot(one)"><g v-html="topView(known[one.item]!)" /><title>{{ nameOf(one.item) }}</title></g>
            </svg>
          </template>
          <div v-else class="flex flex-wrap gap-4"><figure v-for="(one, id) in plan.made" :key="id" class="text-center text-xs"><svg :viewBox="frameOf(one).join(' ')" class="h-28 w-40" data-preview v-html="topView(one)" /><figcaption>{{ nameOf(String(id)) }}<br>{{ one.size.join(" × ") }} cm</figcaption></figure></div>
          <p v-if="good" class="text-sm text-emerald-300" role="status">{{ t(`claude.${mode.kind}Ready`, { count: good }) }}</p>
          <div v-if="plan.left.length" class="space-y-2" data-left>
            <p class="text-sm text-amber-300">{{ t("claude.left") }}</p>
            <ul class="list-disc space-y-1 pl-5 text-sm text-gray-300"><li v-for="(one, i) in plan.left" :key="i">{{ one.name.split(" / ")[language === "pl" ? 0 : 1] ?? one.name }}: {{ one.why[language] }}</li></ul>
            <UButton size="sm" color="neutral" variant="soft" :icon="copied === 'fix' ? 'i-lucide-check' : 'i-lucide-copy'" :label="t(copied === 'fix' ? 'claude.copied' : 'claude.fix')" data-fix @click="copy(fixPrompt(plan.left, mode.kind === 'furnish'), 'fix')" />
          </div>
        </template>
        <div class="flex justify-end gap-2">
          <UButton color="neutral" variant="ghost" :label="t('action.cancel')" @click="ui.claude = null" />
          <UButton :disabled="!good" :label="t(`claude.${mode.kind}Apply`)" data-apply @click="apply" />
        </div>
      </template>
      <label v-if="manual">{{ t("claude.manual") }}<textarea readonly rows="5" :value="manual" class="area font-mono" @focus="($event.target as HTMLTextAreaElement).select()" /></label>
    </section>
  </div>
</template>

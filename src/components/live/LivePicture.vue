<script setup lang="ts">
import { host } from "../../../app/shims"
import type { CameraView } from "../../../card/types"

const props = defineProps<{ camera?: CameraView; source?: string }>()
const picture = ref<HTMLElement | null>(null)
const ratio = ref(16 / 9)
const loaded = ref(false)
const broken = ref(false)
let sent = ""
watch(() => props.camera?.id, () => {
  loaded.value = broken.value = false
  sent = ""
  host?.showCamera(null, null)
})
function measure(e: Event) {
  const { naturalWidth, naturalHeight } = e.target as HTMLImageElement
  if (naturalWidth && naturalHeight) ratio.value = naturalWidth / naturalHeight
  loaded.value = true
  broken.value = false
}
let request = 0
let steady = 0
let last = ""
function follow() {
  request = requestAnimationFrame(follow)
  const box = picture.value?.getBoundingClientRect()
  const { camera } = props
  if (!box || !camera) return
  const at = { left: box.left, top: box.top, width: box.width, height: box.height, radius: 16 }
  const now = `${camera.id} ${Object.values(at).map(Math.round).join()}`
  steady = now === last ? steady + 1 : 0
  last = now
  if (now === sent || !camera.available || !(loaded.value || broken.value || !camera.picture) || steady < 8) return
  sent = now
  host?.showCamera(camera.id, at)
}
onMounted(follow)
onBeforeUnmount(() => {
  cancelAnimationFrame(request)
  host?.showCamera(null, null)
})
</script>

<template>
  <div class="flex min-h-0 flex-1 items-center justify-center">
    <div ref="picture" class="camera-picture relative overflow-hidden rounded-2xl bg-black/50" :style="{ '--ratio': ratio }">
      <img v-if="camera?.available && source && !broken" :key="camera.id" :src="source" alt="" draggable="false" class="block size-full object-contain" @load="measure" @error="broken = true">
      <p v-else class="absolute inset-0 grid place-items-center p-4 text-center text-sm">{{ camera?.available ? "Łączymy z kamerą…" : "Kamera nie odpowiada" }}</p>
    </div>
  </div>
</template>

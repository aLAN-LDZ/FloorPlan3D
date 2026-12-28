<script setup lang="ts">
import { LOGO_FLOOR, LOGO_WALLS } from "./logo-plan"

const tilt = ref<HTMLElement | null>(null)
const flat = ref(false)
const bar = ref<HTMLElement | null>(null)
const SETTLE_MS = 700
const MIN_STRETCH_MS = 1500
const BAR_MS = 2700
const SLOW_LOAD_MS = 1700
const SLOW_RATE = 0.06

let fill: Animation | undefined
let slowDown: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  fill = bar.value?.animate(
    [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
    { duration: BAR_MS, fill: "both" },
  )
  slowDown = setTimeout(() => fill?.updatePlaybackRate(SLOW_RATE), SLOW_LOAD_MS)
})
onBeforeUnmount(() => clearTimeout(slowDown))

async function finish(onSettle: () => void) {
  const swing = tilt.value?.getAnimations()[0]
  if (!swing?.effect) return
  const cycle = Number(swing.effect.getComputedTiming().duration)
  const now = Number(swing.currentTime)
  let turns = Math.floor(now / cycle) + 1
  if (turns * cycle - now < MIN_STRETCH_MS) turns++
  const left = turns * cycle - now
  swing.effect.updateTiming({ iterations: turns })
  clearTimeout(slowDown)
  const filled = Number(fill?.currentTime ?? 0)
  if (filled < BAR_MS) fill?.updatePlaybackRate((BAR_MS - filled) / (left - SETTLE_MS))
  const settle = setTimeout(() => {
    flat.value = true
    onSettle()
  }, left - SETTLE_MS)
  try {
    await swing.finished
  } finally {
    clearTimeout(settle)
  }
}
defineExpose({ finish })
</script>

<template>
  <div class="loader absolute inset-0" role="status">
    <p class="name transition-opacity duration-300" :class="flat ? 'opacity-0' : 'opacity-100'">FloorPlan3D</p>
    <div class="icon" :class="{ flat }">
      <div ref="tilt" class="tilt">
        <div v-for="i in 9" :key="i" class="layer edge" :style="{ '--z': `${-i * 2}px` }" />
        <svg class="layer" viewBox="0 0 395 395" aria-hidden="true">
          <defs>
            <linearGradient id="logo-loader-tile" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#4fd2ff" />
              <stop offset="1" stop-color="#0a8fd4" />
            </linearGradient>
          </defs>
          <rect x="5" y="4" width="385" height="385" rx="84" fill="url(#logo-loader-tile)" />
        </svg>
        <svg v-for="(shapes, i) in [LOGO_FLOOR, LOGO_WALLS]" :key="i" class="layer" :style="{ '--z': `${16 + i * 10}px` }" viewBox="0 0 395 395" aria-hidden="true">
          <polygon v-for="([color, points], k) in shapes" :key="k" :points="points" :fill="color" :stroke="color" stroke-width="1.6" stroke-linejoin="round" />
        </svg>
      </div>
    </div>
    <div class="absolute inset-x-0 top-[82%] mx-auto w-48 text-center transition-opacity duration-300" :class="flat ? 'opacity-0' : 'opacity-100'">
      <div class="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div ref="bar" class="bar h-full rounded-full bg-gradient-to-r from-sky-300 to-sky-500" />
      </div>
      <p class="mt-3 text-sm text-gray-400">Stawiamy fundamenty…</p>
    </div>
  </div>
</template>

<style scoped>
.loader { container-type: size; }
.icon {
  position: absolute;
  left: 50%;
  top: 50%;
  width: min(33.6cqw, 42cqh);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  perspective: 700px;
}
.name {
  position: absolute;
  inset-inline: 0;
  bottom: calc(50% + min(16.8cqw, 21cqh) + clamp(16px, 5cqh, 44px));
  text-align: center;
  font-size: clamp(1.5rem, min(8cqw, 7cqh), 3.5rem);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  color: #fff;
}
.tilt, .layer { position: absolute; inset: 0; }
.tilt { transform-style: preserve-3d; animation: tilt 3.4s ease-in-out infinite; }
.layer { width: 100%; height: 100%; transform: translateZ(var(--z, 0px)); transition: transform 0.7s ease-in-out; }
.flat .layer { transform: translateZ(0); }
.edge { inset: 1%; width: 98%; height: 98%; border-radius: 22%; background: #075a8a; }
.bar { transform-origin: left; transform: scaleX(0); }
@keyframes tilt {
  0%, 100% { transform: none; }
  28% { transform: translateY(5px) rotateX(16deg) rotateY(-38deg); }
  72% { transform: translateY(-5px) rotateX(6deg) rotateY(38deg); }
}
@media (prefers-reduced-motion: reduce) {
  .tilt { animation: none; }
}
</style>

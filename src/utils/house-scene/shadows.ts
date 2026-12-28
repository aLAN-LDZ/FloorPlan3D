import * as THREE from "three"
import type { Stage } from "./stage"

const OUTSIDE_SECONDS = 0.05
const PLAN_SECONDS = 0.12
const INDOORS_SECONDS = 2
const TOUCH = 2
const STAND_SECONDS = 0.3
const KEPT_SECONDS = 60
const LIGHT_STEP = 0.03

const MOVING = 1
const UNSEEN = 5
const PLAIN = 6

export interface Casters {
  force: boolean
  busy: boolean
  moving: number
  still: number
}

export function createShadows({ shared, options, world, scene, renderer, sunLight, moonLight }: Stage, movers: readonly THREE.Object3D[]) {
  const lights = [sunLight, moonLight].map((light) => ({
    light, age: Infinity, pending: false,
    drawn: new THREE.Matrix4(), island: new THREE.Matrix4(),
    kept: null as THREE.DirectionalLight["shadow"]["map"],
    from: new THREE.Vector3(), still: NaN, moving: NaN, keptAge: Infinity, busy: false,
  }))
  const rest = matchMedia("(pointer: coarse)").matches ? TOUCH : 1
  const moved = new THREE.Matrix4()
  let settled = 0

  const blind = new THREE.PerspectiveCamera()
  blind.layers.set(UNSEEN)
  const nowhere = new THREE.WebGLRenderTarget(1, 1)
  function drawShadowOnly({ shadow }: THREE.DirectionalLight) {
    const others = lights.filter((one) => one.light.shadow !== shadow && one.light.shadow.needsUpdate)
    for (const one of others) one.light.shadow.needsUpdate = false
    shadow.needsUpdate = true
    renderer.setRenderTarget(nowhere)
    renderer.render(scene, blind)
    renderer.setRenderTarget(null)
    for (const one of others) one.light.shadow.needsUpdate = true
  }
  function keepHouse(one: typeof lights[number]) {
    const { shadow } = one.light
    scene.traverse((o) => { if (o instanceof THREE.Light) o.layers.enable(UNSEEN) })
    const hidden = movers.filter((o) => o.visible)
    for (const o of hidden) o.visible = false
    const live = shadow.map
    shadow.map = one.kept
    shadow.camera.layers.set(0)
    shadow.camera.layers.enable(PLAIN)
    drawShadowOnly(one.light)
    one.kept = shadow.map
    shadow.map = live
    shadow.camera.layers.set(0)
    for (const o of hidden) o.visible = true
    one.from.copy(one.light.position)
  }
  function addMovers(one: typeof lights[number]) {
    const { light } = one
    const { shadow } = light
    const live = shadow.map!
    for (const root of movers) root.traverse((o) => o.layers.enable(MOVING))
    const now = light.position.clone()
    light.position.copy(one.from)
    shadow.camera.layers.set(MOVING)
    const clear = renderer.clear
    renderer.clear = (...what) => {
      if (renderer.getRenderTarget() !== live) return clear.apply(renderer, what)
      renderer.copyTextureToTexture(one.kept!.depthTexture!, live.depthTexture!)
      renderer.setRenderTarget(live as THREE.WebGLRenderTarget)
    }
    try {
      drawShadowOnly(light)
    } finally {
      renderer.clear = clear
      shadow.camera.layers.set(0)
      light.position.copy(now)
    }
    one.drawn.copy(shadow.matrix)
    one.island.copy(world.matrixWorld)
    one.pending = false
  }

  function keepShadows(dt: number, { force, busy, moving, still }: Casters) {
    const wait = (shared.indoors > 0.97 ? INDOORS_SECONDS : (shared.state.view ?? "outside") === "outside" ? OUTSIDE_SECONDS : PLAN_SECONDS) * rest
    settled = force ? 0 : settled + dt
    for (const one of lights) {
      const { shadow, intensity, position } = one.light
      if (one.pending && !shadow.needsUpdate) {
        one.drawn.copy(shadow.matrix)
        one.pending = false
      }
      if (intensity <= 0.01) {
        one.age = one.keptAge = Infinity
        continue
      }
      one.age += dt
      one.keptAge += dt
      if (!options.reducedMotion && !one.pending && shadow.map && settled >= STAND_SECONDS) {
        if (one.age >= wait || !dt) {
          const stale = one.keptAge >= KEPT_SECONDS || one.still !== still || one.from.distanceTo(position) > LIGHT_STEP
          if (stale) {
            keepHouse(one)
            one.keptAge = 0
            one.still = still
          }
          if (stale || busy || one.busy || one.moving !== moving) {
            addMovers(one)
            one.age = 0
            one.moving = moving
            one.busy = busy
          }
        }
      } else if (force || options.reducedMotion || one.age >= wait) {
        one.age = 0
        one.keptAge = Infinity
        one.pending = shadow.needsUpdate = true
        one.island.copy(world.matrixWorld)
        continue
      }
      if (!one.pending) shadow.matrix.copy(one.drawn).multiply(one.island).multiply(moved.copy(world.matrixWorld).invert())
    }
  }
  function disposeShadows() {
    nowhere.dispose()
    for (const { kept } of lights) kept?.dispose()
  }
  return { keepShadows, disposeShadows }
}

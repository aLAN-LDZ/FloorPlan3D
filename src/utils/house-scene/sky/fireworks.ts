import * as THREE from "three"
import type { Stage } from "../stage"
import type { Sun } from "./sun-and-clouds"

const SHELLS = 12
const SPARKS = 200
const TRAIL = 3
const RISE_SECONDS = 1.1
const YEAR_EVERY = 22
const COLORS = [0xff4d6d, 0xffd166, 0x4cc9f0, 0x80ed99, 0xc77dff, 0xff9f1c, 0xf8f9fa]
const GOLD = 0xffb52e
const GLARE = 2.4

const HALF = 6.9

type Kind = "ball" | "ring" | "willow" | "year"
const LASTS: Record<Kind, number> = { ball: 2.3, ring: 2, willow: 3.4, year: 5.5 }
interface Shell { kind: Kind; age: number; x: number; y: number; from: number; size: number; color: THREE.Color; core: THREE.Color; ways: Float32Array }

export type Fireworks = ReturnType<typeof createFireworks>
export function createFireworks(stage: Stage, parts: { sun: Sun }) {
  const { scene, glowTexture, shared } = stage
  const { placeInSky, skyEdges } = parts.sun
  const { clamp, smoothstep, lerp } = THREE.MathUtils

  const count = SHELLS * SPARKS * TRAIL
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const colors = new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", positions)
  geometry.setAttribute("color", colors)
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.42, map: glowTexture, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }))
  points.frustumCulled = false
  points.visible = false
  placeInSky(points, 0, 0)
  points.quaternion.copy(stage.skyCamera.quaternion)
  scene.add(points)

  const shells: Shell[] = Array.from({ length: SHELLS }, () => ({
    kind: "ball", age: Infinity, x: 0, y: 0, from: 0, size: 1, color: new THREE.Color(), core: new THREE.Color(), ways: new Float32Array(SPARKS * TRAIL * 3),
  }))
  const boom = { strength: 0, color: new THREE.Color(1, 1, 1) }
  let untilNext = 1
  let untilYear = 3

  function drawYear(year: number, ways: Float32Array) {
    const c = document.createElement("canvas")
    c.width = 220
    c.height = 80
    const g = c.getContext("2d")!
    g.font = "bold 84px sans-serif"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText(String(year), 110, 42, 210)
    const { data } = g.getImageData(0, 0, 220, 80)
    const lit: number[] = []
    for (let i = 0; i < 220 * 80; i++) if (data[i * 4 + 3]! > 128) lit.push(i)
    const total = ways.length / 3
    for (let i = 0; i < total; i++) {
      const at = lit[Math.floor(((i + Math.random()) / total) * lit.length)] ?? 0
      ways.set([((at % 220) - 110) / 80, (40 - Math.floor(at / 220)) / 80, 0], i * 3)
    }
  }

  function launch(show: NonNullable<typeof shared.state.fireworks>) {
    const shell = shells.find((one) => one.age === Infinity)
    if (!shell) return
    const writes = !!show.year && untilYear <= 0
    const luck = Math.random()
    shell.kind = writes ? "year" : luck < 0.55 ? "ball" : luck < 0.75 ? "ring" : "willow"
    if (writes) untilYear = YEAR_EVERY
    shell.age = 0
    shell.x = writes ? 0.4 : lerp(Math.max(skyEdges.left * HALF + 1, -9), Math.min(skyEdges.right * HALF - 1, 8), Math.random())
    shell.y = writes ? 5.6 : lerp(3.2, 6, Math.random())
    shell.from = shell.x + (Math.random() - 0.5) * 1.4
    shell.size = writes ? 2.1 : lerp(1.8, 3, Math.random())
    shell.color.set(shell.kind === "willow" || writes ? GOLD : COLORS[Math.floor(Math.random() * COLORS.length)]!)
    shell.core.copy(shell.color).lerp(new THREE.Color(1, 1, 1), 0.65)
    if (writes) return drawYear(show.year!, shell.ways)
    const [tilt, spin] = [0.25 + Math.random() * 0.5, Math.random() * Math.PI]
    for (let i = 0; i < SPARKS; i++) {
      const angle = i * 2.39996
      const up = 1 - (2 * (i + 0.5)) / SPARKS
      const flat = Math.sqrt(1 - up * up)
      const speed = 0.86 + Math.random() * 0.2
      if (shell.kind === "ring") {
        const [a, b] = [Math.cos(angle) * speed, Math.sin(angle) * speed * tilt]
        shell.ways.set([a * Math.cos(spin) - b * Math.sin(spin), a * Math.sin(spin) + b * Math.cos(spin), 0], i * 3)
      } else shell.ways.set([Math.cos(angle) * flat * speed, up * speed, Math.sin(angle) * flat * speed * 0.6], i * 3)
    }
  }

  function fire(dt: number, night: number) {
    const show = shared.state.fireworks
    if (show && night > 0.9) {
      untilNext -= dt
      untilYear -= dt
      if (untilNext <= 0) {
        launch(show)
        untilNext = lerp(11, 0.6, Math.sqrt(show.strength)) * (0.5 + Math.random())
      }
    }
    let [light, any] = [0, false]
    const { array: at } = positions
    const { array: tint } = colors
    shells.forEach((shell, s) => {
      const base = s * SPARKS * TRAIL
      if (shell.age === Infinity) return
      any = true
      shell.age += dt
      const t = shell.age - RISE_SECONDS
      const life = t / LASTS[shell.kind]
      tint.fill(0, base * 4, (base + SPARKS * TRAIL) * 4)
      if (life >= 1) {
        shell.age = Infinity
        return
      }
      const put = (i: number, x: number, y: number, z: number, color: THREE.Color, strength: number) => {
        const [p, c] = [(base + i) * 3, (base + i) * 4]
        at[p] = x
        at[p + 1] = y
        at[p + 2] = z
        tint[c] = color.r
        tint[c + 1] = color.g
        tint[c + 2] = color.b
        tint[c + 3] = strength * GLARE
      }
      if (t < 0) {
        for (let i = 0; i < 26; i++) {
          const u = clamp((shell.age - i * 0.014) / RISE_SECONDS, 0, 1)
          const eased = 1 - (1 - u) ** 2
          put(i, lerp(shell.from, shell.x, eased) + (i ? (Math.random() - 0.5) * 0.05 : 0), lerp(-3.5, shell.y, eased), 0, shell.core, (1 - i / 26) ** 2 * 0.5)
        }
        return
      }
      const fade = (1 - life) ** 1.1 * night * lerp(0.04, 1, smoothstep(t, 0, 0.3))
      if (shell.kind !== "year") {
        const hit = Math.exp(-t * 3.2) * smoothstep(t, 0, 0.07)
        light += hit
        if (hit > 0.3) boom.color.copy(shell.color)
      }
      if (shell.kind === "year") {
        const open = 1 - Math.exp(-t * 4.5)
        const drop = smoothstep(life, 0.62, 1)
        for (let i = 0; i < SPARKS * TRAIL; i++) {
          const [x, y] = [shell.ways[i * 3]!, shell.ways[i * 3 + 1]!]
          const loose = (i * 0.618) % 1
          const twinkle = 0.55 + 0.45 * Math.sin(t * 13 + i * 1.7)
          put(i, shell.x + x * shell.size * open, shell.y + y * shell.size * open - drop * drop * (0.4 + loose * 1.6), 0, i % 3 ? shell.color : shell.core, twinkle * (1 - drop) * night * lerp(0.04, 1, smoothstep(t, 0, 0.35)))
        }
        return
      }
      const willow = shell.kind === "willow"
      for (let i = 0; i < SPARKS; i++) {
        for (let k = 0; k < TRAIL; k++) {
          const past = Math.max(0, t - k * (willow ? 0.11 : 0.05))
          const out = shell.size * (1 - Math.exp(-past * (willow ? 1.7 : 2.6)))
          const fall = (willow ? 0.3 : 0.16) * past * past
          const flicker = life > 0.55 ? 0.5 + 0.5 * Math.sin(t * 38 + i * 2.1) : 1
          put(
            i * TRAIL + k, shell.x + shell.ways[i * 3]! * out, shell.y + shell.ways[i * 3 + 1]! * out - fall, shell.ways[i * 3 + 2]! * out,
            t < 0.25 ? shell.core : shell.color, fade * flicker * (1 - k / TRAIL) ** 1.5,
          )
        }
      }
    })
    points.visible = any
    if (any) positions.needsUpdate = colors.needsUpdate = true
    boom.strength += (Math.min(light, 1) * night - boom.strength) * Math.min(1, dt * 14)
  }

  return { fire, boom }
}

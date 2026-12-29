import * as THREE from "three"
import type { Stage } from "./stage"

const M = 0.28, STOREY = 3 * M, SIZE = 144, HALF = SIZE / 2
const GROUND = -11.5
const ROAD = 1.1, LANE = 0.72, PAVEMENT = 0.62
export interface Weather { sun: number; clouds: number; rain: number; snow: number; glow: number; fog: number }
type Look = { grass: number; grass2: number; tree: number[]; roof: number[]; walk: number; road: number; treeSize: number; snow: number }
const LOOKS: Record<string, Look> = {
  spring: { grass: 0x6f9a45, grass2: 0x86ad55, tree: [0x7faa48, 0x94b955, 0xe9b4cb, 0x6c9a40], roof: [0xa9523a, 0x8e4634, 0x6b7078, 0x9b9288, 0x5c6570], walk: 0xa9a7a1, road: 0x4b4f56, treeSize: 0.9, snow: 0 },
  summer: { grass: 0x4f8033, grass2: 0x67933f, tree: [0x35652a, 0x437833, 0x2d5a2a, 0x55853a], roof: [0xa9523a, 0x8e4634, 0x6b7078, 0x9b9288, 0x5c6570], walk: 0xa9a7a1, road: 0x4b4f56, treeSize: 1, snow: 0 },
  autumn: { grass: 0x7b7a3a, grass2: 0x8f8445, tree: [0xb4541c, 0xc9832a, 0x96401f, 0xd1a03a, 0x6f6b2d], roof: [0x9c4d38, 0x834232, 0x62676f, 0x8f877d, 0x555d67], walk: 0x9a9791, road: 0x43474d, treeSize: 0.95, snow: 0 },
  winter: { grass: 0xdfe8f1, grass2: 0xeef3f8, tree: [0xcfdae5, 0xe6edf4, 0x6d8077, 0xb8c5d2], roof: [0xeef3f8, 0xe3eaf2, 0xf5f8fb], walk: 0xc9d2db, road: 0x6a727c, treeSize: 0.72, snow: 1 },
  thaw: { grass: 0x7b7a4a, grass2: 0x8c8857, tree: [0x7a6f56, 0x6a6350, 0x5b6a4b], roof: [0x9c4d38, 0x62676f, 0x8f877d], walk: 0x9a9791, road: 0x43474d, treeSize: 0.7, snow: 0 },
}
const WALLS = [0xe6dfd1, 0xd8c9ae, 0xcfd4d8, 0xdcb99a, 0xb9c3c9, 0xe9e4da, 0xc98f6f]

export function createCity({ world, texture, glowTexture }: Stage, season: string, middle: readonly [number, number]) {
  const look = LOOKS[season]!
  const random = (() => { let a = 11; return () => { a = (a * 16807) % 2147483647; return a / 2147483647 } })()
  const between = (a: number, b: number) => a + random() * (b - a)
  const pick = <T>(all: readonly T[]) => all[Math.floor(random() * all.length)]!
  const city = new THREE.Group()
  city.position.set(middle[0], GROUND, middle[1])
  world.add(city)
  const shared = { uHaze: { value: new THREE.Color() }, uNight: { value: 0 }, uWet: { value: 0 } }

  type House = { x: number; z: number; w: number; d: number; h: number; turn: number; wall: number; roof: number; gable: boolean }
  type Street = { at: [number, number][]; wide: number }
  const houses: House[] = [], trees: [number, number, number][] = [], parked: [number, number, number][] = [], lots: [number, number, number, number, number][] = []

  const even = (line: [number, number][]) => {
    const out: [number, number][] = [line[0]!]
    let need = 1
    for (let i = 1; i < line.length; i++) {
      let [x, z] = line[i - 1]!
      const [ex, ez] = line[i]!
      for (let left = Math.hypot(ex - x, ez - z); left >= need; left = Math.hypot(ex - x, ez - z)) {
        x += (ex - x) / left * need; z += (ez - z) / left * need
        out.push([x, z]); need = 1
      }
      need -= Math.hypot(ex - x, ez - z)
    }
    return out
  }
  const steps = Array.from({ length: SIZE * 2 + 1 }, (_, i) => i / 2 - HALF)
  const bend = (at: number, slope: number, swing: number, long: number, turn: number) => (t: number) => at + slope * t + swing * Math.sin(t / long + turn)
  const DOWN = [bend(-55, 0.05, 3, 15, 1), bend(-27, -0.12, 4, 17, 2.4), bend(10.5, 0.2, 3.4, 12, 0.5), bend(39, -0.06, 4, 16, 4), bend(60, 0.08, 3, 13, 2)]
  const OVER = [bend(-52, 0.07, 3, 14, 3), bend(-24, -0.13, 3.5, 15, 1.2), bend(16, 0.1, 3.8, 13, 5.2), bend(47, -0.05, 4, 18, 0.4)]
  const RIVER = even(steps.map((t): [number, number] => [t, bend(-12, 0.42, 3.2, 9, 2.2)(t)]))
  const avenues: Street[] = [...DOWN.map((f) => ({ at: even(steps.map((z): [number, number] => [f(z), z])), wide: ROAD })), ...OVER.map((f) => ({ at: even(steps.map((x): [number, number] => [x, f(x)])), wide: ROAD }))]
  const lanes: Street[] = []
  const joinOver = (left: (t: number) => number, right: (t: number) => number, z: number, tilt: number, bow: number) => {
    const [a, b] = [left(z), right(z + tilt)]
    lanes.push({ wide: LANE, at: even(Array.from({ length: 25 }, (_, i): [number, number] => [a + (b - a) * i / 24, z + tilt * i / 24 + Math.sin(i / 24 * Math.PI) * bow])) })
  }
  const joinDown = (top: (t: number) => number, bottom: (t: number) => number, x: number, tilt: number, bow: number) => {
    const [a, b] = [top(x), bottom(x + tilt)]
    lanes.push({ wide: LANE, at: even(Array.from({ length: 25 }, (_, i): [number, number] => [x + tilt * i / 24 + Math.sin(i / 24 * Math.PI) * bow, a + (b - a) * i / 24])) })
  }
  joinOver(DOWN[1]!, DOWN[2]!, 5.5, 4, -2.5); joinOver(DOWN[2]!, DOWN[3]!, -4, -5, 2); joinOver(DOWN[1]!, DOWN[2]!, 34, -4, 2); joinOver(DOWN[2]!, DOWN[3]!, 33, 3, -3)
  joinOver(DOWN[0]!, DOWN[1]!, -8, 5, 2); joinOver(DOWN[0]!, DOWN[1]!, 30, -3, 2); joinOver(DOWN[3]!, DOWN[4]!, 2, 6, 0); joinOver(DOWN[1]!, DOWN[2]!, -39, 3, 2)
  joinDown(OVER[1]!, OVER[2]!, 24, 3, 3); joinDown(OVER[2]!, OVER[3]!, -8, -4, 3); joinDown(OVER[0]!, OVER[1]!, 24, -3, 2); joinDown(OVER[0]!, OVER[1]!, -10, 4, -2); joinDown(OVER[1]!, OVER[2]!, -41, 3, 2)
  const streets = [...lanes, ...avenues]
  const PARKS = [[-15, 13, 8.5, 6], [26, 27, 9, 7], [-40, -36, 10, 8], [48, -36, 9, 9], [-44, 44, 9, 7]] as const
  const inPark = (x: number, z: number) => PARKS.some(([px, pz, w, d]) => ((x - px) / w) ** 2 + ((z - pz) / d) ** 2 < 1)

  const FINE = 3, CELLS = SIZE * FINE
  const taken = new Uint8Array(CELLS * CELLS)
  const cell = (x: number, z: number) => { const [i, k] = [Math.floor((x + HALF) * FINE), Math.floor((z + HALF) * FINE)]; return i < 0 || k < 0 || i >= CELLS || k >= CELLS ? -1 : k * CELLS + i }
  const stamp = (x: number, z: number, r: number) => { for (let i = -r; i <= r; i += 0.3) for (let k = -r; k <= r; k += 0.3) if (i * i + k * k <= r * r) { const at = cell(x + i, z + k); if (at >= 0) taken[at] = 1 } }
  for (const { at, wide } of streets) for (const [x, z] of at) stamp(x, z, wide + PAVEMENT + 0.25)
  for (const [x, z] of RIVER) stamp(x, z, 2.6)
  const every = (x: number, z: number, w: number, d: number, turn: number, job: (at: number) => boolean) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const [nw, nd] = [Math.ceil(w / 0.3), Math.ceil(d / 0.3)]
    for (let i = 0; i <= nw; i++) for (let k = 0; k <= nd; k++) { const [a, b] = [(i / nw - 0.5) * w, (k / nd - 0.5) * d]; if (!job(cell(x + a * c - b * s, z + a * s + b * c))) return false }
    return true
  }
  const claim = (x: number, z: number, w: number, d: number, turn: number, gap: number) => {
    if (!every(x, z, w + gap, d + gap, turn, (at) => at >= 0 && !taken[at])) return false
    every(x, z, w, d, turn, (at) => { taken[at] = 1; return true })
    return true
  }
  const build = (x: number, z: number, w: number, d: number, turn: number, floors: number, gable: boolean, gap: number) => {
    if (inPark(x, z) || !claim(x, z, w, d, turn, gap)) return false
    houses.push({ x, z, w, d, turn, h: floors * STOREY + 0.15, wall: pick(WALLS), roof: pick(gable || look.snow ? look.roof : [0x7d8187, 0x9a9a97, 0x6e7378, 0xa8a39b, 0x8b5a48]), gable })
    return true
  }
  const cosy = (x: number, z: number) => Math.sin(x * 0.071 + 1.3) + Math.sin(z * 0.083 - x * 0.03 + 0.4) > 0.15
  const directionAt = (at: [number, number][], i: number) => { const [a, b] = [at[Math.max(i - 1, 0)]!, at[Math.min(i + 1, at.length - 1)]!]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / long, (b[1] - a[1]) / long] as const }
  for (const { at, wide } of [...avenues, ...lanes]) for (const side of [-1, 1]) for (let i = 2; i < at.length - 2;) {
    const [x, z] = at[i]!, [dx, dz] = directionAt(at, i), small = cosy(x, z)
    const [w, d] = small ? [between(2.4, 3.2), between(2.1, 2.7)] : [between(4, 10), between(2.6, 3.3)]
    const off = side * (wide + PAVEMENT + (small ? between(0.9, 1.3) : 0.55) + d / 2)
    const done = build(x - dz * off, z + dx * off, w, d, Math.atan2(dz, dx), small ? 2 : Math.floor(between(3, 7)), small, 0.35)
    i += done ? Math.ceil(w / 2 + (small ? 2.2 : between(2.5, 4))) : 1
  }
  const nearest = (x: number, z: number) => {
    let [best, turn] = [Infinity, 0]
    for (const { at } of streets) for (let i = 0; i < at.length; i += 3) { const far = Math.hypot(at[i]![0] - x, at[i]![1] - z); if (far < best) { best = far; const [dx, dz] = directionAt(at, i); turn = Math.atan2(dz, dx) } }
    return turn
  }
  for (let n = 0; n < 420; n++) {
    const [x, z] = [between(-HALF, HALF), between(-HALF, HALF)]
    if (inPark(x, z)) continue
    const small = cosy(x, z), turn = nearest(x, z) + (random() > 0.6 ? Math.PI / 2 : 0)
    if (!small && random() < 0.3) {
      const [w, d] = [between(4.5, 8), 3.6]
      if (!claim(x, z, w, d, turn, 0.4)) continue
      lots.push([x, z, w, d, turn])
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      for (const b of [-1.05, 1.05]) for (let a = 0.45 - w / 2; a < w / 2 - 0.3; a += 0.78) if (random() < 0.66) parked.push([x + a * c - b * s, z + a * s + b * c, -turn])
    } else if (small) build(x, z, between(2.3, 3.1), between(2, 2.6), turn, 2, true, 1.3)
    else build(x, z, between(4, 9), between(2.7, 4.2), turn, Math.floor(between(2, 9)), false, 1.4)
  }
  const plant = (x: number, z: number, r: number) => { const at = cell(x, z); if (at >= 0 && !taken[at]) { trees.push([x, z, r]); stamp(x, z, r * 0.55) } }
  for (const { at, wide } of avenues) for (const side of [-1, 1]) for (let i = 1; i < at.length; i += 3) if (random() < 0.7) { const [dx, dz] = directionAt(at, i), off = side * (wide + PAVEMENT + 0.62); plant(at[i]![0] - dz * off, at[i]![1] + dx * off, between(0.42, 0.62)) }
  for (let i = 0; i < RIVER.length; i += 2) for (const side of [-1, 1]) if (random() < 0.75) plant(RIVER[i]![0], RIVER[i]![1] + side * between(2.9, 3.8), between(0.5, 0.85))
  const wander = ([px, pz, w, d]: (typeof PARKS)[number], t: number): [number, number] => [px + Math.cos(t) * w * 0.62 + Math.sin(t * 3) * 0.7, pz + Math.sin(t) * d * 0.62 + Math.cos(t * 2) * 0.5]
  const alley = (park: (typeof PARKS)[number]) => Array.from({ length: 49 }, (_, i) => wander(park, i / 48 * Math.PI * 2))
  for (const park of PARKS) {
    for (const [x, z] of alley(park)) stamp(x, z, 0.45)
    stamp(park[0] + 1, park[1] - 0.4, 2)
    for (let n = 0; n < 70; n++) { const [a, far] = [random() * Math.PI * 2, Math.sqrt(random())]; plant(park[0] + Math.cos(a) * far * park[2], park[1] + Math.sin(a) * far * park[3], between(0.6, 1.25)) }
  }
  for (let n = 0; n < 1300; n++) plant(between(-HALF, HALF), between(-HALF, HALF), between(0.4, 0.85))

  const posts = streets.flatMap(({ at, wide }) => at.flatMap(([x, z], i): [number, number][] => { if (i % 8 !== 4) return []; const [dx, dz] = directionAt(at, i), off = (i % 16 === 4 ? 1 : -1) * (wide + 0.3); return [[x - dz * off, z + dx * off]] }))
  const css = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`
  const PIXELS = 2048
  const paint = (g: CanvasRenderingContext2D, size: number) => { g.setTransform(size / SIZE, 0, 0, size / SIZE, size / 2, size / 2); g.lineCap = g.lineJoin = "round" }
  const trace = (g: CanvasRenderingContext2D, line: [number, number][], width: number, color: string) => { g.beginPath(); line.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.lineWidth = width; g.strokeStyle = color; g.stroke() }
  const box = (g: CanvasRenderingContext2D, x: number, z: number, w: number, d: number, turn: number) => { g.save(); g.translate(x, z); g.rotate(turn); g.fillRect(-w / 2, -d / 2, w, d); g.restore() }
  const ground = texture(PIXELS, [1, 1], (g) => {
    paint(g, PIXELS)
    g.fillStyle = css(look.grass); g.fillRect(-HALF, -HALF, SIZE, SIZE)
    g.fillStyle = css(look.grass2)
    for (let n = 0; n < 900; n++) { g.globalAlpha = 0.12 + random() * 0.25; g.beginPath(); g.ellipse(between(-HALF, HALF), between(-HALF, HALF), between(0.8, 4), between(0.6, 2.6), random() * 3, 0, 7); g.fill() }
    g.globalAlpha = 1
    const [sand, water, road] = [css(look.snow ? 0xcbd3db : 0xb9ab8e), css(look.snow ? 0xa9c3d3 : 0x3d7188), css(look.road)]
    trace(g, RIVER, 5.2, sand); trace(g, RIVER, 4.4, water)
    for (const park of PARKS) { trace(g, alley(park), 0.7, sand); g.fillStyle = sand; g.beginPath(); g.ellipse(park[0] + 1, park[1] - 0.4, 2, 1.5, 0.4, 0, 7); g.fill(); g.fillStyle = water; g.beginPath(); g.ellipse(park[0] + 1, park[1] - 0.4, 1.75, 1.25, 0.4, 0, 7); g.fill() }
    for (const [x, z, w, d, turn] of lots) { g.fillStyle = road; box(g, x, z, w, d, turn) }
    for (const { at, wide } of streets) trace(g, at, (wide + PAVEMENT) * 2, css(look.walk))
    for (const { at, wide } of streets) trace(g, at, wide * 2, road)
    g.globalAlpha = 0.8
    g.setLineDash([0.7, 0.8]); g.lineCap = "butt"
    for (const { at } of avenues) trace(g, at, 0.07, "#e4e4e0")
    g.setLineDash([])
  })
  const shade = texture(PIXELS, [1, 1], (g) => {
    g.fillStyle = "#f00"; g.fillRect(0, 0, PIXELS, PIXELS)
    paint(g, PIXELS)
    g.fillStyle = "#000"
    for (const { x, z, w, d, h, turn } of houses) for (let s = 0; s <= 1; s += 0.08) box(g, x - s * h * 0.62, z - s * h * 0.42, w, d, turn)
    for (const [x, z, r] of trees) { g.beginPath(); g.arc(x - r * 0.55, z - r * 0.4, r, 0, 7); g.fill() }
    g.globalCompositeOperation = "lighter"
    for (const [x, z] of posts) { const pool = g.createRadialGradient(x, z, 0, x, z, 2.6); pool.addColorStop(0, "#0c0"); pool.addColorStop(1, "#000"); g.fillStyle = pool; g.fillRect(x - 2.6, z - 2.6, 5.2, 5.2) }
  }, false)
  for (const one of [ground, shade]) { one.wrapS = one.wrapT = THREE.ClampToEdgeWrapping; one.generateMipmaps = true }
  const HAZE = "float far = length(vPlace.xz); float veil = 1.0 - smoothstep(46.0, 70.0, far); outgoingLight = mix(outgoingLight, uHaze, smoothstep(20.0, 80.0, far) * 0.45) * veil;\n#include <opaque_fragment>\ngl_FragColor.a = veil;"
  const dress = (material: THREE.Material, body = "", extra = "") => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, { uShade: { value: shade }, uGround: { value: ground } })
      shader.vertexShader = `varying vec3 vPlace;varying vec3 vSpot;varying vec3 vFace;varying float vSeed;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
        mat4 own = mat4(1.0); vFace = normal; vSeed = 0.0;
        #ifdef USE_INSTANCING
          own = instanceMatrix; vSeed = fract(instanceMatrix[3].x * 0.173 + instanceMatrix[3].z * 0.371);
        #endif
        vSpot = position * vec3(length(own[0].xyz), length(own[1].xyz), length(own[2].xyz));
        vPlace = (own * vec4(position, 1.0)).xyz;`)
      shader.fragmentShader = `uniform vec3 uHaze;uniform float uNight;uniform float uWet;uniform sampler2D uShade;uniform sampler2D uGround;varying vec3 vPlace;varying vec3 vSpot;varying vec3 vFace;varying float vSeed;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float band(float a, float b, float v, float w) { return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }
        ${extra}\n${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>\nvec3 shine = vec3(0.0);\n${body}`).replace("#include <opaque_fragment>", `outgoingLight += shine;\n${HAZE}`)
    }
    return material
  }
  const plane = new THREE.Mesh(new THREE.CircleGeometry(HALF, 48).rotateX(-Math.PI / 2), dress(new THREE.MeshLambertMaterial(), `
    vec2 spot = vec2(vPlace.x, -vPlace.z) / ${SIZE}.0 + 0.5; vec3 ground = texture2D(uGround, spot).rgb; vec2 lit = texture2D(uShade, spot).rg;
    diffuseColor.rgb = ground * (0.9 + noise(vPlace.xz * 4.0) * 0.18) * mix(mix(0.42, 1.0, lit.r), 1.0, max(uNight, uWet * 0.8)) * (1.0 - uWet * 0.15);
    shine = vec3(1.0, 0.62, 0.27) * lit.g * uNight * 0.6 * (0.3 + ground);`))
  ;(plane.material as THREE.MeshLambertMaterial).color.set(0xffffff)
  city.add(plane)

  const dummy = new THREE.Object3D(), tone = new THREE.Color()
  const spread = <T>(all: T[], geometry: THREE.BufferGeometry, material: THREE.Material, lay: (one: T, o: THREE.Object3D) => number) => {
    const many = new THREE.InstancedMesh(geometry, material, all.length)
    all.forEach((one, i) => {
      dummy.rotation.set(0, 0, 0)
      many.setColorAt(i, tone.set(lay(one, dummy)))
      dummy.updateMatrix(); many.setMatrixAt(i, dummy.matrix)
    })
    many.frustumCulled = false
    city.add(many)
    return many
  }
  const block = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const windows = `
    vec3 f = abs(vFace); float upright = 1.0 - step(0.5, f.y);
    float u = (f.x > 0.5 ? vSpot.z : vSpot.x) / 0.72, v = (vSpot.y - 0.08) / ${STOREY};
    vec2 id = floor(vec2(u, v)), c = fract(vec2(u, v)); float w = max(fwidth(u), fwidth(v)) * 0.7, crisp = 1.0 - smoothstep(0.25, 0.8, w);
    float pane = band(0.24, 0.76, c.x, w) * band(0.3, 0.8, c.y, w) * upright * step(0.0, v);
    float rim = band(0.2, 0.8, c.x, w) * band(0.25, 0.84, c.y, w) * upright * step(0.0, v);
    float h = hash(id + floor(vSeed * 97.0) + f.x * 13.0);
    diffuseColor.rgb *= mix(1.0, 1.14, (rim - pane) * crisp);
    diffuseColor.rgb *= 1.0 - upright * 0.1 * band(-0.02, 0.05, c.y, w) * crisp;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.06, 0.09, 0.13), vec3(0.2, 0.3, 0.4), h), pane * mix(0.45, 0.92, crisp));
    diffuseColor.rgb *= mix(1.0, 0.72 + 0.28 * smoothstep(0.0, 1.6, vSpot.y), upright);
    shine = mix(vec3(1.0, 0.68, 0.32), vec3(0.95, 0.9, 0.75), fract(h * 7.0)) * pane * step(0.58, h) * uNight * 0.85;`
  const facade = dress(new THREE.MeshLambertMaterial(), windows)
  const plain = dress(new THREE.MeshLambertMaterial())
  spread(houses, block, facade, ({ x, z, w, d, h, turn, wall }, o) => { o.rotation.y = -turn; o.position.set(x, 0, z); o.scale.set(w, h, d); return wall })
  const flat = houses.filter(({ gable }) => !gable), pitched = houses.filter(({ gable }) => gable)
  spread(flat, block, plain, ({ x, z, w, d, h, turn, roof }, o) => { o.rotation.y = -turn; o.position.set(x, h, z); o.scale.set(w - 0.16, 0.03, d - 0.16); return roof })
  const prism = new THREE.BufferGeometry()
  {
    const [a, b, c, d, e, f] = [[-0.56, 0, -0.58], [0.56, 0, -0.58], [0.56, 0, 0.58], [-0.56, 0, 0.58], [-0.56, 1, 0], [0.56, 1, 0]] as const
    prism.setAttribute("position", new THREE.BufferAttribute(new Float32Array([d, c, f, d, f, e, b, a, e, b, e, f, a, d, e, c, b, f].flat()), 3)); prism.computeVertexNormals()
  }
  spread(pitched, prism, plain, ({ x, z, w, d, h, turn, roof }, o) => { o.rotation.y = -turn; o.position.set(x, h - 0.02, z); o.scale.set(w, 1.15, d); return roof })
  const ball = new THREE.IcosahedronGeometry(1, 1)
  { const at = ball.getAttribute("position"); for (let i = 0; i < at.count; i++) { const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)], s = 1 + 0.16 * Math.sin(x * 7 + y * 5) * Math.cos(z * 6 + x * 3); at.setXYZ(i, x * s, y * s, z * s) } ball.computeVertexNormals() }
  const leaves = dress(new THREE.MeshLambertMaterial(), "diffuseColor.rgb *= 0.62 + 0.5 * smoothstep(-0.8, 0.9, vFace.y); diffuseColor.rgb *= 0.86 + 0.28 * noise(vPlace.xz * 9.0 + vPlace.y * 7.0);")
  spread(trees, ball, leaves, ([x, z, r], o) => { o.position.set(x, r * 1.25, z); o.scale.set(r * look.treeSize, r * 1.12 * look.treeSize, r * look.treeSize); return look.tree[Math.floor(Math.abs(Math.sin(x * 31 + z * 17)) * look.tree.length)]! })

  const body = (() => {
    const parts = [new THREE.BoxGeometry(0.5, 0.17, 1.22).translate(0, 0.17, 0), new THREE.BoxGeometry(0.43, 0.15, 0.66).translate(0, 0.32, -0.06), new THREE.BoxGeometry(0.4, 0.02, 0.5).translate(0, 0.405, -0.06)]
    const [at, normal, color, index]: number[][] = [[], [], [], []]
    parts.forEach((one, i) => { const base = at!.length / 3; at!.push(...one.getAttribute("position").array); normal!.push(...one.getAttribute("normal").array); for (let n = 0; n < one.getAttribute("position").count; n++) color!.push(...(i === 1 ? [0.06, 0.08, 0.11] : [1, 1, 1])); index!.push(...[...one.index!.array].map((n) => n + base)) })
    const all = new THREE.BufferGeometry(); all.setIndex(index!)
    for (const [name, list] of [["position", at!], ["normal", normal!], ["color", color!]] as const) all.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 3))
    return all
  })()
  const PAINT = [0xf2f3f5, 0x1d2127, 0xb3261e, 0x23508f, 0x9aa1a9, 0xd9dcdf, 0x3c4148, 0x2f6b4a]
  const carMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true }))
  spread(parked, body, carMaterial, ([x, z, turn], o) => { o.position.set(x, 0, z); o.rotation.y = turn; o.scale.setScalar(1); return PAINT[Math.floor(Math.abs(Math.sin(x * 13 + z * 7)) * PAINT.length)]! })
  const rides = avenues.flatMap(({ at }) => [1, -1].flatMap((way) => {
    const pace = between(1.7, 2.4), many = Math.floor(between(7, 11)), room = (at.length - 1) / many
    return Array.from({ length: many }, (_, i) => ({ at, way, pace, start: i * room + random() * (room - 2) }))
  }))
  const traffic = new THREE.InstancedMesh(body, carMaterial, rides.length)
  rides.forEach((_, i) => traffic.setColorAt(i, tone.set(pick(PAINT))))
  traffic.frustumCulled = false; city.add(traffic)
  const beams = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(rides.length * 6), 3)).setAttribute("color", new THREE.BufferAttribute(new Float32Array(rides.flatMap(() => [1, 0.95, 0.8, 1, 0.12, 0.08])), 3))
  const shineAt = (geometry: THREE.BufferGeometry, size: number, color = 0xffffff) => {
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: glowTexture, size: size * 0.6, color, vertexColors: !!geometry.getAttribute("color"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    points.frustumCulled = false; city.add(points); return points
  }
  const headlights = shineAt(beams, 2.2)
  const lampGlow = shineAt(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(posts.flatMap(([x, z]) => [x, 1.15, z])), 3)), 3.2, 0xffb45e)

  const veil = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uClouds: { value: 0 }, uDrift: { value: new THREE.Vector2() }, uTone: { value: new THREE.Color() }, uShade: { value: 0 } },
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uClouds; uniform vec2 uDrift; uniform vec3 uTone; uniform float uShade; varying vec2 vAt;
      float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float cloud(vec2 p) { p = (p - uDrift) * 0.17 + 40.0; float n = noise(p) * 0.55 + noise(p * 2.1 + 5.0) * 0.27 + noise(p * 4.3 + 11.0) * 0.12 + noise(p * 8.7 + 23.0) * 0.06; float edge = mix(0.6, 0.43, uClouds); return smoothstep(edge, edge + 0.17, n) * smoothstep(0.0, 0.15, uClouds); }
      void main() {
        float body = cloud(vAt), shade = cloud(vAt + vec2(2.6, -2.2)) * uShade, thick = body * 0.88;
        float lit = 0.8 + 0.3 * clamp(body - cloud(vAt + vec2(0.7, -0.6)) + 0.4, 0.0, 1.0);
        float alpha = thick + shade * (1.0 - thick);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uTone * lit * thick / alpha, alpha);
      }`,
  })
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), veil)
  cover.position.y = 5.5
  cover.renderOrder = 5
  city.add(cover)
  const [CLOUD_DAY, CLOUD_NIGHT, CLOUD_RAIN] = [new THREE.Color(1.05, 1.08, 1.12), new THREE.Color(0.05, 0.06, 0.09), new THREE.Color(0.5, 0.54, 0.6)]

  const [DAY, NIGHT, GREY, GLOW] = [[0.62, 0.78, 0.92], [0.03, 0.04, 0.085], [0.42, 0.47, 0.53], [0.95, 0.42, 0.16]].map(([r, g, b]) => new THREE.Color(r!, g!, b!)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color]
  function move(time: number, { sun, clouds, rain, glow }: Weather) {
    veil.uniforms.uClouds!.value = clouds
    veil.uniforms.uDrift!.value.set(time * 0.32, time * 0.12)
    veil.uniforms.uShade!.value = 0.42 * (0.4 + 0.6 * sun)
    veil.uniforms.uTone!.value.copy(CLOUD_DAY).lerp(CLOUD_RAIN, rain * 0.8).lerp(CLOUD_NIGHT, 1 - sun).lerp(GLOW, glow * 0.3)
    const overcast = Math.max(THREE.MathUtils.smoothstep(clouds, 0.4, 1) * 0.85, rain)
    shared.uNight.value = 1 - THREE.MathUtils.smoothstep(sun, 0.25, 0.8)
    shared.uWet.value = Math.max(rain, overcast)
    shared.uHaze.value.copy(DAY).lerp(GREY, overcast).multiplyScalar(sun).add(tone.copy(NIGHT).multiplyScalar(1 - sun)).lerp(GLOW, glow * 0.45)
    lampGlow.material.opacity = shared.uNight.value; headlights.material.opacity = Math.max(shared.uNight.value, rain * 0.4)
    const lights = beams.getAttribute("position") as THREE.BufferAttribute
    rides.forEach(({ at, way, pace, start }, i) => {
      const long = at.length - 1, gone = (start + time * pace) % long, s = way > 0 ? gone : long - gone
      const k = Math.min(Math.floor(s), long - 1), share = s - k, [a, b] = [at[k]!, at[k + 1]!]
      const [from, to] = [directionAt(at, k), directionAt(at, k + 1)]
      let [dx, dz] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]
      const size = Math.hypot(dx, dz) * way
      dx /= size; dz /= size
      const [x, z] = [a[0] + (b[0] - a[0]) * share - dz * 0.52, a[1] + (b[1] - a[1]) * share + dx * 0.52]
      dummy.position.set(x, 0, z); dummy.rotation.set(0, Math.atan2(dx, dz), 0); dummy.scale.setScalar(1); dummy.updateMatrix(); traffic.setMatrixAt(i, dummy.matrix)
      lights.setXYZ(i * 2, x + dx * 0.66, 0.22, z + dz * 0.66); lights.setXYZ(i * 2 + 1, x - dx * 0.66, 0.22, z - dz * 0.66)
    })
    traffic.instanceMatrix.needsUpdate = lights.needsUpdate = true
  }
  return { group: city, move }
}

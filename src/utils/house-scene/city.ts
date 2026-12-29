import * as THREE from "three"
import type { Stage } from "./stage"

const M = 0.28, BLOCK = 17, SIDE = 4, TILE = BLOCK * SIDE, AROUND = 2, STOREY = 3 * M
const GROUND = -11.5
const ROAD = 1.1, WALK = 1.75
export interface Weather { sun: number; clouds: number; rain: number; snow: number; glow: number }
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

  type House = { x: number; z: number; w: number; d: number; h: number; wall: number; roof: number; gable?: boolean }
  const houses: House[] = [], trees: [number, number, number][] = [], parked: [number, number, number][] = []
  const wood = (x: number, z: number, s = 1) => { for (let i = 0; i < 2; i++) trees.push([x + between(-0.3, 0.3) * s, z + between(-0.3, 0.3) * s, between(0.45, 0.66) * s]) }
  const put = (x: number, z: number, w: number, d: number, floors: number, gable = false) => {
    houses.push({ x, z, w, d, h: floors * STOREY + 0.15, wall: pick(WALLS), roof: pick(gable ? look.roof : look.snow ? look.roof : [0x7d8187, 0x9a9a97, 0x6e7378, 0xa8a39b]), gable })
  }
  const KINDS = ["rows", "houses", "ring", "park", "ring", "houses", "park", "rows", "houses", "ring", "rows", "ring", "tower", "park", "houses", "ring"]
  for (let i = 0; i < SIDE; i++) for (let k = 0; k < SIDE; k++) {
    const [cx, cz, kind] = [(i + 0.5) * BLOCK, (k + 0.5) * BLOCK, i === 0 && k === 0 ? "park" : KINDS[i * SIDE + k]!]
    if (kind === "ring") {
      const f = Math.floor(between(4, 7))
      put(cx, cz - 4.9, 13, 3.1, f); put(cx, cz + 4.9, 13, 3.1, f - 1); put(cx - 5, cz, 3, 6.2, f); if (random() > 0.4) put(cx + 5, cz, 3, 6.2, f - 1)
      for (let n = 0; n < 5; n++) wood(cx + between(-2.6, 2.6), cz + between(-2.4, 2.4))
    } else if (kind === "rows") {
      for (const z of [-4.6, 0.2]) put(cx - 0.6, cz + z, 11, 2.7, Math.floor(between(4, 7)))
      for (let n = 0; n < 8; n++) wood(cx - 6 + n * 1.65, cz - 2.2)
      for (let n = 0; n < 15; n++) if (random() < 0.72) { parked.push([cx - 5.6 + n * 0.78, cz + 4, 0]); }
      for (let n = 0; n < 15; n++) if (random() < 0.6) parked.push([cx - 5.6 + n * 0.78, cz + 6, 0])
    } else if (kind === "houses") {
      for (const x of [-4.6, 0, 4.6]) for (const z of [-4.4, 4.4]) { put(cx + x + between(-0.3, 0.3), cz + z, between(2.5, 3.1), between(2.2, 2.7), 2, true); wood(cx + x + 1.9, cz + z * 0.45, 0.8); wood(cx + x - 1.2, cz + between(-1.2, 1.2), 0.7); if (random() > 0.4) parked.push([cx + x + 2.05, cz + z * 1.05, 0]) }
    } else if (kind === "tower") {
      put(cx - 3, cz - 2.6, 4.6, 4.6, 8); put(cx + 3.6, cz + 3.4, 5.6, 4.2, 3); put(cx + 3.8, cz - 3.8, 4, 4, 6)
      for (let n = 0; n < 6; n++) wood(cx - 5.5 + n * 0.9, cz + between(2, 6))
    } else for (let n = 0; n < 30; n++) { const [x, z] = [between(-6, 6), between(-6, 6)]; if (Math.abs(x - z) > 0.9 && Math.abs(x + z) > 0.9 && Math.hypot(x, z) > 2.1) wood(cx + x, cz + z, between(0.85, 1.35)) }
    for (let n = 0; n < 5; n++) { const at = -5.4 + n * 2.7; wood(cx + at, cz - 7.15, 0.62); wood(cx + at, cz + 7.15, 0.62); wood(cx - 7.15, cz + at, 0.62); wood(cx + 7.15, cz + at, 0.62) }
  }
  const PIXELS = 1024, k = PIXELS / TILE
  const shade = texture(PIXELS, [1, 1], (g) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, PIXELS, PIXELS); g.fillStyle = "#000"
    for (const dx of [0, -TILE, TILE]) for (const dz of [0, -TILE, TILE]) {
      for (const { x, z, w, d, h } of houses) for (let s = 0; s <= 1; s += 0.04) g.fillRect((x - w / 2 + dx - s * h * 0.62) * k, (z - d / 2 + dz - s * h * 0.42) * k, w * k, d * k)
      for (const [x, z, r] of trees) { g.beginPath(); g.ellipse((x + dx - r * 0.55) * k, (z + dz - r * 0.4) * k, r * k, r * k, 0, 0, 7); g.fill() }
    }
  }, false)
  shade.generateMipmaps = true
  const HAZE = "float far = length(vPlace.xz); float veil = 1.0 - smoothstep(38.0, 112.0, far); outgoingLight = mix(outgoingLight, uHaze, smoothstep(20.0, 100.0, far) * 0.45) * veil;\n#include <opaque_fragment>\ngl_FragColor.a = veil;"
  const dress = (material: THREE.Material, body = "", extra = "") => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, { uShade: { value: shade } })
      shader.vertexShader = `varying vec3 vPlace;varying vec3 vSpot;varying vec3 vFace;varying float vSeed;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
        mat4 own = mat4(1.0); vFace = normal; vSeed = 0.0;
        #ifdef USE_INSTANCING
          own = instanceMatrix; vSeed = fract(instanceMatrix[3].x * 0.173 + instanceMatrix[3].z * 0.371);
        #endif
        vSpot = position * vec3(length(own[0].xyz), length(own[1].xyz), length(own[2].xyz));
        vPlace = (own * vec4(position, 1.0)).xyz;`)
      shader.fragmentShader = `uniform vec3 uHaze;uniform float uNight;uniform float uWet;uniform sampler2D uShade;varying vec3 vPlace;varying vec3 vSpot;varying vec3 vFace;varying float vSeed;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float band(float a, float b, float v, float w) { return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }
        ${extra}\n${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>\nvec3 shine = vec3(0.0);\n${body}`).replace("#include <opaque_fragment>", `outgoingLight += shine;\n${HAZE}`)
    }
    return material
  }
  const lin = (hex: number) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})` }
  const plane = new THREE.Mesh(new THREE.CircleGeometry(125, 48).rotateX(-Math.PI / 2), dress(new THREE.MeshLambertMaterial(), `
    vec2 p = vPlace.xz; vec2 q = mod(p, ${BLOCK}.0); vec2 r = min(q, ${BLOCK}.0 - q);
    vec2 e2 = fwidth(p) * 0.75; float e = max(max(e2.x, e2.y), 0.004);
    vec2 cell = floor(p / ${BLOCK}.0); float near = min(r.x, r.y), other = max(r.x, r.y);
    vec3 grass = mix(${lin(look.grass)}, ${lin(look.grass2)}, noise(p * 1.7) * 0.6 + noise(p * 7.0) * 0.4);
    vec2 inner = q - ${BLOCK / 2}; float diagonal = min(abs(inner.x - inner.y), abs(inner.x + inner.y));
    vec2 tile = mod(cell, 4.0);
    float park = max(max(step(length(tile), 0.1), step(length(tile - vec2(0.0, 3.0)), 0.1)), max(step(length(tile - vec2(1.0, 2.0)), 0.1), step(length(tile - vec2(3.0, 1.0)), 0.1)));
    float path = park * max(1.0 - smoothstep(0.42 - e, 0.42 + e, diagonal), band(1.25, 1.75, length(inner), e));
    vec3 ground = mix(grass, ${lin(look.snow ? 0xcbd3db : 0xb9ab8e)}, path);
    float rows = max(step(length(tile - vec2(1.0, 3.0)), 0.1), step(length(tile - vec2(2.0, 2.0)), 0.1));
    float lot = rows * band(-6.4, 6.4, inner.x, e) * band(3.2, 6.8, inner.y, e);
    ground = mix(ground, ${lin(look.road)} * 1.25, lot);
    ground = mix(ground, vec3(0.75), lot * band(-0.03, 0.03, mod(inner.x + 6.0, 0.78) - 0.39, e) * (1.0 - band(4.65, 5.35, inner.y, e)) * 0.8);
    float slab = band(-0.02, 0.02, min(mod(p.x, 0.42), mod(p.y, 0.42)) - 0.02, e);
    vec3 walk = ${lin(look.walk)} * (1.0 - slab * 0.18) * (0.92 + noise(p * 5.0) * 0.12);
    float onWalk = 1.0 - smoothstep(${WALK} - e, ${WALK} + e, near), onRoad = 1.0 - smoothstep(${ROAD} - e, ${ROAD} + e, near);
    float kerb = band(${ROAD - 0.03}, ${ROAD + 0.04}, near, e);
    vec3 asphalt = ${lin(look.road)} * (0.85 + noise(p * 3.0) * 0.2);
    ${look.snow ? `asphalt = mix(asphalt, vec3(0.78, 0.83, 0.88), smoothstep(0.25, 0.0, abs(abs(near - 0.55) - 0.5)) * 0.55);` : ""}
    float along = r.x < r.y ? p.y : p.x, clear = step(2.75, other);
    float dash = band(-0.028, 0.028, near, e) * step(0.5, fract(along / 1.3)) * clear;
    float zebra = band(1.9, 2.5, other, e) * step(0.5, fract((r.x < r.y ? p.x : p.y) / 0.3)) * step(near, ${ROAD});
    float stop = band(2.6, 2.68, other, e) * step(near, ${ROAD});
    asphalt = mix(asphalt, vec3(0.85), max(max(dash, zebra), stop) * 0.85);
    ground = mix(ground, walk, onWalk); ground = mix(ground, vec3(0.62), kerb); ground = mix(ground, asphalt, onRoad * (1.0 - kerb));
    float lit = texture2D(uShade, vec2(p.x, -p.y) / ${TILE}.0).r;
    diffuseColor.rgb = ground * mix(mix(0.42, 1.0, lit), 1.0, max(uNight, uWet * 0.8)) * (1.0 - uWet * 0.25 * onWalk);
    float l = mod(along, 8.5) - 4.25; float pool = exp(-(pow(near - 1.4, 2.0) + l * l) * 0.55) * step(near, 6.0);
    shine = vec3(1.0, 0.62, 0.27) * pool * uNight * 0.55 * (0.35 + ground);`))
  ;(plane.material as THREE.MeshLambertMaterial).color.set(0xffffff)
  city.add(plane)

  const dummy = new THREE.Object3D(), tone = new THREE.Color()
  const spread = <T>(all: T[], geometry: THREE.BufferGeometry, material: THREE.Material, lay: (one: T, o: THREE.Object3D) => number, reach = AROUND) => {
    const spots: [number, number][] = []
    for (let i = -reach; i < reach; i++) for (let k = -reach; k < reach; k++) spots.push([i * TILE, k * TILE])
    const many = new THREE.InstancedMesh(geometry, material, all.length * spots.length)
    let n = 0
    for (const [x, z] of spots) for (const one of all) {
      dummy.rotation.set(0, 0, 0)
      const color = lay(one, dummy)
      dummy.position.x += x; dummy.position.z += z; dummy.updateMatrix()
      many.setMatrixAt(n, dummy.matrix); many.setColorAt(n++, tone.set(color))
    }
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
  spread(houses, block, facade, ({ x, z, w, d, h, wall }, o) => { o.position.set(x, 0, z); o.scale.set(w, h, d); return wall })
  const flat = houses.filter(({ gable }) => !gable), pitched = houses.filter(({ gable }) => gable)
  spread(flat, block, plain, ({ x, z, w, d, h, roof }, o) => { o.position.set(x, h, z); o.scale.set(w - 0.16, 0.03, d - 0.16); return roof })
  const prism = new THREE.BufferGeometry()
  {
    const [a, b, c, d, e, f] = [[-0.56, 0, -0.58], [0.56, 0, -0.58], [0.56, 0, 0.58], [-0.56, 0, 0.58], [-0.56, 1, 0], [0.56, 1, 0]] as const
    prism.setAttribute("position", new THREE.BufferAttribute(new Float32Array([d, c, f, d, f, e, b, a, e, b, e, f, a, d, e, c, b, f].flat()), 3)); prism.computeVertexNormals()
  }
  spread(pitched, prism, plain, ({ x, z, w, d, h, roof }, o) => { o.position.set(x, h - 0.02, z); o.scale.set(w, 1.15, d); return roof })
  const ball = new THREE.IcosahedronGeometry(1, 1)
  { const at = ball.getAttribute("position"); for (let i = 0; i < at.count; i++) { const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)], s = 1 + 0.16 * Math.sin(x * 7 + y * 5) * Math.cos(z * 6 + x * 3); at.setXYZ(i, x * s, y * s, z * s) } ball.computeVertexNormals() }
  const leaves = dress(new THREE.MeshLambertMaterial(), "diffuseColor.rgb *= 0.62 + 0.5 * smoothstep(-0.8, 0.9, vFace.y); diffuseColor.rgb *= 0.86 + 0.28 * noise(vPlace.xz * 9.0 + vPlace.y * 7.0);")
  spread(trees, ball, leaves, ([x, z, r], o) => { o.position.set(x, r * 1.25, z); o.scale.set(r * look.treeSize, r * 1.12 * look.treeSize, r * look.treeSize); return look.tree[Math.floor(Math.abs(Math.sin(x * 31 + z * 17)) * look.tree.length)]! })

  const towers: House[] = Array.from({ length: 34 }, () => { const [a, far] = [random() * Math.PI * 2, between(48, 98)]; return { x: (Math.round(Math.cos(a) * far / BLOCK) + 0.5) * BLOCK + between(-3, 3), z: (Math.round(Math.sin(a) * far / BLOCK) + 0.5) * BLOCK + between(-3, 3), w: between(3.5, 6), d: between(3.5, 6), h: between(8, 24) * STOREY * 0.62, wall: pick([0xb9c3c9, 0x9fb0bd, 0xcfd4d8, 0xd8c9ae]), roof: 0 } })
  const skyline = new THREE.InstancedMesh(block, facade, towers.length)
  towers.forEach(({ x, z, w, d, h, wall }, i) => { dummy.position.set(x, 0, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(w, h, d); dummy.updateMatrix(); skyline.setMatrixAt(i, dummy.matrix); skyline.setColorAt(i, tone.set(wall)) })
  skyline.frustumCulled = false; city.add(skyline)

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
  spread(parked, body, carMaterial, ([x, z], o) => { o.position.set(x, 0, z); o.scale.setScalar(1); return PAINT[Math.floor(Math.abs(Math.sin(x * 13 + z * 7)) * PAINT.length)]! }, 1)
  const REACH = 70
  const rides = Array.from({ length: 110 }, (_, i) => ({ line: Math.round(between(-3, 3)) * BLOCK, start: random() * REACH * 2, pace: between(1.6, 2.6), across: i % 2 === 0, back: random() > 0.5 }))
  const traffic = new THREE.InstancedMesh(body, carMaterial, rides.length)
  rides.forEach((_, i) => traffic.setColorAt(i, tone.set(pick(PAINT))))
  traffic.frustumCulled = false; city.add(traffic)
  const beams = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(rides.length * 6), 3)).setAttribute("color", new THREE.BufferAttribute(new Float32Array(rides.flatMap(() => [1, 0.95, 0.8, 1, 0.12, 0.08])), 3))
  const shineAt = (geometry: THREE.BufferGeometry, size: number, color = 0xffffff) => {
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: glowTexture, size: size * 0.6, color, vertexColors: !!geometry.getAttribute("color"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    points.frustumCulled = false; city.add(points); return points
  }
  const headlights = shineAt(beams, 2.2)
  const posts: number[] = []
  for (let i = -5; i <= 5; i++) for (let k = -10; k < 10; k++) for (const s of [-1, 1]) { posts.push(i * BLOCK + s * 1.4, 1.15, k * 8.5 + 4.25); posts.push(k * 8.5 + 4.25, 1.15, i * BLOCK + s * 1.4) }
  const lampGlow = shineAt(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(posts), 3)), 3.2, 0xffb45e)

  const [DAY, NIGHT, GREY, GLOW] = [[0.62, 0.78, 0.92], [0.03, 0.04, 0.085], [0.42, 0.47, 0.53], [0.95, 0.42, 0.16]].map(([r, g, b]) => new THREE.Color(r!, g!, b!)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color]
  function move(time: number, { sun, clouds, rain, glow }: Weather) {
    const cover = Math.max(THREE.MathUtils.smoothstep(clouds, 0.4, 1) * 0.85, rain)
    shared.uNight.value = 1 - THREE.MathUtils.smoothstep(sun, 0.25, 0.8)
    shared.uWet.value = Math.max(rain, cover)
    shared.uHaze.value.copy(DAY).lerp(GREY, cover).multiplyScalar(sun).add(tone.copy(NIGHT).multiplyScalar(1 - sun)).lerp(GLOW, glow * 0.45)
    lampGlow.material.opacity = shared.uNight.value; headlights.material.opacity = Math.max(shared.uNight.value, rain * 0.4)
    const lights = beams.getAttribute("position") as THREE.BufferAttribute
    rides.forEach(({ line, start, pace, across, back }, i) => {
      const way = back ? -1 : 1, at = way * (((start + time * pace) % (REACH * 2)) - REACH), side = 0.52 * way
      const [x, z] = across ? [at, line + side] : [line - side, at]
      dummy.position.set(x, 0, z); dummy.rotation.set(0, across ? (back ? -Math.PI / 2 : Math.PI / 2) : back ? Math.PI : 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); traffic.setMatrixAt(i, dummy.matrix)
      const nose = 0.66 * way
      lights.setXYZ(i * 2, x + (across ? nose : 0), 0.22, z + (across ? 0 : nose)); lights.setXYZ(i * 2 + 1, x - (across ? nose : 0), 0.22, z - (across ? 0 : nose))
    })
    traffic.instanceMatrix.needsUpdate = lights.needsUpdate = true
  }
  return { group: city, move }
}

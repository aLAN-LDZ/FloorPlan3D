import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { BOUNDS, CM, H, HIGHEST, ROOMS, wx, wy, wz } from "./plan"

const COLUMNS = 5
const ROWS = Math.ceil(ROOMS.length / COLUMNS)
const [NEAR, FAR] = [0.03, 2.2]

export const lampSpread = (index: number, x: number, z: number) => {
  const reach = Math.max(...ROOMS[index]!.inside.flatMap(([x0, x1, z0, z1]) => [Math.abs(wx(x0) - x), Math.abs(wx(x1) - x), Math.abs(wz(z0) - z), Math.abs(wz(z1) - z)]))
  return THREE.MathUtils.clamp((reach + 0.1) / (120 * CM), 1, 3.2)
}

export function createLampShadows(coarse: boolean) {
  const tile = coarse ? 384 : 640
  const target = new THREE.WebGLRenderTarget(COLUMNS * tile, ROWS * tile, { format: THREE.RedFormat, generateMipmaps: false })
  const depth = new THREE.DepthTexture(COLUMNS * tile, ROWS * tile, THREE.UnsignedIntType)
  depth.compareFunction = THREE.LessEqualCompare
  depth.minFilter = depth.magFilter = THREE.LinearFilter
  target.depthTexture = depth

  function paint(renderer: THREE.WebGLRenderer, geometry: THREE.BufferGeometry, lamps: readonly THREE.Vector4[]) {
    const scene = new THREE.Scene()
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    scene.add(new THREE.Mesh(geometry, material))
    const camera = new THREE.PerspectiveCamera(90, 1, NEAR, FAR)
    camera.up.set(0, 0, -1)
    const before = { target: renderer.getRenderTarget(), shadows: renderer.shadowMap.autoUpdate }
    renderer.shadowMap.autoUpdate = false
    target.scissorTest = true
    lamps.forEach(({ x, y, z, w }, i) => {
      camera.fov = THREE.MathUtils.radToDeg(Math.atan(w)) * 2
      camera.updateProjectionMatrix()
      camera.position.set(x, y, z)
      camera.lookAt(x, y - 1, z)
      const area = [(i % COLUMNS) * tile, Math.floor(i / COLUMNS) * tile, tile, tile] as const
      target.viewport.set(...area)
      target.scissor.set(...area)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    })
    renderer.setRenderTarget(before.target)
    renderer.shadowMap.autoUpdate = before.shadows
    material.dispose()
  }

  const taps = coarse ? [[-0.9, -0.5], [0.5, -0.9], [0.9, 0.5], [-0.5, 0.9]]
    : [[-0.33, -0.2], [0.2, -0.45], [0.5, 0.2], [-0.2, 0.55], [-0.95, 0.1], [0.05, -1], [1, -0.15], [0.35, 0.95]]
  const glsl = `
    uniform sampler2DShadow uLampDepth;
    float lampShade(int room, vec4 lamp, vec3 at) {
      float drop = lamp.y - at.y;
      if (drop < ${(NEAR * 1.2).toFixed(3)}) return 1.0;
      vec2 seen = vec2(at.x - lamp.x, lamp.z - at.z) / (drop * lamp.w);
      float edge = max(abs(seen.x), abs(seen.y));
      if (edge > 0.97) return 1.0;
      vec2 cell = vec2(float(room % ${COLUMNS}), float(room / ${COLUMNS}));
      float reach = ${(FAR / (FAR - NEAR)).toFixed(6)} - ${(FAR * NEAR / (FAR - NEAR)).toFixed(6)} / (drop - 0.006);
      float lit = 0.0;
      ${taps.map(([x, y]) => `lit += texture(uLampDepth, vec3((cell + clamp((seen + vec2(${x!.toFixed(2)}, ${y!.toFixed(2)}) * 0.013) * 0.5 + 0.5, 0.004, 0.996)) / vec2(${COLUMNS}.0, ${ROWS}.0), reach));`).join("\n      ")}
      return mix(lit / ${taps.length}.0, 1.0, smoothstep(0.85, 0.97, edge));
    }`
  return { depth, paint, glsl, dispose: () => target.dispose() }
}

export function gather(root: THREE.Object3D, world: THREE.Object3D, wanted: (material: THREE.Material) => boolean) {
  world.updateMatrixWorld(true)
  const toIsland = world.matrixWorld.clone().invert()
  const parts: THREE.BufferGeometry[] = []
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.userData.loose || !wanted(o.material)) return
    const flat = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    const part = new THREE.BufferGeometry().setAttribute("position", flat.getAttribute("position").clone())
    parts.push(part.applyMatrix4(toIsland.clone().multiply(o.matrixWorld)))
  })
  return mergeGeometries(parts)!
}

const VOXEL = 12
const LOW = -42
const [X0, Z0] = [BOUNDS[0] - VOXEL, BOUNDS[2] - VOXEL]
const [NX, NY, NZ] = [BOUNDS[1] - X0, HIGHEST - LOW, BOUNDS[3] - Z0].map((one) => Math.ceil(one / VOXEL) + 1) as [number, number, number]
const [ORIGIN, SIZE] = [
  new THREE.Vector3(wx(X0), wy(LOW), wz(Z0)),
  new THREE.Vector3(NX * VOXEL * CM, NY * VOXEL * CM, NZ * VOXEL * CM),
]

function fillVoxels(geometry: THREE.BufferGeometry) {
  const filled = new Uint8Array(NX * NY * NZ)
  const at = geometry.getAttribute("position").array
  const cell = VOXEL * CM
  const step = cell * 0.6
  for (let t = 0; t < at.length; t += 9) {
    const [ax, ay, az] = [at[t]! - ORIGIN.x, at[t + 1]! - ORIGIN.y, at[t + 2]! - ORIGIN.z]
    const [bx, by, bz] = [at[t + 3]! - at[t]!, at[t + 4]! - at[t + 1]!, at[t + 5]! - at[t + 2]!]
    const [cx, cy, cz] = [at[t + 6]! - at[t]!, at[t + 7]! - at[t + 1]!, at[t + 8]! - at[t + 2]!]
    const n = Math.max(1, Math.ceil(Math.hypot(bx, by, bz) / step))
    const m = Math.max(1, Math.ceil(Math.hypot(cx, cy, cz) / step))
    for (let i = 0; i <= n; i++) {
      const u = i / n
      for (let j = 0; j <= m; j++) {
        const v = j / m * (1 - u)
        const x = Math.floor((ax + bx * u + cx * v) / cell)
        const y = Math.floor((ay + by * u + cy * v) / cell)
        const z = Math.floor((az + bz * u + cz * v) / cell)
        if (x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ) filled[x + NX * (y + NY * z)] = 1
      }
    }
  }
  return filled
}

function blur(from: Float32Array, reach: number) {
  const strides = [[1, NX, NY * NZ], [NX, NY, NX * NZ], [NX * NY, NZ, NX * NY]] as const
  const line = new Float32Array(Math.max(NX, NY, NZ))
  for (let pass = 0; pass < 2; pass++) {
    strides.forEach(([stride, length, lines], axis) => {
      for (let l = 0; l < lines; l++) {
        const start = axis === 0 ? l * NX : axis === 1 ? (l % NX) + Math.floor(l / NX) * NX * NY : l
        let sum = 0
        for (let i = 0; i < length; i++) line[i] = from[start + i * stride]!
        for (let i = 0; i < reach; i++) sum += line[i]!
        for (let i = 0; i < length; i++) {
          if (i + reach < length) sum += line[i + reach]!
          if (i - reach - 1 >= 0) sum -= line[i - reach - 1]!
          from[start + i * stride] = sum / (reach * 2 + 1)
        }
      }
    })
  }
  return from
}

function cornerMap(filled: Uint8Array) {
  const [close, wide] = [blur(Float32Array.from(filled), 1), blur(Float32Array.from(filled), 2)]
  const data = new Uint8Array(filled.length * 2)
  for (let i = 0; i < filled.length; i++) {
    data[i * 2] = Math.min(close[i]! * 255, 255)
    data[i * 2 + 1] = Math.min(wide[i]! * 255, 255)
  }
  const map = new THREE.Data3DTexture(data, NX, NY, NZ)
  map.format = THREE.RGFormat
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return map
}

export interface Pane { at: THREE.Vector3; half: THREE.Vector3; area: number }

function skyMap(filled: Uint8Array, panes: readonly Pane[]) {
  const data = new Uint8Array(NX * NZ * 2 * 4)
  const cell = VOXEL * CM
  ;([H.ground, H.upper] as const).forEach((floor, level) => {
    const y = Math.floor((floor + 125 - LOW) / VOXEL)
    const wall = (x: number, z: number) => filled[x + NX * (y + NY * z)]! > 0
    const mine = panes.filter(({ at }) => (at.y > wy(H.upper - 12) ? 1 : 0) === level)
    let sums = new Float32Array(NX * NZ * 3)
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      if (wall(x, z)) continue
      for (const { at, half, area } of mine) for (const side of [-0.7, 0, 0.7]) {
        const [gx, gz] = [(at.x + half.x * side - ORIGIN.x) / cell - 0.5, (at.z + half.z * side - ORIGIN.z) / cell - 0.5]
        const [dx, dz] = [gx - x, gz - z]
        const far = Math.hypot(dx, dz)
        const steps = Math.floor(far - 3.2)
        let clear = true
        for (let s = 1; s <= steps && clear; s++) clear = !wall(Math.round(x + dx * s / far), Math.round(z + dz * s / far))
        if (!clear) continue
        const metres = far * VOXEL / 100
        const share = area / 3 / (metres * metres + 0.8)
        const i = (x + z * NX) * 3
        sums[i]! += share
        sums[i + 1]! += share * dx / Math.max(far, 1)
        sums[i + 2]! += share * dz / Math.max(far, 1)
      }
    }
    for (let pass = 0; pass < 3; pass++) {
      const next = new Float32Array(sums.length)
      for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) {
        const solid = wall(x, z)
        let weight = 0
        const total = [0, 0, 0]
        for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) {
          const i = (x + j + (z + k) * NX) * 3
          if (wall(x + j, z + k) && (!solid || !sums[i])) continue
          weight++
          for (let c = 0; c < 3; c++) total[c]! += sums[i + c]!
        }
        if (weight) for (let c = 0; c < 3; c++) next[(x + z * NX) * 3 + c] = total[c]! / weight
      }
      sums = next
    }
    for (let i = 0; i < NX * NZ; i++) {
      const [sum, dx, dz] = [sums[i * 3]!, sums[i * 3 + 1]!, sums[i * 3 + 2]!]
      const [ox, oz] = sum ? [dx / sum, dz / sum] : [0, 0]
      data.set([(1 - Math.exp(-sum * 0.8)) * 255, (ox * 0.5 + 0.5) * 255, (oz * 0.5 + 0.5) * 255, 255], (i + level * NX * NZ) * 4)
    }
  })
  const map = new THREE.DataTexture(data, NX, NZ * 2)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

export function bakeRooms(geometry: THREE.BufferGeometry, panes: readonly Pane[]) {
  const filled = fillVoxels(geometry)
  return { corners: cornerMap(filled), sky: skyMap(filled, panes) }
}

const vec = ({ x, y, z }: THREE.Vector3) => `vec3(${[x, y, z].map((one) => one.toFixed(5)).join(", ")})`
export const shadeGlsl = `
  uniform highp sampler3D uCorners;
  uniform sampler2D uSky;
  uniform float uInside;
  float corner(vec3 at, vec3 facing) {
    float close = textureLod(uCorners, (at + facing * ${(15 * CM).toFixed(4)} - ${vec(ORIGIN)}) / ${vec(SIZE)}, 0.0).r;
    float wide = textureLod(uCorners, (at + facing * ${(38 * CM).toFixed(4)} - ${vec(ORIGIN)}) / ${vec(SIZE)}, 0.0).g;
    return clamp(1.12 - max(close - 0.2, 0.0) * 1.15 - max(wide - 0.07, 0.0) * 1.4, 0.35, 1.0);
  }
  float daylight(vec3 at, vec3 facing) {
    vec2 plan = (at.xz + facing.xz * 0.06 - vec2(${ORIGIN.x.toFixed(5)}, ${ORIGIN.z.toFixed(5)})) / vec2(${SIZE.x.toFixed(5)}, ${SIZE.z.toFixed(5)});
    vec3 sky = textureLod(uSky, vec2(plan.x, (clamp(plan.y, 0.01, 0.99) + (at.y > ${wy(H.upper - 12).toFixed(4)} ? 1.0 : 0.0)) * 0.5), 0.0).rgb;
    float turned = dot(facing.xz, sky.gb * 2.0 - 1.0);
    return 0.42 + 1.05 * sky.r * (0.72 + 0.5 * turned + 0.12 * facing.y);
  }`

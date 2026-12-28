import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { fuse } from "../fuse"
import { mat, mesh, type Stage } from "../stage"
import { circle, createShell, mirrored, patch, range, soft, strip, type Curve, type Project } from "./car-shell"

type Outline = readonly (readonly [number, number])[]
const METRE = 0.5147

export interface CarShape {
  paint: number
  rims: number
  spokes: number
  axles: readonly [rear: number, front: number]
  tyre: number
  rim: number
  arch: number
  sill: number
  body: { front: Curve; rear: Curve; turn: readonly [number, number]; wide: Curve; shoulder: Curve; top: Curve }
  cabin: { base: number; front: Curve; rear: Curve; turn: readonly [number, number]; wide: Curve; shoulder: Curve; top: Curve }
  windows: { all: Outline; panes: Outline[] }
  windscreen: Outline
  rearScreen: Outline
  mask: Outline
  slats: number
  headlamp: Outline
  eyes: Outline
  eye: number
  tail: Outline
  tailGlow: Outline
  grilles: Outline[]
  diffuser: Outline
  exhaust: [x: number, y: number]
  plates: [front: number, rear: number]
  doors: Outline[]
  handles: Outline
  bonnet: Outline
  mirror: [z: number, y: number]
  emblems: [bonnet: [z: number], rear: number]
  rugged: boolean
  charging?: [number, number]
}

export const SEDAN: CarShape = {
  paint: 0x08090c, rims: 0xc3cad2, spokes: 5, axles: [-1.274, 1.536], tyre: 0.326, rim: 0.238, arch: 0.362, sill: 0.18,
  body: {
    front: [[0.18, 2.24], [0.28, 2.295], [0.42, 2.312], [0.58, 2.3], [0.7, 2.265], [0.8, 2.2]],
    rear: [[0.18, 2.2], [0.3, 2.28], [0.48, 2.312], [0.66, 2.3], [0.76, 2.255], [0.92, 2.225], [1.02, 2.245]],
    turn: [-1.3, 1.25],
    wide: [[0, 0.845], [0.06, 0.872], [0.13, 0.888], [0.3, 0.884], [0.52, 0.895], [0.7, 0.906], [0.79, 0.905], [0.84, 0.893], [0.92, 0.88], [0.97, 0.866], [1, 0.838]],
    shoulder: [[-2.24, 1.005], [-1.6, 1.0], [-0.8, 0.975], [0.2, 0.955], [0.9, 0.935], [1.5, 0.89], [1.9, 0.842], [2.19, 0.775]],
    top: [[-2.24, 1.045], [-2.15, 1.052], [-1.6, 1.06], [-1, 1.0], [0.5, 0.98], [0.86, 0.995], [1.4, 0.96], [1.85, 0.893], [2.19, 0.79]],
  },
  cabin: {
    base: 0.9,
    front: [[0.9, 1.02], [1.0, 0.82], [1.2, 0.44], [1.34, 0.16]], rear: [[0.9, 1.9], [1.05, 1.64], [1.2, 1.35], [1.34, 1.04]], turn: [-0.62, -0.3],
    wide: [[0, 0.79], [0.3, 0.745], [0.6, 0.698], [0.85, 0.654], [0.95, 0.614], [1, 0.565]],
    shoulder: [[-1.1, 1.325], [-0.7, 1.35], [-0.2, 1.355], [0.18, 1.335]],
    top: [[-1.06, 1.335], [-0.85, 1.385], [-0.35, 1.429], [-0.05, 1.41], [0.17, 1.345]],
  },
  windows: {
    all: [[0.66, 0.965], [0.4, 1.12], [0.14, 1.245], [-0.08, 1.305], [-0.35, 1.325], [-0.65, 1.315], [-0.92, 1.265], [-1.12, 1.185], [-1.27, 1.09], [-1.24, 1.045], [-1.12, 1.02], [-1.0, 1.0], [-0.3, 0.98]],
    panes: [
      [[0.56, 0.99], [0.36, 1.115], [0.12, 1.225], [-0.08, 1.28], [-0.25, 1.295], [-0.27, 1.0]],
      [[-0.37, 1.005], [-0.37, 1.298], [-0.63, 1.29], [-0.87, 1.243], [-0.93, 1.21], [-0.95, 1.022]],
      [[-1.0, 1.03], [-0.985, 1.19], [-1.1, 1.145], [-1.2, 1.085], [-1.14, 1.045]],
    ],
  },
  windscreen: [[0.7, 1.0], [0.665, 1.08], [0.575, 1.27], [0.535, 1.325], [0, 1.34], [-0.535, 1.325], [-0.575, 1.27], [-0.665, 1.08], [-0.7, 1.0], [0, 0.985]],
  rearScreen: [[0.64, 1.09], [0.59, 1.2], [0.52, 1.305], [0, 1.325], [-0.52, 1.305], [-0.59, 1.2], [-0.64, 1.09], [0, 1.075]],
  mask: [[0.02, 0.752], [0.255, 0.748], [0.3, 0.705], [0.255, 0.6], [0.07, 0.588], [0.02, 0.628]], slats: 9,
  headlamp: [[0.315, 0.735], [0.31, 0.665], [0.43, 0.62], [0.62, 0.62], [0.77, 0.655], [0.865, 0.74], [0.83, 0.775], [0.7, 0.768], [0.5, 0.748]],
  eyes: [[0.47, 0.682], [0.66, 0.697]], eye: 0.045,
  tail: [[0.44, 0.935], [0.7, 0.955], [0.875, 0.95], [0.885, 0.84], [0.83, 0.765], [0.7, 0.76], [0.665, 0.835], [0.44, 0.85]],
  tailGlow: [[0.47, 0.895], [0.68, 0.9], [0.77, 0.875], [0.78, 0.8]],
  grilles: [[[-0.44, 0.405], [0.44, 0.405], [0.38, 0.265], [-0.38, 0.265]], [[0.53, 0.42], [0.83, 0.47], [0.845, 0.38], [0.75, 0.275], [0.5, 0.275]]],
  diffuser: [[-0.66, 0.36], [0.66, 0.36], [0.56, 0.21], [-0.56, 0.21]], exhaust: [0.52, 0.275], plates: [0.5, 0.83],
  doors: [[[1.02, 0.26], [1.02, 0.5], [0.95, 0.75], [0.8, 0.925]], [[-0.29, 0.22], [-0.32, 0.6], [-0.34, 0.95]], [[-0.8, 0.24], [-0.82, 0.45], [-0.93, 0.7], [-1.05, 0.86], [-1.08, 0.97]]],
  handles: [[-0.13, 0.845], [-0.86, 0.862]],
  bonnet: [[0.31, 2.13], [0.5, 1.98], [0.68, 1.72], [0.745, 1.35], [0.755, 0.95]],
  mirror: [0.62, 0.975], emblems: [[2.12], 0.975], rugged: false,
}

export const SUV: CarShape = {
  paint: 0x12408a, rims: 0xaab2bb, spokes: 5, axles: [-1.365, 1.499], tyre: 0.366, rim: 0.248, arch: 0.418, sill: 0.25,
  body: {
    front: [[0.25, 2.25], [0.38, 2.33], [0.52, 2.354], [0.7, 2.335], [0.86, 2.285], [0.98, 2.2]],
    rear: [[0.25, 2.22], [0.4, 2.33], [0.58, 2.354], [0.74, 2.33], [0.86, 2.27], [1.0, 2.25], [1.14, 2.2]],
    turn: [-1.4, 1.25],
    wide: [[0, 0.87], [0.08, 0.9], [0.16, 0.915], [0.3, 0.908], [0.52, 0.93], [0.7, 0.945], [0.79, 0.943], [0.84, 0.928], [0.92, 0.912], [0.97, 0.898], [1, 0.87]],
    shoulder: [[-2.2, 1.15], [-1.5, 1.14], [-0.6, 1.12], [0.2, 1.105], [0.9, 1.085], [1.5, 1.045], [1.9, 1.0], [2.19, 0.945]],
    top: [[-2.2, 1.17], [-1, 1.13], [0.6, 1.14], [0.98, 1.16], [1.4, 1.13], [1.85, 1.065], [2.19, 0.965]],
  },
  cabin: {
    base: 1.06,
    front: [[1.06, 1.16], [1.16, 0.96], [1.4, 0.54], [1.575, 0.24]], rear: [[1.06, 2.2], [1.2, 2.14], [1.42, 1.98], [1.575, 1.85]], turn: [-1.25, -0.25],
    wide: [[0, 0.828], [0.3, 0.788], [0.6, 0.746], [0.85, 0.706], [0.95, 0.664], [1, 0.61]],
    shoulder: [[-1.9, 1.555], [-1.3, 1.59], [-0.4, 1.605], [0.24, 1.575]],
    top: [[-1.87, 1.6], [-1.3, 1.65], [-0.4, 1.676], [0, 1.65], [0.24, 1.585]],
  },
  windows: {
    all: [[0.82, 1.115], [0.52, 1.31], [0.24, 1.455], [0.0, 1.53], [-0.4, 1.56], [-1.0, 1.545], [-1.45, 1.495], [-1.78, 1.4], [-1.86, 1.33], [-1.8, 1.24], [-1.62, 1.18], [-0.3, 1.14]],
    panes: [
      [[0.7, 1.15], [0.48, 1.295], [0.22, 1.43], [0.0, 1.503], [-0.2, 1.525], [-0.22, 1.165]],
      [[-0.33, 1.17], [-0.32, 1.53], [-0.7, 1.53], [-1.08, 1.51], [-1.16, 1.19]],
      [[-1.24, 1.195], [-1.17, 1.503], [-1.45, 1.465], [-1.73, 1.385], [-1.79, 1.325], [-1.74, 1.255], [-1.6, 1.21]],
    ],
  },
  windscreen: [[0.75, 1.165], [0.71, 1.26], [0.615, 1.5], [0.58, 1.555], [0, 1.575], [-0.58, 1.555], [-0.615, 1.5], [-0.71, 1.26], [-0.75, 1.165], [0, 1.15]],
  rearScreen: [[0.7, 1.21], [0.665, 1.38], [0.6, 1.5], [0, 1.525], [-0.6, 1.5], [-0.665, 1.38], [-0.7, 1.21], [0, 1.195]],
  mask: [[0.018, 0.915], [0.31, 0.905], [0.365, 0.835], [0.3, 0.665], [0.08, 0.645], [0.018, 0.7]], slats: 9,
  headlamp: [[0.42, 0.9], [0.41, 0.83], [0.5, 0.785], [0.68, 0.785], [0.81, 0.82], [0.895, 0.9], [0.865, 0.94], [0.72, 0.935]],
  eyes: [[0.535, 0.845], [0.7, 0.86]], eye: 0.047,
  tail: [[0.4, 1.045], [0.7, 1.075], [0.9, 1.07], [0.91, 0.95], [0.83, 0.885], [0.68, 0.895], [0.62, 0.955], [0.4, 0.97]],
  tailGlow: [[0.43, 1.008], [0.68, 1.022], [0.79, 1.0], [0.8, 0.925]],
  grilles: [[[-0.5, 0.5], [0.5, 0.5], [0.42, 0.36], [-0.42, 0.36]], [[0.58, 0.62], [0.84, 0.66], [0.85, 0.56], [0.74, 0.43], [0.56, 0.43]]],
  diffuser: [[-0.72, 0.52], [0.72, 0.52], [0.62, 0.3], [-0.62, 0.3]], exhaust: [0.58, 0.39], plates: [0.585, 0.872],
  doors: [[[0.99, 0.34], [0.99, 0.6], [0.95, 0.85], [0.86, 1.075]], [[-0.24, 0.32], [-0.27, 0.7], [-0.28, 1.12]], [[-0.86, 0.34], [-0.88, 0.55], [-1.0, 0.82], [-1.16, 1.0], [-1.2, 1.13]]],
  handles: [[-0.07, 0.985], [-0.92, 1.0]],
  bonnet: [[0.38, 2.14], [0.6, 1.98], [0.75, 1.72], [0.785, 1.35], [0.79, 1.02]],
  mirror: [0.74, 1.135], emblems: [[2.13], 1.115], rugged: true, charging: [1.02, 0.93],
}

export function createCarModel(stage: Stage, shape: CarShape) {
  const car = new THREE.Group()
  car.scale.setScalar(METRE)
  const { axles, arch: ARCH, tyre: RADIUS, rim: RIM, sill, rugged } = shape
  const { smoothstep } = THREE.MathUtils

  const fromAxle = (z: number, y: number) => Math.min(...axles.map((axle) => Math.hypot(z - axle, y - RADIUS)))
  const body = createShell({
    ...shape.body, sill, corner: 6,
    arch: (z) => Math.max(sill, ...axles.map((axle) => (Math.abs(z - axle) < ARCH ? RADIUS + Math.sqrt(ARCH ** 2 - (z - axle) ** 2) : 0))),
    flare: (z, y) => 0.016 * Math.exp(-(((fromAxle(z, y) - ARCH) / 0.09) ** 2)),
    bulge: (x, z) => {
      const edge = 0.32 + 0.2 * smoothstep(2.2 - z, 0, 1.3)
      return z > 0.6 ? 0.016 * (1 - smoothstep(x, edge, edge + 0.05)) * smoothstep(2.25 - z, 0, 0.3) : 0
    },
    upright: [axles[0] - ARCH - 0.02, axles[1] + ARCH + 0.02],
    stations: axles.flatMap((axle) => [axle - ARCH - 0.001, axle + ARCH + 0.001, ...range(0, Math.PI, 18).map((turn) => axle + ARCH * Math.cos(turn))]),
  })
  const cabin = createShell({ ...shape.cabin, sill: shape.cabin.base, corner: 6.5 })

  const paint = mat(shape.paint, { metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04 })
  const trim = mat(0x0d0f12, { roughness: 0.65 })
  const liner = mat(0x08090a, { roughness: 1, side: THREE.DoubleSide })
  const gloss = mat(0x050608, { roughness: 0.1, clearcoat: 1 })
  const glass = mat(0x1b242c, { roughness: 0.06, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03 })
  const chrome = mat(0xdfe4e9, { metalness: 0.95, roughness: 0.16 })
  const seam = mat(0x020203, { roughness: 1 })

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, shadow = false) => { mesh(geometry, material, car).castShadow = shadow }
  const both = (geometry: THREE.BufferGeometry, material: THREE.Material, shadow = false) => {
    add(geometry, material, shadow)
    add(mirrored(geometry), material, shadow)
  }
  both(body.geometry(), paint)
  both(cabin.geometry(16, 10, 12, 8), paint)
  for (const [shell, y] of [[body, 0.6], [cabin, 1]] as const) {
    both(shell.geometry(6, 6, 4, 3).translate(0, -y, 0).scale(0.94, 0.94, 0.97).translate(0, y, 0), liner, true)
  }
  const long = shape.body.front[2]![1]
  add(new THREE.BoxGeometry(1.24, 0.42, long * 1.8).translate(0, sill + 0.25, 0), trim)
  add(new THREE.BoxGeometry(1.6, 0.1, axles[1] - axles[0] - ARCH * 2 - 0.04).translate(0, sill + 0.06, (axles[0] + axles[1]) / 2), trim)

  for (const axle of axles) both(mirrored(new THREE.CylinderGeometry(ARCH, ARCH, 0.36, 24, 1, true, Math.PI - 0.4, Math.PI + 0.8).rotateZ(-Math.PI / 2).translate(-0.7, RADIUS, axle)), liner)

  add(patch(cabin.front, shape.windscreen, 0.004, 0.09), gloss)
  add(patch(cabin.front, shape.windscreen.map(([x, y]) => [x * 0.955, y + (y < 1.1 * shape.cabin.base ? 0.022 : -0.014)] as const), 0.007, 0.09), glass)
  add(patch(cabin.rear, shape.rearScreen, 0.004, 0.09), gloss)
  add(patch(cabin.rear, shape.rearScreen.map(([x, y]) => [x * 0.95, y + (Math.abs(x) < 0.01 && y > 1.2 * shape.cabin.base ? -0.014 : 0)] as const), 0.007, 0.09), glass)
  both(patch(cabin.side, soft(shape.windows.all, 0.05), 0.004, 0.09), gloss)
  for (const pane of shape.windows.panes) both(patch(cabin.side, soft(pane, 0.03), 0.008, 0.09), glass)
  both(strip(cabin.side, soft(shape.windows.all, 0.05, 2), 0.007, { lift: 0.004, closed: true, steps: 90 }), rugged ? chrome : gloss)
  for (const [from, to] of [[0.55, -0.05], [-0.1, -0.6]] as const) {
    const low = shape.windscreen.at(-1)![1] + 0.03
    add(strip(cabin.front, [[from, low], [(from + to) / 2, low + 0.02], [to, low + 0.05]], 0.008, { lift: 0.018 }), trim)
  }
  const fin = new THREE.SphereGeometry(1, 14, 10).scale(0.022, 0.05, 0.085)
  const finAt = shape.cabin.rear.at(-1)![1] - 0.12
  add(fin.translate(0, cabin.above(0, -finAt).y + 0.015, -finAt), paint)

  for (const door of shape.doors) both(strip(body.side, door, 0.0055, { lift: 0.001, sides: 4 }), seam)
  for (const [z, y] of shape.handles) {
    both(patch(body.side, soft([[z - 0.13, y - 0.03], [z + 0.11, y - 0.03], [z + 0.11, y + 0.022], [z - 0.13, y + 0.022]], 0.02), 0.002, 0.05), seam)
    both(strip(body.side, range(z - 0.115, z + 0.095, 5).map((at) => [at, y] as const), 0.013, { lift: 0.016, sides: 7 }), rugged ? chrome : paint)
  }
  both(strip(body.above, shape.bonnet, 0.004, { sides: 4 }), seam)
  const between = [axles[0] + ARCH + 0.05, axles[1] - ARCH - 0.05] as const
  both(strip(body.side, range(between[0], between[1], 12).map((z) => [z, sill + 0.045] as const), rugged ? 0.03 : 0.018, { sides: 7 }), trim, true)
  if (rugged) {
    for (const axle of axles) {
      const ring = (r: number, from: number, to: number) => range(from, to, 26).map((turn) => [axle + r * Math.cos(turn), RADIUS + r * Math.sin(turn)] as const)
      const low = Math.asin((sill + 0.03 - RADIUS) / ARCH)
      both(patch(body.side, [...ring(ARCH + 0.002, low, Math.PI - low), ...ring(ARCH + 0.065, Math.PI - low, low)], 0.006, 0.08), trim)
      both(strip(body.side, ring(ARCH + 0.004, low, Math.PI - low), 0.012, { sides: 6, steps: 40 }), trim)
    }
    both(patch(body.side, [[between[0] - 0.02, sill + 0.01], [between[1] + 0.02, sill + 0.01], [between[1] - 0.01, sill + 0.13], [between[0] + 0.01, sill + 0.13]], 0.006, 0.09), trim)
    const rail = shape.cabin.wide.at(-1)![0] * 0.62
    const roof = range(-1.5, 0, 14).map((z) => new THREE.Vector3(rail, cabin.above(rail, z).y + 0.035, z))
    roof.unshift(new THREE.Vector3(rail, cabin.above(rail, -1.58).y, -1.58))
    roof.push(new THREE.Vector3(rail, cabin.above(rail, 0.08).y, 0.08))
    both(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(roof), 40, 0.014, 7), chrome, true)
    both(strip(body.side, [[1.06, 0.6], [1.045, 0.7], [1.06, 0.8]], 0.012, { lift: 0.004 }), gloss)
    both(strip(body.side, range(between[0] + 0.03, between[1] - 0.03, 10).map((z) => [z, sill + 0.135] as const), 0.008, { lift: 0.006 }), chrome)
  }
  {
    const [z, y] = shape.mirror
    const x = cabin.side(z, y).x
    both(new RoundedBoxGeometry(0.21, 0.135, 0.13, 3, 0.055).rotateY(-0.22).translate(x + 0.17, y + 0.055, z), paint, true)
    both(new RoundedBoxGeometry(0.17, 0.095, 0.02, 1, 0.009).rotateY(-0.22).translate(x + 0.185, y + 0.055, z - 0.062), glass)
    both(new RoundedBoxGeometry(0.17, 0.03, 0.06, 1, 0.012).translate(x + 0.05, y - 0.01, z), gloss)
  }

  const white = mat(0xffffff, { emissive: 0xe8f1ff, emissiveIntensity: 1 })
  const housing = mat(0x4d565f, { metalness: 0.85, roughness: 0.25, clearcoat: 1 })
  const red = mat(0x7d0b0f, { roughness: 0.12, clearcoat: 1 })
  const redGlow = mat(0xc01414, { emissive: 0xff2222, emissiveIntensity: 0.75 })
  const across = (outline: Outline) => [Math.min(...outline.map(([x]) => x)), Math.max(...outline.map(([x]) => x)), Math.min(...outline.map(([, y]) => y)), Math.max(...outline.map(([, y]) => y))] as const
  const mask = soft(shape.mask, 0.035)
  both(patch(body.front, mask, 0.004, 0.06), gloss)
  const [left, right, low, high] = across(shape.mask)
  const spanAt = (x: number): [number, number] => {
    const cuts = mask.flatMap(([x0, y0], i) => {
      const [x1, y1] = mask[(i + 1) % mask.length]!
      return (x0 - x) * (x1 - x) < 0 ? [y0 + (y1 - y0) * (x - x0) / (x1 - x0)] : []
    })
    return cuts.length < 2 ? [low, high] : [Math.min(...cuts), Math.max(...cuts)]
  }
  for (const x of range(left, right, shape.slats + 1).slice(1, -1)) {
    const [from, to] = spanAt(x)
    both(strip(body.front, range(from + 0.008, to - 0.008, 3).map((y) => [x, y] as const), 0.0055, { lift: 0.006, sides: 4, steps: 4 }), rugged ? chrome : trim)
  }
  both(strip(body.front, mask, 0.0095, { lift: 0.006, closed: true, steps: 44, sides: 6 }), chrome)

  both(patch(body.front, soft(shape.headlamp, 0.03), 0.004, 0.05), housing)
  both(strip(body.front, soft(shape.headlamp, 0.03, 2), 0.006, { lift: 0.002, closed: true, steps: 70 }), gloss)
  for (const [x, y] of shape.eyes) {
    both(patch(body.front, circle(x, y, shape.eye), 0.008, 0.05), gloss)
    both(patch(body.front, circle(x, y, shape.eye * 0.5, 16), 0.012, 0.05), glass)
    both(strip(body.front, circle(x, y, shape.eye, 20), 0.0075, { lift: 0.011, closed: true, steps: 36, sides: 6 }), white)
  }
  both(strip(body.front, shape.headlamp.slice(-3).map(([x, y]) => [x, y - 0.012] as const), 0.006, { lift: 0.008 }), white)
  const [middle, ...outer] = shape.grilles
  add(patch(body.front, soft(middle!, 0.03), 0.004, 0.08), trim)
  for (const one of outer) both(patch(body.front, soft(one, 0.03), 0.004, 0.06), trim)
  const [gl, gr, gb, gt] = across(middle!)
  for (const share of [0.3, 0.6]) {
    const y = gb + (gt - gb) * share
    add(strip(body.front, range(gl + 0.09, gr - 0.09, 10).map((x) => [x, y] as const), 0.007, { lift: 0.005 }), gloss)
  }
  for (const one of outer) {
    const [a, b, bottom] = across(one)
    both(strip(body.front, range(a + 0.03, b - 0.1, 5).map((x) => [x, bottom + 0.035] as const), 0.009, { lift: 0.006 }), rugged ? chrome : gloss)
  }
  if (rugged) add(strip(body.front, range(-0.45, 0.45, 10).map((x) => [x, sill + 0.06] as const), 0.022, { lift: 0.002 }), chrome)

  both(patch(body.rear, soft(shape.tail, 0.025), 0.005, 0.05), red)
  both(strip(body.rear, shape.tailGlow, 0.013, { lift: 0.01, sides: 7 }), redGlow)
  both(strip(body.rear, shape.tailGlow.slice(0, 3).map(([x, y]) => [x, y - 0.034] as const), 0.008, { lift: 0.008 }), redGlow)
  add(patch(body.rear, soft(shape.diffuser, 0.04), 0.004, 0.08), trim)
  const tailLow = across(shape.tail)[2]
  add(strip(body.rear, [[-0.62, tailLow + 0.06], [-0.6, tailLow - 0.03], [-0.5, tailLow - 0.09], [0, tailLow - 0.1], [0.5, tailLow - 0.09], [0.6, tailLow - 0.03], [0.62, tailLow + 0.06]], 0.0045), seam)
  both(strip(body.rear, [[0.6, shape.diffuser[0]![1] + 0.06], [0.76, shape.diffuser[0]![1] + 0.065]], 0.012, { lift: 0.002 }), red)
  {
    const [x, y] = shape.exhaust
    const z = body.rear(x, y).z
    both(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 22, 1, true).rotateX(Math.PI / 2).translate(x, y, z + 0.03), chrome)
    both(new THREE.CircleGeometry(0.043, 22).rotateY(Math.PI).translate(x, y, z - 0.022), seam)
    both(new THREE.TorusGeometry(0.045, 0.006, 6, 22).translate(x, y, z - 0.03), chrome)
  }
  const plateMap = stage.texture(128, [1, 1], (g, s) => {
    g.fillStyle = "#f4f5f3"
    g.fillRect(0, 0, s, s)
    g.fillStyle = "#1d4fa8"
    g.fillRect(0, 0, s * 0.09, s)
    g.fillStyle = "#15181b"
    g.font = `bold ${s * 0.62}px sans-serif`
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.save()
    g.translate(s * 0.55, s * 0.54)
    g.scale(0.26, 1)
    g.fillText(rugged ? "HA 2" : "HA 1", 0, 0)
    g.restore()
  })
  const plate = mat(0xffffff, { roughness: 0.5, map: plateMap })
  const [plateFront, plateRear] = shape.plates
  const zFront = body.front(0, plateFront).z
  const zRear = body.rear(0, plateRear).z
  add(new RoundedBoxGeometry(0.54, 0.13, 0.02, 2, 0.008).translate(0, plateFront, zFront), trim)
  add(new THREE.PlaneGeometry(0.52, 0.112).translate(0, plateFront, zFront + 0.012), plate)
  add(new THREE.PlaneGeometry(0.52, 0.112).rotateY(Math.PI).translate(0, plateRear, zRear - 0.014), plate)

  const badge = mat(0xffffff, { roughness: 0.25, clearcoat: 1, map: stage.texture(128, [1, 1], (g, s) => {
    g.fillStyle = "#101418"
    g.fillRect(0, 0, s, s)
    g.strokeStyle = "#c3cad2"
    g.lineWidth = s * 0.08
    g.beginPath()
    g.arc(s / 2, s / 2, s * 0.3, 0, Math.PI * 2)
    g.stroke()
  }) })
  const emblem = (project: Project, a: number, b: number) => {
    const at = project(a, b)
    const E = 0.02
    const normal = project(a + E, b).sub(project(a - E, b)).cross(project(a, b + E).sub(project(a, b - E))).normalize()
    if (normal.dot(new THREE.Vector3(0, 0.2, at.z)) < 0) normal.negate()
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
    if (normal.z < -0.5) turn.setFromRotationMatrix(new THREE.Matrix4().lookAt(normal, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)))
    at.addScaledVector(normal, 0.008)
    add(new THREE.CircleGeometry(0.041, 28).applyQuaternion(turn).translate(at.x, at.y, at.z), badge)
    add(new THREE.TorusGeometry(0.041, 0.004, 6, 28).applyQuaternion(turn).translate(at.x, at.y, at.z), chrome)
  }
  emblem(body.above, 0, shape.emblems[0][0])
  emblem(body.rear, 0, shape.emblems[1])

  const rubber = mat(0x101113, { roughness: 0.92 })
  const alloy = mat(shape.rims, { metalness: 0.85, roughness: 0.24, clearcoat: 0.5, side: THREE.DoubleSide })
  const steel = mat(0x7b8288, { metalness: 0.9, roughness: 0.4 })
  const lathe = (points: Outline, n = 36) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2)
  const W = rugged ? 0.122 : 0.112
  const spoke = new THREE.Shape([[-0.024, 0.03], [0.024, 0.03], [0.017, RIM * 0.6], [0.02, RIM - 0.004], [-0.02, RIM - 0.004], [-0.017, RIM * 0.6]].map(([x, y]) => new THREE.Vector2(x, y)))
  const wheelParts: [THREE.BufferGeometry, THREE.Material, boolean?][] = [
    [lathe([[RIM, -W + 0.01], [RIM + 0.02, -W], [RADIUS - 0.035, -W], [RADIUS - 0.008, -W + 0.016], [RADIUS, -W + 0.04], [RADIUS, W - 0.04], [RADIUS - 0.008, W - 0.016], [RADIUS - 0.035, W], [RIM + 0.02, W], [RIM, W - 0.01]]), rubber, true],
    [lathe([[RIM - 0.045, -0.06], [RIM - 0.03, 0.02], [RIM - 0.012, W - 0.03], [RIM - 0.008, W - 0.008], [RIM + 0.006, W - 0.002], [RIM + 0.012, W - 0.01]]), alloy],
    [new THREE.CircleGeometry(RIM, 32).rotateY(Math.PI / 2).translate(-0.05, 0, 0), seam],
    [lathe([[0.05, 0.012], [RIM * 0.76, 0.012], [RIM * 0.76, -0.012]], 32), steel],
    [new RoundedBoxGeometry(0.06, 0.14, 0.075, 1, 0.015).translate(0.02, 0, RIM * 0.66), rugged ? steel : trim],
    [lathe([[0.062, 0.03], [0.058, W - 0.035], [0.045, W - 0.026], [0, W - 0.026]], 24), alloy],
  ]
  for (let i = 0; i < shape.spokes; i++) {
    for (const lean of [-0.17, 0.17]) {
      const one = new THREE.ExtrudeGeometry(spoke, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 1 })
      one.rotateX(0.07).rotateZ(-lean).rotateZ((i / shape.spokes) * Math.PI * 2).rotateY(Math.PI / 2).translate(W - 0.062, 0, 0)
      wheelParts.push([one, alloy])
    }
  }
  for (const at of [1, -1]) {
    for (const z of axles) {
      const wheel = new THREE.Group()
      wheel.position.set((body.side(0, 0.6).x - W - 0.012) * at, RADIUS, z)
      wheel.rotation.y = at > 0 ? 0 : Math.PI
      car.add(wheel)
      for (const [geometry, material, shadow] of wheelParts) mesh(geometry, material, wheel).castShadow = !!shadow
      mesh(new THREE.CircleGeometry(0.034, 20).rotateY(Math.PI / 2), badge, wheel, W - 0.024).castShadow = false
    }
  }

  const port = new THREE.Vector3()
  if (shape.charging) {
    const [z, y] = shape.charging
    add(patch(body.side, circle(z, y, 0.075), 0.006, 0.05), trim)
    add(strip(body.side, circle(z, y, 0.075, 18), 0.006, { lift: 0.005, closed: true, steps: 30 }), chrome)
    port.copy(body.side(z, y)).multiplyScalar(METRE)
  }
  return { car, port, finish: () => fuse(car) }
}

import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { mat, type Stage } from "../stage"
import { CM, TREE as SPOT, wx, wy, wz } from "./plan"
import type { RoomLight } from "./room-light"

export const TREE = { x: SPOT?.at[0] ?? 0, z: SPOT?.at[1] ?? 0 } as const
const [TALL, SKIRT, WIDE] = [206, 24, 62]
const LED = 0xffdf9e
const RED = 0xb3121d
const WHITE = 0xf4efe6
const APPEAR_SECONDS = 0.7

function dice(seed: number) {
  let s = seed
  return (from = 0, to = 1) => {
    s = (s * 16807) % 2147483647
    return from + (s / 2147483647) * (to - from)
  }
}
const reachAt = (h: number) => WIDE * Math.max(1 - (h - SKIRT) / (TALL - SKIRT), 0) ** 0.82 + 5

function drawSprig(g: CanvasRenderingContext2D, s: number) {
  const roll = dice(77)
  g.clearRect(0, 0, s, s)
  g.lineCap = "round"
  const twig = (x: number, y: number, angle: number, long: number, needle: number) => {
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
    g.strokeStyle = "#4a3b26"
    g.lineWidth = s * 0.008
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + dx * long, y + dy * long)
    g.stroke()
    g.lineWidth = s * 0.0085
    for (let at = 0; at < long; at += s * 0.0085) {
      for (const side of [-1, 1]) {
        const turn = angle + side * roll(0.55, 1.05)
        const size = needle * roll(0.75, 1.1) * Math.min(1, (long - at) / (needle * 0.8) + 0.45)
        g.strokeStyle = `hsl(${roll(92, 128)} ${roll(18, 32)}% ${roll(15, 32)}%)`
        g.beginPath()
        g.moveTo(x + dx * at, y + dy * at)
        g.lineTo(x + dx * at + Math.cos(turn) * size, y + dy * at + Math.sin(turn) * size)
        g.stroke()
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const at = 0.1 + i * 0.115
    for (const side of [-1, 1]) twig(s * at, s / 2, side * roll(0.62, 0.8), s * (0.47 - Math.abs(at - 0.3) * 0.42), s * 0.06)
  }
  twig(0, s / 2, 0, s * 0.95, s * 0.07)
}

interface Branch { from: THREE.Vector3; out: THREE.Vector3; long: number; rise: number; sag: number; wide: number }
const along = ({ from, out, long, rise, sag }: Branch, s: number) => from.clone().addScaledVector(out, long * s).setY(from.y + long * (rise * s - sag * s * s))

function growBranches() {
  const roll = dice(4242)
  const all: Branch[] = []
  const layers = 19
  for (let layer = 0; layer < layers; layer++) {
    const h = SKIRT + 8 + (TALL - SKIRT - 26) * (layer / (layers - 1))
    const count = Math.round(5 + reachAt(h) / 5)
    const shift = roll(0, 6)
    const high = layer / (layers - 1)
    for (let i = 0; i < count; i++) {
      const turn = shift + ((i + roll(-0.25, 0.25)) / count) * Math.PI * 2
      const long = reachAt(h) * roll(0.84, 1.1)
      all.push({ from: new THREE.Vector3(0, h + roll(-4, 4), 0), out: new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)), long, rise: 0.12 + high * 0.75 + roll(-0.06, 0.06), sag: 0.32 - high * 0.2, wide: Math.max(long * 0.72, 20) })
    }
  }
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * Math.PI * 2
    all.push({ from: new THREE.Vector3(0, TALL - 32 + (i % 2) * 5, 0), out: new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)), long: 8, rise: 3, sag: 0, wide: 12 })
  }
  return all
}

function branchShape(branch: Branch) {
  const STEPS = 4
  const [position, normal, uv, index]: [number[], number[], number[], number[]] = [[], [], [], []]
  const side = new THREE.Vector3(-branch.out.z, 0, branch.out.x)
  for (const tilt of [0.35, -0.95]) {
    const across = side.clone().multiplyScalar(Math.cos(tilt)).setY(Math.sin(tilt))
    const first = position.length / 3
    for (let i = 0; i <= STEPS; i++) {
      const s = i / STEPS
      const middle = along(branch, s)
      for (const edge of [-0.5, 0.5]) {
        const at = middle.clone().addScaledVector(across, edge * branch.wide)
        position.push(at.x, at.y, at.z)
        const facing = branch.out.clone().multiplyScalar(0.6).setY(0.8).normalize()
        normal.push(facing.x, facing.y, facing.z)
        uv.push(s, edge + 0.5)
      }
      if (i) index.push(first + i * 2 - 2, first + i * 2 - 1, first + i * 2, first + i * 2, first + i * 2 - 1, first + i * 2 + 1)
    }
  }
  const shape = new THREE.BufferGeometry().setIndex(index)
  shape.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
  shape.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3))
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  return shape
}

function ornaments(branches: readonly Branch[]) {
  const roll = dice(909)
  const parts: THREE.BufferGeometry[] = []
  const tint = new THREE.Color()
  const place = new THREE.Object3D()
  const add = (geometry: THREE.BufferGeometry, color: number | ((x: number, y: number, z: number, i: number) => number)) => {
    const one = geometry.index ? geometry.toNonIndexed() : geometry
    const at = one.getAttribute("position")
    const colors: number[] = []
    for (let i = 0; i < at.count; i++) {
      const k = i - (i % 3)
      const middle = (get: (n: number) => number) => (get(k) + get(k + 1) + get(k + 2)) / 3
      tint.setHex(typeof color === "number" ? color : color(middle((n) => at.getX(n)), middle((n) => at.getY(n)), middle((n) => at.getZ(n)), k))
      colors.push(tint.r, tint.g, tint.b)
    }
    one.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    one.deleteAttribute("uv")
    place.updateMatrix()
    parts.push(one.applyMatrix4(place.matrix))
  }
  const hang = (turn: number, h: number, below = 0, out = 0.93) => {
    const wanted = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn))
    const tipOf = (one: Branch) => along(one, out)
    const best = branches.reduce((a, b) => {
      const far = (one: Branch) => Math.abs(tipOf(one).y - h) + (1 - one.out.dot(wanted)) * 90
      return far(b) < far(a) ? b : a
    })
    const tip = tipOf(best)
    place.position.set(tip.x + best.out.x * 2, tip.y - below, tip.z + best.out.z * 2)
    place.rotation.set(0, Math.PI / 2 - Math.atan2(best.out.z, best.out.x), 0)
    place.scale.setScalar(1)
  }
  const ball = (r: number, x = 0, y = 0, z = 0, flat = 1) => new THREE.SphereGeometry(r, 12, 8).scale(1, flat, 1).translate(x, y, z)
  const GOLDEN = 2.39996

  for (let i = 0; i < 46; i++) {
    hang(i * GOLDEN, SKIRT + 12 + (i / 46) * 160, 2, roll(0.8, 1))
    if (i % 5) add(ball(1.9), RED)
    else for (let k = 0; k < 6; k++) add(ball(1.2, roll(-4, 4), roll(-4, 3), roll(-1, 3)), 0xc4161f)
  }
  for (let i = 0; i < 20; i++) {
    hang(i * GOLDEN + 0.8, 46 + (i / 20) * 140, 1, 0.9)
    for (let k = 0; k < 4; k++) {
      const long = roll(12, 24)
      add(new THREE.BoxGeometry(0.7, long, 0.25).rotateZ(roll(-0.16, 0.16)).translate(roll(-2.4, 2.4), -long / 2, roll(0, 1.6)), k % 2 ? 0xd01f2a : 0x8f0d17)
    }
  }
  for (let i = 0; i < 11; i++) {
    hang(i * GOLDEN + 2, 44 + (i / 11) * 132, 0, 0.97)
    for (const way of [-1, 1]) {
      add(new THREE.ConeGeometry(4, 8, 10).scale(1, 1, 0.45).rotateZ(way * Math.PI / 2).translate(way * 4.2, 0.6, 1), 0xa30f1a)
      add(new THREE.ConeGeometry(2.2, 7, 6).scale(1, 1, 0.3).rotateZ(way * 0.5).translate(way * 2.4, -4.4, 1), 0x8f0d17)
    }
    add(ball(1.6, 0, 0.4, 1.6), 0xc4161f)
  }
  const cane = new THREE.CatmullRomCurve3([[0, -9, 0], [0, 4, 0], [0.8, 7.4, 0], [3.2, 8.8, 0], [5.6, 7.2, 0], [6, 4.4, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  for (let i = 0; i < 13; i++) {
    hang(i * GOLDEN + 4.1, 40 + (i / 13) * 128, 7, 0.95)
    place.rotation.z = roll(-0.25, 0.25)
    add(new THREE.TubeGeometry(cane, 26, 1.1, 8), (_x, _y, _z, k) => (Math.floor(k / 48 / 2) % 2 ? RED : WHITE))
  }
  const sweet = (turn: number, h: number) => {
    hang(turn, h, 9)
    add(new THREE.CylinderGeometry(3.4, 3.4, 11, 14, 8), (_x, y) => (Math.floor((y + 20) / 2.2) % 2 ? RED : WHITE))
    for (const way of [-1, 1]) add(new THREE.ConeGeometry(3.6, 4.5, 12).rotateX(way > 0 ? Math.PI : 0).translate(0, way * 7.2, 0), WHITE)
  }
  const angel = (turn: number, h: number) => {
    hang(turn, h, 7)
    add(new THREE.ConeGeometry(5, 11, 3).scale(1, 1, 0.25), RED)
    for (const way of [-1, 1]) add(new THREE.ConeGeometry(2.8, 7, 3).scale(1, 1, 0.3).rotateZ(way * 1.9).translate(way * 4.2, 2.6, 0), RED)
    add(ball(2.1, 0, 6, 0), RED)
    add(new THREE.ConeGeometry(2.4, 6.4, 8).scale(1, 1, 0.3).translate(0, -0.6, 1.5), WHITE)
    add(ball(1.2, 0, 3.4, 1.4), WHITE)
  }
  for (const [turn, h] of [[-0.6, 138], [-2.1, 78], [1.4, 122], [2.9, 96]] as const) sweet(turn, h)
  for (const [turn, h] of [[0.9, 84], [-1.3, 92], [-2.9, 112], [2.2, 70]] as const) angel(turn, h)
  hang(1.9, 78, 10)
  add(ball(5.4, 0, -4), WHITE)
  add(ball(3.8, 0, 3.6), WHITE)
  add(new THREE.TorusGeometry(3, 1, 8, 16).rotateX(Math.PI / 2).translate(0, 0.8, 0), RED)
  add(new THREE.ConeGeometry(3.4, 8, 12).translate(0, 10, 0), RED)
  hang(0.3, 58, 7)
  for (const x of [-3.4, 3.4]) {
    add(ball(2.8, x, 4, 0, 0.8), WHITE)
    add(new THREE.CylinderGeometry(2.1, 2.4, 7, 12).translate(x, 0, 0), RED)
    add(ball(2.6, x, -3.6, 1.8, 0.7).scale(1, 1, 1.1), RED)
  }
  hang(1.2, 124, 9)
  add(ball(2, 0, 7), WHITE)
  add(new THREE.CylinderGeometry(1.6, 2, 6, 10).translate(0, 3, 0), WHITE)
  add(ball(6.4, 0, -2, 0, 0.72), 0xeadfc4)
  hang(-1.75, 116, 8)
  add(new THREE.ConeGeometry(4, 11, 12), 0xd9a5a8)
  add(new THREE.ConeGeometry(2.7, 7, 12).translate(0, 7.4, 0), 0xc98b90)
  add(ball(2.2, 0, 4.2, 1.6), WHITE)
  return mergeGeometries(parts)!
}

function bulbs(branches: readonly Branch[], count: number) {
  const roll = dice(1313)
  const total = branches.reduce((sum, one) => sum + one.long, 0)
  return branches.flatMap((one) => {
    const side = new THREE.Vector3(-one.out.z, 0, one.out.x)
    return Array.from({ length: Math.max(1, Math.round(count * one.long / total)) }, () => {
      const s = Math.sqrt(roll(0.12, 1))
      return along(one, s).addScaledVector(side, roll(-0.4, 0.4) * one.wide * (1.15 - s)).add(new THREE.Vector3(0, roll(1, 8), 0))
    })
  })
}

export function createChristmasTree({ texture, glowTexture, options }: Stage, parent: THREE.Object3D, roomLight: RoomLight, clip: THREE.Plane) {
  let tree: THREE.Group | undefined
  let shown = 0
  let glow = 0
  const lit = { value: 0 }
  const strings: { material: THREE.Material; opacity: number }[] = []
  roomLight.tree.at.set(wx(TREE.x), wy(95), wz(TREE.z))
  function build() {
    const group = new THREE.Group()
    group.position.set(wx(TREE.x), wy(0.5), wz(TREE.z))
    parent.add(group)
    const clippingPlanes = [clip]
    const glowing = (material: THREE.MeshPhysicalMaterial, own: string) => {
      roomLight.light(material)
      const lamps = material.onBeforeCompile
      material.onBeforeCompile = (shader, renderer) => {
        lamps.call(material, shader, renderer)
        shader.uniforms.uLit = lit
        shader.fragmentShader = `uniform float uLit;\n${shader.fragmentShader}`.replace("#include <aomap_fragment>", `#include <aomap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLit * ${own};`)
      }
      material.customProgramCacheKey = () => `choinka ${own}`
      material.clippingPlanes = clippingPlanes
      return material
    }
    const solid = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const one = new THREE.Mesh(geometry, material)
      one.receiveShadow = true
      group.add(one)
    }
    const branches = growBranches()
    const sprig = texture(512, [1, 1], drawSprig)
    sprig.wrapS = sprig.wrapT = THREE.ClampToEdgeWrapping
    solid(mergeGeometries(branches.map(branchShape))!, glowing(mat(0xffffff, { map: sprig, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85 }), "vec3(0.62, 0.47, 0.2)"))
    const dark = [
      new THREE.ConeGeometry(WIDE * 0.42, TALL - SKIRT - 34, 14).translate(0, SKIRT + 10 + (TALL - SKIRT - 34) / 2, 0),
      new THREE.CylinderGeometry(2, 2.6, SKIRT + 16, 10).translate(0, (SKIRT + 16) / 2, 0),
      ...[0, 1, 2, 3].map((i) => new THREE.BoxGeometry(34, 2, 3).translate(17, 1, 0).rotateY(i * Math.PI / 2 + 0.5)),
    ]
    solid(mergeGeometries(dark)!, glowing(mat(0x16241a, { roughness: 0.95 }), "vec3(0.35, 0.3, 0.16)"))
    solid(ornaments(branches), glowing(mat(0xffffff, { vertexColors: true, roughness: 0.5 }), "vec3(0.62, 0.52, 0.4)"))

    const places = bulbs(branches, 1150)
    const lights = (points: THREE.Vector3[], size: number, opacity: number, color: number) => {
      const material = new THREE.PointsMaterial({ map: glowTexture, color, size, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, clippingPlanes })
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.06 / length(mvPosition.xyz)), 1.0);\ngl_Position.z = nearer.z / nearer.w * gl_Position.w;")
          .replace("#include <logdepthbuf_vertex>", "gl_PointSize = max(gl_PointSize * projectionMatrix[1][1], 1.5);\n#include <logdepthbuf_vertex>")
      }
      strings.push({ material, opacity })
      group.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(points), material))
    }
    lights(places, 0.034, 1, 0xfff1cf)
    lights(places.filter((_, i) => i % 4 === 0), 0.13, 0.34, LED)
    const pool = new THREE.Mesh(new THREE.CircleGeometry(108, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture, color: 0xffb45e, opacity: 0.42, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, clippingPlanes }))
    pool.position.y = 0.8
    strings.push({ material: pool.material, opacity: 0.42 })
    group.add(pool)
    return group
  }
  return {
    showTree(stands: boolean, on: boolean, dt: number) {
      const step = options.reducedMotion ? 1 : dt / APPEAR_SECONDS
      shown = THREE.MathUtils.clamp(shown + (stands ? step : -step), 0, 1)
      glow = THREE.MathUtils.clamp(glow + (stands && on ? step : -step), 0, 1)
      if (shown && !tree) tree = build()
      if (!tree) return 0
      tree.visible = shown > 0
      const size = 1 - (1 - shown) ** 3
      tree.scale.setScalar(Math.max(size, 0.001) * CM)
      lit.value = glow
      for (const { material, opacity } of strings) {
        material.opacity = opacity * glow
        material.visible = glow > 0
      }
      roomLight.tree.glow.setHex(0xffcb8c).multiplyScalar(glow * 1.25)
      return glow
    },
  }
}

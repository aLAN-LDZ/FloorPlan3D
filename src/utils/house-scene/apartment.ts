import * as THREE from "three"
import { FOOTPRINT, OPENINGS, TERRACES, WALLS_BOX, overlaps, wx, wy, wz, type Opening, type Rect } from "./building/plan"
import { createCity, type Weather } from "./city"
import { fuse } from "./fuse"
import { BEHIND } from "./glass"
import { box, mat, mesh, type Stage } from "./stage"

const DROPS = 1500
const [TOP, FALL] = [5, 11.2]
const FLOWERS: Record<string, number[]> = {
  spring: [0x7fae4a, 0x8fbf55, 0xf9a8d4, 0xffffff, 0xfacc15], summer: [0x3f7a2c, 0x4f8d35, 0xe11d48, 0xf97316, 0xfde68a], autumn: [0xb45309, 0xc2410c, 0xd97706, 0x92400e, 0xca8a04],
  winter: [0x2f5a3a, 0x365f40, 0xf4f8fc, 0xf4f8fc, 0xe8eef5], thaw: [0x59683a, 0x6b6b3a, 0x59683a, 0x7a6a3a, 0x59683a],
}
const LEAVES: Record<string, number[]> = { spring: [0xf9c2dc, 0xffe4f1], autumn: [0xc2410c, 0xd97706, 0xa16207, 0xb91c1c] }

const outer = (kind: Opening["kind"]) => OPENINGS.filter((one) => one.kind === kind && one.outward && one.level === "ground")
function balconies(): Rect[] {
  const all: Rect[] = TERRACES.map(({ over }) => over)
  for (const { axis, from, to, middle, thick, outward } of outer("sliding")) {
    const k = axis === "x" ? 0 : 2
    const [a, b] = [Math.max(from - 60, WALLS_BOX[k]), Math.min(to + 60, WALLS_BOX[k + 1]!)]
    const face = middle + (outward * thick) / 2
    const [near, far] = [Math.min(face, face + outward * 140), Math.max(face, face + outward * 140)]
    const rect: Rect = axis === "x" ? [a, b, near, far] : [near, far, a, b]
    if (!all.some((one) => overlaps(one, rect))) all.push(rect)
  }
  return all
}

export function createApartment(stage: Stage, { season, hide }: { season: string; hide: readonly THREE.Object3D[] }) {
  const { world, glowTexture, shared } = stage
  const hidden = new THREE.Group()
  hidden.visible = false
  hidden.add(...hide)
  world.add(hidden)

  const winter = season === "winter"
  const [x0, x1, z0, z1] = [wx(WALLS_BOX[0]), wx(WALLS_BOX[1]), wz(WALLS_BOX[2]), wz(WALLS_BOX[3])]
  const base = wy(0)
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0]
  const concrete = mat(0xd5d8dc, { roughness: 0.85 })
  const dark = mat(0x2a2f37, { roughness: 0.6 })
  const white = mat(0xf4f8fc, { roughness: 0.95 })
  const wood = mat(0x7a5230, { roughness: 0.8 })
  const pane = new THREE.MeshPhysicalMaterial({ color: 0xbfdcec, transparent: true, opacity: 0.28, roughness: 0.1 })
  const petals = FLOWERS[season]!.map((one) => mat(one, { roughness: 0.9 }))
  const ball = new THREE.IcosahedronGeometry(1, 1)

  const slab = new THREE.Group()
  const panes = new THREE.Group()
  world.add(slab, panes)
  for (const [a, b, c, e] of FOOTPRINT) {
    const [wide, deep, x, z] = [wx(b) - wx(a), wz(e) - wz(c), (wx(a) + wx(b)) / 2, (wz(c) + wz(e)) / 2]
    mesh(box(wide + 0.36, 0.2, deep + 0.36), concrete, slab, x, base - 0.16, z)
    mesh(box(wide + 0.1, 0.1, deep + 0.1), dark, slab, x, base - 0.31, z)
    if (winter) mesh(box(wide + 0.34, 0.05, deep + 0.34), white, slab, x, base - 0.055, z)
  }
  function planter(x: number, y: number, z: number, long: number, axis: "x" | "z") {
    const across = axis === "x"
    mesh(box(across ? long : 0.18, 0.16, across ? 0.18 : long), wood, slab, x, y, z)
    for (let i = 0; i < Math.round(long * 34); i++) {
      const flower = i % 3 === 0
      const [u, v] = [(Math.random() - 0.5) * (long - 0.1), (Math.random() - 0.5) * 0.17]
      const material = petals[flower ? 2 + (i % (petals.length - 2)) : i % 2]!
      mesh(ball, material, slab, x + (across ? u : v), y + 0.1 + Math.random() * 0.09 + (flower ? 0.07 : 0), z + (across ? v : u)).scale.setScalar(flower ? 0.026 + Math.random() * 0.016 : 0.05 + Math.random() * 0.045)
    }
  }
  const home = (x: number, z: number) => FOOTPRINT.some(([a, b, c, e]) => x > a && x < b && z > c && z < e)
  for (const [a, b, c, e] of balconies()) {
    const [mx, mz] = [(a + b) / 2, (c + e) / 2]
    const [x, z, wide, deep] = [wx(mx), wz(mz), wx(b) - wx(a), wz(e) - wz(c)]
    mesh(box(wide, 0.14, deep), concrete, slab, x, base - 0.13, z)
    if (winter) mesh(box(wide - 0.1, 0.05, deep - 0.1), white, slab, x, base - 0.04, z)
    const free = ([["x", mx, c, -1], ["x", mx, e, 1], ["z", a, mz, -1], ["z", b, mz, 1]] as const).filter(([axis, px, pz, side]) => !home(px + (axis === "z" ? side * 12 : 0), pz + (axis === "x" ? side * 12 : 0)))
    free.forEach(([axis, px, pz, side]) => {
      const [long, at] = [(axis === "x" ? wide : deep) - 0.04, [wx(px) - (axis === "z" ? side * 0.04 : 0), wz(pz) - (axis === "x" ? side * 0.04 : 0)] as const]
      const rail = (high: number, thick: number, material: THREE.Material, parent: THREE.Object3D, y: number) => mesh(new THREE.BoxGeometry(axis === "x" ? long : thick, high, axis === "x" ? thick : long), material, parent, at[0], y, at[1])
      rail(0.5, 0.02, pane, panes, base + 0.2).castShadow = false
      rail(0.03, 0.05, dark, slab, base + 0.46)
      if (winter) rail(0.05, 0.08, white, slab, base + 0.495)
    })
    const front = free.reduce<(typeof free)[number] | undefined>((best, one) => (!best || (one[0] === "x" ? wide : deep) > (best[0] === "x" ? wide : deep) ? one : best), undefined)
    if (front) {
      const [axis, px, pz, side] = front
      planter(wx(px) - (axis === "z" ? side * 0.18 : 0), base + 0.02, wz(pz) - (axis === "x" ? side * 0.18 : 0), (axis === "x" ? wide : deep) - 0.4, axis)
    }
  }
  const taken = balconies()
  outer("window").filter(({ rect, bottom }) => bottom >= 50 && !taken.some((one) => overlaps(one, [rect[0] - 30, rect[1] + 30, rect[2] - 30, rect[3] + 30]))).forEach(({ axis, from, to, middle, thick, outward, bottom }, i) => {
    if (i % 2) return
    const [at, face] = [(from + to) / 2, middle + outward * (thick / 2 + 18)]
    const long = Math.min((wx(to) - wx(from)) * 0.9, 1.3)
    if (long > 0.3) planter(wx(axis === "x" ? at : face), wy(bottom) - 0.08, wz(axis === "x" ? face : at), long, axis)
  })
  fuse(slab)

  const city = createCity(stage, season, [cx, cz])
  city.group.traverse((one) => one.layers.set(BEHIND))

  const inside = (x: number, z: number) => x > x0 - 0.35 && x < x1 + 0.35 && z > z0 - 0.35 && z < z1 + 0.35
  const [reachX, reachZ] = [w + 14, d + 14]
  const drops = Array.from({ length: DROPS }, () => {
    let [x, z] = [cx, cz]
    while (inside(x, z)) [x, z] = [cx + (Math.random() - 0.5) * reachX, cz + (Math.random() - 0.5) * reachZ]
    return { x, z, from: Math.random() * FALL, pace: 0.7 + Math.random() * 0.6 }
  })
  const points = (each: number) => new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 3 * each), 3))
  const flakes = new THREE.Points(points(1), new THREE.PointsMaterial({ map: glowTexture, color: 0xffffff, size: 0.2, transparent: true, depthWrite: false }))
  const streaks = new THREE.LineSegments(points(2), new THREE.LineBasicMaterial({ color: 0xa9c8ea, transparent: true, opacity: 0.6, depthWrite: false }))
  const tones = LEAVES[season] ?? []
  const falling = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.09), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), tones.length ? 90 : 0)
  for (let i = 0; i < falling.count; i++) falling.setColorAt(i, new THREE.Color(tones[i % tones.length]))
  falling.frustumCulled = flakes.frustumCulled = streaks.frustumCulled = false
  world.add(flakes, streaks, falling)

  const leaf = new THREE.Object3D()
  const move = (time: number, weather: Weather) => {
    city.move(time, weather)
    const built = shared.intro > 0.9
    flakes.visible = built && weather.snow > 0.02
    streaks.visible = built && weather.rain > 0.02
    falling.visible = built
    if (flakes.visible) {
      const at = flakes.geometry.getAttribute("position") as THREE.BufferAttribute
      drops.forEach(({ x, z, from, pace }, i) => at.setXYZ(i, x + Math.sin(time + i) * 0.15, TOP - ((time * 0.6 * pace + from) % FALL), z))
      at.needsUpdate = true
      flakes.geometry.setDrawRange(0, Math.round(DROPS * weather.snow))
    }
    if (streaks.visible) {
      const at = streaks.geometry.getAttribute("position") as THREE.BufferAttribute
      drops.forEach(({ x, z, from, pace }, i) => {
        const y = TOP - ((time * 7 * pace + from) % FALL)
        at.setXYZ(i * 2, x, y, z)
        at.setXYZ(i * 2 + 1, x - 0.05, y + 0.4, z)
      })
      at.needsUpdate = true
      streaks.geometry.setDrawRange(0, Math.round(DROPS * weather.rain) * 2)
    }
    if (!falling.count) return
    for (let i = 0; i < falling.count; i++) {
      const { x, z, from } = drops[i]!
      leaf.position.set(x + Math.sin(time * 0.5 + i) * 0.3, 2.4 - ((time * 0.4 + from) % 4.5), z)
      leaf.rotation.set(time + i, i * 2, time * 0.7 + i)
      leaf.scale.setScalar(inside(leaf.position.x, z) ? 0 : 1 + (i % 3) * 0.3)
      leaf.updateMatrix()
      falling.setMatrixAt(i, leaf.matrix)
    }
    falling.instanceMatrix.needsUpdate = true
  }
  return { move, solid: [slab, panes] }
}

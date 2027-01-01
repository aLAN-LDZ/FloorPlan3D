import * as THREE from "three"
import { LIBRARY } from "../building/items"
import { CM, ENTRY_STEP, FOOTPRINT, GROUNDS, H, ITEMS, LAND, PATIO, PATIO_TOP, PLAIN_PATIO, placed, TERRACES, wx, wy, wz } from "../building/plan"
import { BUSHES, CAR_SIZE, CAR_TURN, CAR_X, CAR_Z, DRIVE_START, DRIVEWAY, edgeZ, gateZ, HOUSE_X, ISLAND_RADIUS, ISLAND_Z, SEDAN_TURN, SEDAN_X, SEDAN_Z, TREES, WICKET, WIDER } from "../constants"
import { clearOf } from "../house/paving"
import { SEPTIC } from "../devices/septic"
import type { YardMemory } from "../resident/yard"
import { worldUV } from "../building/solids"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import { layPaving } from "./paving"
import { createTerrain } from "./terrain"
import { mowingMap, mowingRoute, type Obstacle } from "./lawn-mowing"
import type { SeasonLook } from "./season"

const PAVED = [
  ...[...FOOTPRINT, ...PATIO, ...(ENTRY_STEP ? [ENTRY_STEP] : [])].map(([x0, x1, z0, z1]) => [wx(x0!), wx(x1!), wz(z0!), wz(z1!)] as const),
  ...(GROUNDS.last ? [...GROUNDS.path, [GROUNDS.last[0], GROUNDS.last[1], GROUNDS.last[2], GROUNDS.aslant ? 7.3 : 999] as const] : GROUNDS.trail ? [[HOUSE_X - 0.53, HOUSE_X + 0.53, 2.5, GROUNDS.aslant ? 7.3 : 999] as const] : []),
  ...(!GROUNDS.paved ? [] : [GROUNDS.own.drive ? [DRIVEWAY[0] - 0.02, DRIVEWAY[1] + 0.02, DRIVE_START, 999] as const : [-4.6, -1.62, 0, 999] as const]),
]
const LAWN_OBSTACLES: readonly Obstacle[] = [
  ...GROUNDS.garages.map(([a, , c]): Obstacle => [(a![0] + c![0]) / 2, (a![1] + c![1]) / 2, Math.hypot(a![0] - c![0], a![1] - c![1]) / 2]),
  ...TREES.map(([x, z]): Obstacle => [x, z, 0.22]), ...BUSHES,
  ...ITEMS.filter(({ room }) => !room).map(({ item, at: [x, z] }): Obstacle => [wx(x), wz(z), (Math.max(...(LIBRARY[item]?.size.slice(0, 2) ?? [60])) / 2) * CM]),
  [5.25 + WIDER, -0.05, 0.75], ...GROUNDS.lamps.filter(([x]) => GROUNDS.last || x > HOUSE_X).map(([x, z]): Obstacle => [x, z, 0.1]),
  ...(GROUNDS.own.drive ? [...(placed("suv") ? [[CAR_X, CAR_Z, CAR_TURN]] : []), ...(placed("sedan") ? [[SEDAN_X, SEDAN_Z, SEDAN_TURN]] : [])].flatMap(([x, z, turn]) => [-1, 0, 1].map((k): Obstacle => [x! + (Math.sin(turn!) * k * CAR_SIZE[1]) / 3, z! + (Math.cos(turn!) * k * CAR_SIZE[1]) / 3, 0.55])) : []),
  ...(placed("station") ? [[...GROUNDS.outposts.station.disc, 0.38] as const] : []), ...(placed("septic") ? [[...GROUNDS.outposts.septic.disc, SEPTIC.radius + 0.05] as const] : []), ...[...GROUNDS.gates.flatMap(({ disc: { from, to } }) => [from, to]).filter((x) => Math.abs(x) < ISLAND_RADIUS - 0.5), ...WICKET].map((x): Obstacle => [x, gateZ(x), 0.08]),
]

const { disc: NEAR, land: FAR } = GROUNDS.outposts.septic
const inSeptic = ([a, b]: readonly [number, number], x: number, z: number) => placed("septic") && Math.hypot(x - a, z - b) < SEPTIC.radius
const vacated = (x: number, z: number) => !!LAND && NEAR !== FAR && inSeptic(NEAR, x, z)

const DRY = 0xb8bcc2

export const evenSides = (shader: { fragmentShader: string }) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <normal_fragment_begin>",
    "#include <normal_fragment_begin>\nnormal = normalize(vNormal);",
  )
}

function paving(left: number, right: number, from: number, thick: number, edge = edgeZ) {
  const shape = new THREE.Shape().moveTo(left, -from).lineTo(right, -from)
  for (let i = 0; i <= 12; i++) {
    const x = THREE.MathUtils.lerp(right, left, i / 12)
    shape.lineTo(x, -Math.max(edge(x), from + 0.01))
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2)
}

const FIELDS = 6

export type Lawn = ReturnType<typeof createLawn>
export function createLawn(stage: Stage, parts: { yard: YardMemory; season: SeasonLook }) {
  const { texture, world, plasterBump, woodMap, spread } = stage
  const { lasts, ageOf } = parts.yard
  const { look, snowy, season } = parts.season

  const lawnMap = texture(512, [1, 1], (g, s) => {
    g.fillStyle = look.lawn[0]
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 500; i++) {
      const x = Math.random() * s
      const y = Math.random() * s
      const radius = 10 + Math.random() * 30
      const spot = g.createRadialGradient(x, y, 0, x, y, radius)
      spot.addColorStop(0, look.lawn[Math.random() > 0.5 ? 1 : 2]!)
      spot.addColorStop(1, snowy ? "rgba(223,232,241,0)" : "rgba(0,0,0,0)")
      g.fillStyle = spot
      g.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  })
  const lawn = mesh(new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS - 0.05, 0.28, 96), new THREE.MeshLambertMaterial({ map: lawnMap }), world, 0, -0.14, ISLAND_Z)
  lawn.castShadow = false
  const soil = mesh(new THREE.CylinderGeometry(ISLAND_RADIUS - 0.05, ISLAND_RADIUS - 0.25, 0.5, 96), mat(0x4a3527, { roughness: 1, bumpMap: plasterBump, bumpScale: 4 }), world, 0, -0.52, ISLAND_Z)
  const base = mesh(new THREE.CylinderGeometry(ISLAND_RADIUS - 0.25, ISLAND_RADIUS - 0.4, 0.1, 96), mat(0x1f2937, { metalness: 0.8, roughness: 0.3 }), world, 0, -0.82, ISLAND_Z)
  createTerrain(stage, [lawn, soil, base], lawnMap)
  const lay = (left: number, right: number, from: number, thick: number, material: THREE.Material, y: number, until?: number) => {
    const one = mesh(paving(left, right, from, thick), material, world, 0, y, 0)
    if (!LAND) return
    const usual = one.geometry
    spread.onMove((value) => {
      if (one.geometry !== usual) one.geometry.dispose()
      one.geometry = value ? paving(left, right, from, thick, until === undefined ? spread.rimZ : (x) => Math.min(THREE.MathUtils.lerp(edgeZ(x), until, value), spread.rimZ(x))) : usual
      one.visible = !value || spread.rimZ((left + right) / 2) > from + 0.05
    })
  }

  const slabs = texture(512, [1, 1], (g, s) => {
    g.fillStyle = "#b4b5b5"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "70,74,80"},0.05)`
      g.fillRect(Math.random() * s, Math.random() * s, 40 + Math.random() * 160, 1 + Math.random() * 3)
    }
    g.fillStyle = "rgba(50,54,60,0.7)"
    g.fillRect(0, 0, s, 4)
    g.fillRect(0, 0, 4, s)
  })
  const stone = mat(0xffffff, { map: slabs, roughness: 0.9, bumpMap: plasterBump, bumpScale: 1 })
  const terrace = new THREE.Group()
  world.add(terrace)
  const boards = mat(0x8a7a68, { map: woodMap, roughness: 0.8 })
  for (const [rect, top, floor] of [...PLAIN_PATIO.map((one) => [one, PATIO_TOP, "paving"] as const), ...TERRACES.map(({ over, floor }) => [over, PATIO_TOP, floor] as const), ...(ENTRY_STEP ? [[ENTRY_STEP, -17, "paving"] as const] : [])]) {
    const [x0, x1, z0, z1] = rect
    const slab = new THREE.BoxGeometry(wx(x1) - wx(x0), wy(top) - wy(H.terrain), wz(z1) - wz(z0))
      .translate((wx(x0) + wx(x1)) / 2, wy(top) / 2, (wz(z0) + wz(z1)) / 2)
    mesh(worldUV(slab, floor === "deck" ? 120 : 56), floor === "deck" ? boards : stone, terrace)
  }
  fuse(terrace)
  const slabStone = mat(0xc3c7cc, { bumpMap: plasterBump, bumpScale: 1.5 })
  const SLABS = 7
  if (GROUNDS.last) {
    for (const one of GROUNDS.path) {
      if (one === GROUNDS.last) lay(one[0], one[1], one[2], 0.07, slabStone, -0.005, GROUNDS.aslant ? one[3] : undefined)
      else mesh(box(one[1] - one[0], 0.07, one[3] - one[2]), slabStone, spread.patchAt((one[0] + one[1]) / 2, (one[2] + one[3]) / 2), (one[0] + one[1]) / 2, 0.03 - 0.002 * GROUNDS.path.indexOf(one), (one[2] + one[3]) / 2)
    }
  } else if (GROUNDS.trail) for (let i = 0; i < SLABS; i++) mesh(box(1, 0.07, 0.44), slabStone, spread.patchAt(HOUSE_X, 3.4 + i * 0.56), HOUSE_X, 0.03, 3.08 + i * 0.56)
  if (GROUNDS.trail) lay(HOUSE_X - 0.5, HOUSE_X + 0.5, 2.86 + SLABS * 0.56, 0.07, slabStone, -0.005, GROUNDS.aslant ? 7.3 : undefined)

  const driveStone = mat(snowy ? DRY : look.paving, { bumpMap: plasterBump, bumpScale: 1.5 })
  if (GROUNDS.paved) lay(...DRIVEWAY, DRIVE_START, 0.06, driveStone, -0.01)
  GROUNDS.surfaces.forEach((shape, i) => layPaving(stage, [shape], driveStone, -0.01 + 0.0015 * (i + 1), 0.06))

  const coarse = matchMedia("(pointer: coarse)").matches
  const wind = { value: 0 }
  const fields: { grass: THREE.InstancedMesh; all: number }[] = []
  const mowRoute = season === "summer" ? mowingRoute(LAWN_OBSTACLES) : []
  const mowMap = mowRoute.length ? mowingMap(mowRoute) : null
  const mown = { value: mowMap && lasts("mow") ? mowMap.length + 1 : 0 }
  const regrown = { value: Math.min(ageOf("mow"), 1) }

  {
    const LEVELS = 4
    const positions: number[] = []
    const colors: number[] = []
    const normals: number[] = []
    const indices: number[] = []
    for (let l = 0; l <= LEVELS; l++) {
      const h = l / LEVELS
      const half = 0.013 * (1 - h ** 1.6)
      const light = 0.35 + h * 0.65
      for (const side of [-1, 1]) {
        positions.push(side * half, h, h * h * 0.4)
        colors.push(light * (0.9 + h * 0.15), light, light * 0.75)
        normals.push(side * 0.25, 1, 0.15)
      }
      if (l < LEVELS) {
        const i = l * 2
        indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
      }
    }
    const blade = new THREE.BufferGeometry()
    blade.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
    blade.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    blade.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
    blade.setIndex(indices)

    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    material.onBeforeCompile = (shader) => {
      evenSides(shader)
      spread.growing(shader)
      shader.uniforms.uWind = wind
      shader.vertexShader = `uniform float uWind;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float gust = sin(uWind * 1.6 + instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.9)
          + 0.4 * sin(uWind * 3.7 + instanceMatrix[3].x * 4.0);
        transformed.z += gust * 0.16 * position.y * position.y;`,
      )
      if (!mowMap) return
      shader.uniforms.uMown = mown
      shader.uniforms.uRegrown = regrown
      shader.vertexShader = `uniform float uMown;\nuniform float uRegrown;\nattribute vec2 mowAt;\n${shader.vertexShader}`.replace(
        "transformed.z += gust",
        `if (mowAt.x < uMown) {
          transformed.yz *= mix(0.45, 1.0, uRegrown);
          vColor.rgb *= mix(mowAt.y > 0.0 ? 1.35 : 1.08, 1.0, uRegrown);
        }
        transformed.z += gust`,
      )
    }

    const count = Math.round((coarse ? 30000 : 75000) * look.grassShare)
    interface Blade { matrix: THREE.Matrix4; color: THREE.Color; mow: [number, number]; span: readonly [number, number] }
    const blades: Blade[][] = Array.from({ length: FIELDS ** 2 }, () => [])
    const fieldOf = (at: number) => THREE.MathUtils.clamp(Math.floor((at / ISLAND_RADIUS + 1) / 2 * FIELDS), 0, FIELDS - 1)
    const dummy = new THREE.Object3D()
    const tone = new THREE.Color()
    const bladeAt = (x: number, z: number, wide = 1): Blade => {
      const patch = Math.sin(x * 1.7 + 1) * Math.cos(z * 1.4) + 0.5 * Math.sin(x * 4.1 + z * 3.3)
      dummy.position.set(x, -0.01, z)
      dummy.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.5)
      const height = (0.15 + Math.random() * 0.1 + patch * 0.025) * look.grassHeight
      dummy.scale.set((0.8 + Math.random() * 0.5) * wide, height, height)
      dummy.updateMatrix()
      return {
        span: vacated(x, z) ? [0.05, 2] : spread.spanOf(x, z),
        matrix: dummy.matrix.clone(),
        color: new THREE.Color().setHSL(look.grass[0] + patch * 0.012 + Math.random() * 0.035, look.grass[1] + Math.random() * 0.1, look.grass[2] + patch * 0.018 + Math.random() * 0.06),
        mow: mowMap ? [Math.min(mowMap.whenAt(x, z), 1e6), mowMap.wayAt(x, z)] : [0, 0],
      }
    }
    const bare = (x: number, z: number) => PAVED.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1) || inSeptic(FAR, x, z) || (!LAND && inSeptic(NEAR, x, z)) || !clearOf(GROUNDS.surfaces, x, z, 0) || !clearOf(GROUNDS.garages, x, z, 0)
    for (let i = 0; i < count;) {
      const angle = Math.random() * Math.PI * 2
      const radius = Math.sqrt(Math.random()) * (ISLAND_RADIUS - 0.04)
      const [x, z] = [Math.cos(angle) * radius, ISLAND_Z + Math.sin(angle) * radius]
      if (bare(x, z)) continue
      blades[fieldOf(x) + FIELDS * fieldOf(z - ISLAND_Z)]!.push(bladeAt(x, z))
      i++
    }
    if (LAND) {
      const { centre: [cx, cz], radius: far } = LAND
      const density = count / (Math.PI * ISLAND_RADIUS ** 2)
      const tries = Math.PI * far ** 2 * density
      const most = Math.min(LAND.area * density, count * 1.3)
      const share = most / (LAND.area * density)
      const extra: Blade[] = []
      for (let i = 0; i < tries * share; i++) {
        const angle = Math.random() * Math.PI * 2
        const radius = Math.sqrt(Math.random()) * far
        const [x, z] = [cx + Math.cos(angle) * radius, cz + Math.sin(angle) * radius]
        if (LAND.inDisc(x, z, 0.04) || !LAND.within(x, z) || bare(x, z)) continue
        const one = bladeAt(x, z, Math.min(1 / share, snowy ? 1.3 : 2.6))
        if (mowMap) one.mow = [mowMap.length, Math.floor(z / 0.5) % 2 ? 1 : -1]
        extra.push(one)
      }
      blades.push(extra)
    }
    for (const field of blades) {
      if (!field.length) continue
      const shape = new THREE.BufferGeometry().setIndex(blade.index)
      for (const [name, attribute] of Object.entries(blade.attributes)) shape.setAttribute(name, attribute)
      if (mowMap) shape.setAttribute("mowAt", new THREE.InstancedBufferAttribute(Float32Array.from(field.flatMap(({ mow }) => mow)), 2))
      if (LAND) shape.setAttribute("landSpan", new THREE.InstancedBufferAttribute(Float32Array.from(field.flatMap(({ span }) => span)), 2))
      const grass = new THREE.InstancedMesh(shape, material, field.length)
      field.forEach(({ matrix, color }, i) => {
        grass.setMatrixAt(i, matrix)
        grass.setColorAt(i, color)
      })
      grass.receiveShadow = true
      world.add(grass)
      fields.push({ grass, all: field.length })
      if (field === blades[FIELDS ** 2]) {
        grass.visible = false
        spread.onMove((value) => { grass.visible = value > 0 })
      }
    }

    if (look.flowers) {
      const petal = new THREE.SphereGeometry(0.026, 8, 6)
      const petalMaterial = mat(0xffffff, { roughness: 0.6 })
      const more = LAND ? Math.min(Math.round(look.flowers * (LAND.area / (Math.PI * ISLAND_RADIUS ** 2))), look.flowers * 3) : 0
      const all = look.flowers + more
      const flowers = new THREE.InstancedMesh(petal, petalMaterial, all)
      const spans: number[] = []
      const cutAt = mowMap && new Float32Array(all)
      if (cutAt || LAND) {
        petalMaterial.onBeforeCompile = (shader) => {
          spread.growing(shader)
          if (!cutAt) return
          shader.uniforms.uMown = mown
          shader.uniforms.uRegrown = regrown
          shader.vertexShader = `uniform float uMown;\nuniform float uRegrown;\nattribute float cutAt;\n${shader.vertexShader}`.replace(
            "#include <begin_vertex>", "#include <begin_vertex>\nif (cutAt < uMown) transformed *= smoothstep(0.4, 1.0, uRegrown);",
          )
        }
      }
      for (let i = 0; i < all;) {
        const outer = i >= look.flowers ? LAND : null
        const angle = Math.random() * Math.PI * 2
        const radius = Math.sqrt(Math.random()) * (outer ? outer.radius : ISLAND_RADIUS - 0.3)
        const x = (outer ? outer.centre[0] : 0) + Math.cos(angle) * radius
        const z = (outer ? outer.centre[1] : ISLAND_Z) + Math.sin(angle) * radius
        const span = outer && (outer.inDisc(x, z) || !outer.within(x, z, 0.3)) ? [2, -1] : spread.spanOf(x, z)
        if (PAVED.some(([x0, x1, z0, z1]) => x > x0 - 0.05 && x < x1 + 0.05 && z > z0 - 0.05 && z < z1 + 0.05) || inSeptic(FAR, x, z) || (!LAND && inSeptic(NEAR, x, z)) || !clearOf(GROUNDS.surfaces, x, z, 0.05) || !clearOf(GROUNDS.garages, x, z, 0.05)) continue
        spans.push(...span)
        dummy.position.set(x, 0.17 + Math.random() * 0.06, z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 0.6, 1)
        dummy.updateMatrix()
        flowers.setMatrixAt(i, dummy.matrix)
        if (cutAt) cutAt[i] = outer ? mowMap!.length : Math.min(mowMap!.whenAt(x, z), 1e6)
        flowers.setColorAt(i, tone.set(look.petals[i % look.petals.length]!))
        i++
      }
      if (cutAt) petal.setAttribute("cutAt", new THREE.InstancedBufferAttribute(cutAt, 1))
      if (LAND) petal.setAttribute("landSpan", new THREE.InstancedBufferAttribute(Float32Array.from(spans), 2))
      world.add(flowers)
    }
  }

  const thinGrass = (indoors: number) => {
    for (const { grass, all } of fields) grass.count = Math.ceil(all * (indoors > 0.97 ? 0.5 : 1))
  }
  return { thinGrass, wind, coarse, mowMap, mown, mowRoute, regrown }
}

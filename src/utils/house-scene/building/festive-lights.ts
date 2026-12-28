import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { mat, mesh, type Stage } from "../stage"
import type { Plants } from "../world/plants"
import type { Home } from "./home"
import { FLATS, FRONT_FACE, HOUSE, ROOF, ROOFS, WALLS_BOX, wx, wy, wz } from "./plan"

const garland = (from: THREE.Vector3, to: THREE.Vector3) => {
  const length = from.distanceTo(to)
  const count = Math.round(length / 0.13)
  return Array.from({ length: count + 1 }, (_, i) => {
    const point = from.clone().lerp(to, i / count)
    point.y -= Math.abs(Math.sin((i / count) * Math.round(length / 0.55) * Math.PI)) * 0.06
    return point
  })
}

export type Festive = ReturnType<typeof createFestive>
export function createFestive(stage: Stage, parts: { plants: Plants; home: Home }) {
  const { glowTexture } = stage
  const { treeTips, trees } = parts.plants
  const { home } = parts.home

  const WARM_BULBS = [0xffd9a0, 0xffc46b].map((color) => new THREE.Color(color))
  const COLOR_BULBS = [0xffc46b, 0xff4d4d, 0x4ade80, 0x5aa9ff].map((color) => new THREE.Color(color))
  const bulbGeometry = new THREE.LatheGeometry(([
    [0.001, -0.042], [0.014, -0.036], [0.022, -0.02], [0.021, -0.004], [0.012, 0.014], [0.007, 0.024], [0.001, 0.026],
  ] as const).map(([x, y]) => new THREE.Vector2(x, y)), 10)
  const lights: THREE.InstancedMesh[] = []
  const lightStrings: { bulbs: THREE.InstancedMesh; halos: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>; palette: THREE.Color[]; wire?: THREE.Mesh }[] = []
  const wireMaterial = mat(0x1c2a22, { roughness: 0.8 })
  function hangLights(parent: THREE.Object3D, points: THREE.Vector3[], palette: THREE.Color[], cables: THREE.BufferGeometry[] = []) {
    const bulbs = new THREE.InstancedMesh(bulbGeometry, new THREE.MeshBasicMaterial({ toneMapped: false }), points.length)
    points.forEach((point, i) => {
      bulbs.setMatrixAt(i, new THREE.Matrix4().setPosition(point))
      bulbs.setColorAt(i, palette[i % palette.length]!)
    })
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(points.length * 3), 3))
    const halos = new THREE.Points(geometry, new THREE.PointsMaterial({
      map: glowTexture, size: 0.3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }))
    bulbs.visible = halos.visible = false
    parent.add(bulbs, halos)
    lights.push(bulbs)
    const wire = cables.length ? mesh(mergeGeometries(cables)!, wireMaterial, parent) : undefined
    if (wire) wire.castShadow = wire.visible = false
    lightStrings.push({ bulbs, halos, palette, wire })
  }
  const cable = (points: THREE.Vector3[]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 2, 0.005, 5)

  const icicles = (x0: number, x1: number, z: number, top: number) => {
    const [from, to] = [new THREE.Vector3(wx(x0 + 3), wy(top) - 0.04, wz(z) + 0.025), new THREE.Vector3(wx(x1 - 3), wy(top) - 0.04, wz(z) + 0.025)]
    const columns = Math.round(from.distanceTo(to) / 0.17)
    const lamps: THREE.Vector3[] = []
    const strands = [cable([from, to])]
    for (let i = 0; i <= columns; i++) {
      const at = from.clone().lerp(to, i / columns)
      const drop = [1, 3, 2, 4, 2, 3][i % 6]!
      const strand = Array.from({ length: drop }, (_, k) => at.clone().setY(from.y - 0.03 - k * 0.085))
      lamps.push(...strand)
      if (drop > 1) strands.push(cable([at, strand.at(-1)!]))
    }
    hangLights(home, lamps, WARM_BULBS, strands)
  }
  {
    const own = HOUSE.outside.icicles
    if (own) for (const one of own) icicles(...one)
    else for (const { over: [x0, x1, , z1], top, parapet = 0 } of FLATS) if (z1 > FRONT_FACE - 5) icicles(x0, x1, z1, top + parapet)
    if (ROOF?.ridge === "z") {
      const { cross, run, middle, eaves, top } = ROOF
      const [low, high, edge] = [wy(eaves) - 0.08, wy(top) - 0.08, wz(run[1] + 2) + 0.025]
      const left = garland(new THREE.Vector3(wx(cross[0]), low, edge), new THREE.Vector3(wx(middle), high, edge))
      const right = garland(new THREE.Vector3(wx(middle), high, edge), new THREE.Vector3(wx(cross[1]), low, edge))
      hangLights(home, [...left, ...right.slice(1)], WARM_BULBS, [cable(left), cable(right)])
    } else if (ROOFS.length) {
      for (const { reach: [x0, x1, , z1], slopes, low } of ROOFS) if (z1 > FRONT_FACE - 5 && slopes.some(({ side }) => side === "z+")) icicles(x0, x1, z1 + 4, low)
    } else icicles(ROOF?.run[0] ?? WALLS_BOX[0], ROOF?.run[1] ?? WALLS_BOX[1], (ROOF?.cross[1] ?? FRONT_FACE) + 4, ROOF?.eaves ?? 280)
    treeTips.forEach((tips, i) => hangLights(trees[i]!, tips, COLOR_BULBS))
  }
  const bulbColor = new THREE.Color()
  function twinkle(time: number, glow: number, night: number) {
    for (const { bulbs, halos, palette, wire } of lightStrings) {
      bulbs.visible = glow > 0.01
      halos.visible = bulbs.visible && night > 0.01
      if (wire) wire.visible = bulbs.visible
      if (!bulbs.visible) continue
      const halo = halos.geometry.getAttribute("color")
      for (let i = 0; i < bulbs.count; i++) {
        const shine = 0.78 + 0.22 * Math.sin(time * (1.1 + (i % 5) * 0.17) + i * 1.9)
        bulbs.setColorAt(i, bulbColor.copy(palette[i % palette.length]!).multiplyScalar(glow * shine))
        bulbColor.multiplyScalar(night * 0.5)
        halo.setXYZ(i, bulbColor.r, bulbColor.g, bulbColor.b)
      }
      bulbs.instanceColor!.needsUpdate = true
      halo.needsUpdate = true
    }
  }

  return { twinkle, lightStrings, lights }
}

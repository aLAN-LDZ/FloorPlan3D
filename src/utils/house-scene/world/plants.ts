import * as THREE from "three"
import { GROUNDS } from "../building/plan"
import { BUSHES, TREES } from "../constants"
import { mesh, type Stage } from "../stage"
import { evenSides, type Lawn } from "./lawn"
import type { SeasonLook } from "./season"

const FAR = GROUNDS.far
interface Clump { x: number; y: number; z: number; r: number }

interface Limb { from: THREE.Vector3; dir: THREE.Vector3; length: number; radius: number }

export type Plants = ReturnType<typeof createPlants>
export function createPlants(stage: Stage, parts: { season: SeasonLook; lawn: Lawn }) {
  const { texture } = stage
  const { look, season, winter, snowy } = parts.season
  const { wind, coarse } = parts.lawn

  const leafGeometry = (() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -1, 0.5, 0.16, 0, 0, 0, 1, -0.5, 0.16, 0], 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0.35, 0.94, 0, 0, 1, 0, -0.35, 0.94, 0], 3))
    g.setIndex([0, 2, 1, 0, 3, 2])
    return g
  })()
  const leafMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  leafMaterial.onBeforeCompile = (shader) => {
    evenSides(shader)
    shader.uniforms.uWind = wind
    shader.vertexShader = `uniform float uWind;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      transformed.y += 0.35 * sin(uWind * 2.6 + instanceMatrix[3].x * 9.0 + instanceMatrix[3].z * 7.0) * position.z;`,
    )
  }
  const coreMaterial = new THREE.MeshLambertMaterial({ color: look.core })

  function leafTone(tone: THREE.Color, hue: number, light: number, isTree: boolean) {
    const jitter = (Math.random() - 0.5) * 0.04
    if (season === "autumn") return tone.setHSL(0.03 + (hue - 0.235) * 1.9 + (jitter + 0.02) * 0.8, 0.68 + Math.random() * 0.17, light + 0.1)
    if (season === "spring") {
      if (isTree && Math.random() < 0.45) return tone.setHSL(0.93 + jitter, 0.6, 0.72 + light * 0.4)
      return tone.setHSL(hue + jitter, 0.5 + Math.random() * 0.12, light + 0.05)
    }
    return tone.setHSL(hue + jitter, 0.42 + Math.random() * 0.12, light)
  }

  function foliage(parent: THREE.Object3D, clumps: Clump[], perUnit: number, leafSize: number, hue: number) {
    const counts = clumps.map((c) => Math.round(perUnit * look.leafShare * c.r * c.r))
    const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, counts.reduce((sum, n) => sum + n, 0))
    const dummy = new THREE.Object3D()
    const up = new THREE.Vector3(0, 1, 0)
    const out = new THREE.Vector3()
    const tilt = new THREE.Quaternion()
    const euler = new THREE.Euler()
    const tone = new THREE.Color()
    let index = 0
    clumps.forEach((c, k) => {
      mesh(new THREE.IcosahedronGeometry(c.r * 0.62, 3), coreMaterial, parent, c.x, c.y, c.z).receiveShadow = false
      for (let i = 0; i < counts[k]!; i++) {
        out.randomDirection()
        const depth = 0.7 + Math.random() * 0.38
        dummy.position.set(c.x + out.x * c.r * depth, c.y + out.y * c.r * depth * 0.88, c.z + out.z * c.r * depth)
        dummy.quaternion.setFromUnitVectors(up, out)
        tilt.setFromEuler(euler.set((Math.random() - 0.5) * 1.5, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 1.5))
        dummy.quaternion.multiply(tilt)
        dummy.scale.setScalar(leafSize * (0.7 + Math.random() * 0.6))
        dummy.updateMatrix()
        leaves.setMatrixAt(index, dummy.matrix)
        const light = 0.2 + (depth - 0.7) * 0.2 + (out.y + 1) * 0.04 + Math.random() * 0.05
        leaves.setColorAt(index, leafTone(tone, hue, light, leafSize > 0.05))
        index++
      }
    })
    leaves.castShadow = true
    parent.add(leaves)
  }

  const barkBump = texture(256, [2, 2], (g, s) => {
    g.fillStyle = "#777"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 260; i++) {
      g.fillStyle = Math.random() > 0.5 ? "rgba(20,20,20,0.5)" : "rgba(220,220,220,0.3)"
      g.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 3, 20 + Math.random() * 60)
    }
  }, false)
  const barkMaterial = new THREE.MeshStandardMaterial({ color: 0x54402f, roughness: 1, bumpMap: barkBump, bumpScale: 5, envMapIntensity: 0.3 })
  function branch(parent: THREE.Object3D, points: [number, number, number][], radius: number) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    mesh(new THREE.TubeGeometry(curve, 14, radius, 9), barkMaterial, parent)
  }

  const twigGeometry = new THREE.CylinderGeometry(0.72, 1, 1, 7).translate(0, 0.5, 0)
  const twigMaterial = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.3 })

  function bareBranches(parent: THREE.Object3D, limbs: Limb[], splits: number, thinnest: number) {
    const tips: THREE.Vector3[] = []
    const parts: { matrix: THREE.Matrix4; color: THREE.Color }[] = []
    const up = new THREE.Vector3(0, 1, 0)
    const bark = new THREE.Color(0x54402f)
    const snow = new THREE.Color(0xf6faff)
    const put = (from: THREE.Vector3, turn: THREE.Quaternion, radius: number, length: number, color: THREE.Color) =>
      parts.push({ matrix: new THREE.Matrix4().compose(from, turn, new THREE.Vector3(radius, length, radius)), color })
    const grow = ({ from, dir, length, radius }: Limb, left: number) => {
      const STEPS = 4
      const at = from.clone()
      const heading = dir.clone().normalize()
      for (let step = 1; step <= STEPS; step++) {
        heading.add(new THREE.Vector3().randomDirection().multiplyScalar(0.16)).addScaledVector(up, 0.07).normalize()
        const turn = new THREE.Quaternion().setFromUnitVectors(up, heading)
        const thick = Math.max(thinnest, radius * (1 - 0.6 * (step - 1) / STEPS))
        const piece = length / STEPS
        put(at, turn, thick, piece * 1.06, bark)
        const flat = Math.hypot(heading.x, heading.z)
        if (snowy && flat > 0.35) put(at.clone().addScaledVector(up, thick * 0.55 + 0.004), turn, thick * 0.8 + 0.003, piece * 1.06, snow)
        at.addScaledVector(heading, piece)
        if (!left || step === 1) continue
        for (let i = 0; i < (step === STEPS ? 2 : 1); i++) {
          const aside = new THREE.Vector3().randomDirection().cross(heading).normalize()
          grow({
            from: at.clone(), dir: heading.clone().addScaledVector(aside, 0.65 + Math.random() * 0.45),
            length: length * (0.5 + Math.random() * 0.2), radius: thick * 0.62,
          }, left - 1)
        }
      }
      tips.push(at)
    }
    limbs.forEach((limb) => grow(limb, splits))
    const twigs = new THREE.InstancedMesh(twigGeometry, twigMaterial, parts.length)
    parts.forEach(({ matrix, color }, i) => {
      twigs.setMatrixAt(i, matrix)
      twigs.setColorAt(i, color)
    })
    twigs.castShadow = true
    parent.add(twigs)
    return tips
  }

  const full = coarse ? 2600 : 5200
  const trees: THREE.Group[] = []
  const treeTips: THREE.Vector3[][] = []
  const KINDS = [[1.5, 0.26], [1.4, 0.235], [1.55, 0.275], [1.3, 0.25]] as const
  for (const [i, [x, z]] of [...TREES, ...FAR.trees].entries()) {
    const density = i < TREES.length ? full : full * 0.55
    const [s, hue] = KINDS[i % KINDS.length]!
    const tree = new THREE.Group()
    mesh(new THREE.CylinderGeometry(0.075, 0.14, 0.9, 14), barkMaterial, tree, 0, 0.42, 0)
    if (winter) {
      treeTips.push(bareBranches(tree, [
        { from: new THREE.Vector3(0, 0.84, 0), dir: new THREE.Vector3(0.05, 1, 0), length: 1.05, radius: 0.072 },
        ...Array.from({ length: 5 }, (_, i) => {
          const angle = (i / 5) * Math.PI * 2 + Math.random() * 0.6
          return {
            from: new THREE.Vector3(0, 0.7 + i * 0.05, 0), dir: new THREE.Vector3(Math.cos(angle), 0.95, Math.sin(angle)),
            length: 0.8 + Math.random() * 0.15, radius: 0.046,
          }
        }),
      ], 2, 0.007))
    } else {
      branch(tree, [[0, 0.75, 0], [0.03, 1.2, 0.02], [-0.04, 1.75, 0]], 0.065)
      branch(tree, [[0, 0.8, 0], [0.22, 1.1, 0.08], [0.42, 1.5, 0.14]], 0.042)
      branch(tree, [[0, 0.85, 0], [-0.2, 1.15, -0.05], [-0.42, 1.5, -0.1]], 0.042)
      branch(tree, [[0, 0.9, 0], [0.04, 1.15, 0.22], [0.06, 1.4, 0.4]], 0.036)
      const clumps = ([
        [0, 2.05, 0, 0.46], [0.44, 1.62, 0.14, 0.38], [-0.44, 1.62, -0.1, 0.4], [0.06, 1.55, 0.44, 0.35],
        [-0.02, 1.68, -0.42, 0.37], [0.28, 1.98, -0.2, 0.32], [-0.28, 1.98, 0.22, 0.33],
      ] as const).map(([cx, cy, cz, r]) => ({
        x: cx + (Math.random() - 0.5) * 0.14, y: cy + (Math.random() - 0.5) * 0.12, z: cz + (Math.random() - 0.5) * 0.14, r,
      }))
      foliage(tree, clumps, density, 0.052, hue)
    }
    tree.position.set(x, 0, z)
    tree.rotation.order = "XZY"
    tree.rotation.y = x * 2
    tree.scale.setScalar(s)
    stage.spread.patchAt(x, z).add(tree)
    trees.push(tree)
  }
  for (const [x, z, r] of [...BUSHES, ...FAR.bushes]) {
    const patch = stage.spread.patchAt(x, z)
    if (winter) {
      bareBranches(patch, Array.from({ length: 9 }, (_, i) => {
        const angle = (i / 9) * Math.PI * 2 + Math.random() * 0.4
        return {
          from: new THREE.Vector3(x + Math.cos(angle) * 0.04, 0, z + Math.sin(angle) * 0.04),
          dir: new THREE.Vector3(Math.cos(angle) * 0.7, 0.9, Math.sin(angle) * 0.7), length: r * (1.3 + Math.random() * 0.5), radius: 0.013,
        }
      }), 1, 0.006)
      continue
    }
    foliage(patch, [
      { x, y: r * 0.75, z, r },
      { x: x + r * 0.6, y: r * 0.55, z: z + r * 0.3, r: r * 0.7 },
      { x: x - r * 0.5, y: r * 0.5, z: z + r * 0.45, r: r * 0.65 },
    ], full * (BUSHES.some((one) => one[0] === x) ? 1.5 : 0.9), 0.036, 0.25)
  }

  return { leafGeometry, leafMaterial, trees, treeTips, barkMaterial }
}

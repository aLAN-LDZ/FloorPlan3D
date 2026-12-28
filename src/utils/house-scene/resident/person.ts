import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { PersonSpec } from "../house/format"
import { bodyAt } from "../house/people"
import { box, mat, mesh, type Stage } from "../stage"
import { tube, type Ring } from "./tube"

const { smoothstep } = THREE.MathUtils
const cloth = (color: number) => mat(color, { roughness: 0.95, envMapIntensity: 0.5 })
const JEANS = 0x2b3a52

type Season = Stage["options"]["season"]
interface Look {
  skin: number; hair: number; lips: number
  top: (season: Season) => number; pants: (season: Season) => number; wool: number; scarf: number
  beard: boolean; style: PersonSpec["style"]; backpack: boolean
  width: (y: number) => number; limbs: number
  scale: number; head: number; legs: number; trunk: number
}
const bySeason = (summer: number, winter: number, other: number) => (season: Season) => (season === "summer" ? summer : season === "winter" ? winter : other)
const CLOTHES = {
  broad: { skin: 0xc98f6e, lips: 0xa8604f, top: bySeason(0x8fa3ad, 0x3c4a45, 0x2c4a5e), pants: bySeason(0x8a7d69, JEANS, JEANS), wool: 0x7a7f80, scarf: 0xa59a86 },
  slim: { skin: 0xd8a582, lips: 0xb4544f, top: bySeason(0xf0e4d6, 0xd8cbb8, 0x8c3b4a), pants: bySeason(0x4f6b8c, 0x2a2d38, 0x31405c), wool: 0xa8455a, scarf: 0xa8455a },
  child: { skin: 0xe0b08e, lips: 0xb9675c, top: bySeason(0xf2b84b, 0x2f6fb5, 0xd9902f), pants: bySeason(0x3f7d8c, 0x24405f, JEANS), wool: 0xe0a53a, scarf: 0xe0a53a },
}
function lookOf({ age, figure, skin: tone, hair, style, beard = false, backpack = false, top, pants }: PersonSpec): Look {
  const { scale, head, legs, trunk } = bodyAt(age)
  const grown = THREE.MathUtils.clamp((age - 6) / 12, 0, 1)
  const slim = figure === "slim" ? grown : 0
  const clothes = CLOTHES[age < 14 ? "child" : figure]
  const color = (value: string) => new THREE.Color(value).getHex()
  const skin = color(tone)
  const knitted = top ? new THREE.Color(top).lerp(new THREE.Color(0xffffff), 0.25).getHex() : undefined
  return {
    skin, hair: color(hair), lips: skin === clothes.skin ? clothes.lips : new THREE.Color(skin).lerp(new THREE.Color(0x9c3a38), 0.42).getHex(),
    top: top ? () => color(top) : clothes.top, pants: pants ? () => color(pants) : clothes.pants, wool: knitted ?? clothes.wool, scarf: knitted ?? clothes.scarf,
    beard, style, backpack, width: (y) => 1 - 0.17 * slim * smoothstep(y, 0.49, 0.6), limbs: 1 - 0.14 * slim,
    scale: scale * (1 - 0.06 * slim), head: head + 0.02 * slim, legs, trunk,
  }
}

const HEAD: Ring[] = [
  [0, -0.071, 0.02, 0.003, 0.003], [0, -0.067, 0.017, 0.02, 0.02], [0, -0.05, 0.009, 0.034, 0.04], [0, -0.025, 0.002, 0.043, 0.05],
  [0, 0.002, -0.003, 0.047, 0.056], [0, 0.03, -0.005, 0.048, 0.059], [0, 0.054, -0.006, 0.04, 0.05], [0, 0.069, -0.007, 0.022, 0.028], [0, 0.073, -0.007, 0.002, 0.002],
]

const HIP_Y = 0.47

type Joint = "body" | "upper" | "head" | `${"hip" | "knee" | "ankle" | "shoulder" | "elbow"}${0 | 1}`
type Outfit = [Joint, THREE.Mesh][]

function stitch(parts: Outfit): Outfit {
  const alike = new Map<string, Outfit>()
  for (const part of parts) {
    const key = part[0] + (part[1].material as THREE.Material).uuid
    alike.set(key, [...(alike.get(key) ?? []), part])
  }
  return [...alike.values()].map((all) => {
    const [joint, first] = all[0]!
    const whole = new THREE.Mesh(mergeGeometries(all.map(([, one]) => {
      one.updateMatrix()
      const geometry = one.geometry.index ? one.geometry.toNonIndexed() : one.geometry
      for (const name of Object.keys(geometry.attributes)) if (!["position", "normal", "color"].includes(name)) geometry.deleteAttribute(name)
      return geometry.applyMatrix4(one.matrix)
    }))!, first.material)
    whole.castShadow = whole.receiveShadow = true
    return [joint, whole]
  })
}

function tailor(look: Look, season: Season): Outfit {
  const winter = season === "winter"
  const summer = season === "summer"
  const parts: Outfit = []
  const nowhere = new THREE.Group()
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, joint: Joint, x = 0, y = 0, z = 0) => {
    const one = mesh(geometry, material, nowhere, x, y, z)
    parts.push([joint, one])
    return one
  }
  const TOP = look.top(season)
  const skin = mat(look.skin, { roughness: 0.55 })
  const top = cloth(TOP)
  const trim = cloth(new THREE.Color(TOP).multiplyScalar(0.62).getHex())
  const pants = cloth(look.pants(season))
  const hairy = cloth(look.hair)
  const { limbs, width } = look
  const puff = winter ? 1.13 : 1
  const quilted = winter ? (_: number, t: number) => 0.965 + 0.06 * Math.sqrt(Math.abs(Math.sin(t * Math.PI * 6))) : undefined
  const slim = (rings: readonly Ring[]) => rings.map(([x, y, z, a, b]) => [x, y, z, a * limbs, b * limbs] as const)

  put(tube(slim([[0, 0.425, -0.002, 0.03, 0.02], [0, 0.445, -0.002, 0.085, 0.056], [0, 0.49, -0.004, 0.1, 0.068], [0, 0.54, 0, 0.092, 0.06], [0, 0.56, 0, 0.01, 0.01]])), pants, "body")
  const shoe = mat(winter ? 0x5a4231 : 0x5f666d, { roughness: 0.7 })
  const sole = mat(0xddd8cd, { roughness: 0.8 })
  for (const i of [0, 1] as const) {
    put(tube(slim([
      [0, 0.045, 0, 0.004, 0.004], [0, 0.03, 0, 0.036, 0.04], [0, -0.03, 0, 0.049, 0.053], [0, -0.12, 0.004, 0.045, 0.051], [0, -0.19, 0.004, 0.038, 0.042],
      ...(summer ? [[0, -0.215, 0.003, 0.041, 0.046], [0, -0.217, 0.003, 0.02, 0.02]] as const : [[0, -0.225, 0.003, 0.034, 0.037], [0, -0.25, 0.002, 0.004, 0.004]] as const),
    ])), pants, `hip${i}`)
    const [calf, cuff] = summer ? [0.88, 0.76] : [1, 1]
    put(tube(slim([
      [0, 0.03, 0.004, 0.004, 0.004], [0, 0.012, 0.005, 0.03 * calf, 0.034 * calf], [0, -0.02, 0.001, 0.035 * calf, 0.039 * calf], [0, -0.07, -0.006, 0.034 * calf, 0.041 * calf],
      [0, -0.14, -0.002, 0.03 * cuff, 0.034 * cuff], [0, -0.198, 0, 0.032 * cuff, 0.036 * cuff], [0, -0.212, 0, 0.031 * cuff, 0.035 * cuff], [0, -0.214, 0, 0.01, 0.01],
    ])), summer ? skin : pants, `knee${i}`)
    put(tube([
      [0, -0.022, -0.041, 0.002, 0.002], [0, -0.021, -0.037, 0.018, 0.02], [0, -0.014, -0.02, 0.026, 0.031], [0, -0.012, 0.005, 0.027, 0.032],
      [0, -0.024, 0.032, 0.028, 0.021], [0, -0.031, 0.06, 0.028, 0.016], [0, -0.034, 0.08, 0.019, 0.012], [0, -0.035, 0.088, 0.002, 0.002],
    ]), shoe, `ankle${i}`)
    put(tube([
      [0, -0.047, -0.046, 0.002, 0.002], [0, -0.047, -0.04, 0.02, 0.008], [0, -0.047, 0, 0.027, 0.0085], [0, -0.047, 0.05, 0.032, 0.0085], [0, -0.046, 0.08, 0.022, 0.0085], [0, -0.045, 0.094, 0.002, 0.002],
    ]), sole, `ankle${i}`)
    for (let lace = 0; lace < 3; lace++) put(box(0.024, 0.004, 0.004), sole, `ankle${i}`, 0, 0.011 - lace * 0.0085, 0.022 + lace * 0.0095)
  }

  const body = ([
    [0, 0.452, 0, 0.09, 0.06], [0, 0.445, 0, 0.112, 0.09], [0, 0.47, 0, 0.112, 0.087], [0, 0.55, 0.002, 0.103, 0.072], [0, 0.62, 0.004, 0.106, 0.072],
    [0, 0.7, 0.005, 0.119, 0.08], [0, 0.755, 0, 0.127, 0.077], [0, 0.795, -0.006, 0.118, 0.064], [0, 0.825, -0.008, 0.084, 0.05], [0, 0.846, -0.006, 0.05, 0.043], [0, 0.852, -0.005, 0.02, 0.02],
  ] as Ring[]).map(([x, y, z, side, across]): Ring => [x, y, z, side * width(y), across * (1 + width(y)) / 2])
  const folds = (angle: number, t: number) => 1 + Math.sin(t * 26 + Math.sin(angle * 2) * 2.4) * 0.011 * (1 - t)
  put(tube(body.map(([x, y, z, side, across]) => [x, y, z, side * (1 + (puff - 1) * 0.7), across * puff] as const), { around: 40, along: 60, relief: quilted ?? folds }), top, "upper")
  if (summer) put(new THREE.TorusGeometry(0.042, 0.006, 8, 28), trim, "upper", 0, 0.848, -0.004).rotation.x = Math.PI / 2 + 0.15
  else {
    put(tube([[0, 0.835, -0.004, 0.05, 0.046], [0, 0.846, -0.003, 0.049, 0.047], [0, 0.867, 0, 0.044, 0.045], [0, 0.87, 0, 0.036, 0.037], [0, 0.85, 0, 0.032, 0.033]]), trim, "upper")
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      ...body.slice(2, -2).map(([, y, z, , across]) => new THREE.Vector3(0, y, z + across * puff + 0.0015)), new THREE.Vector3(0, 0.865, 0.0475),
    ]), 40, 0.0035, 6), mat(0xaab2b8, { metalness: 0.7, roughness: 0.35 }), "upper")
    put(tube([[0, 0.434, 0, 0.09, 0.06], [0, 0.434, 0, 0.112 * puff, 0.09 * puff], [0, 0.455, 0, 0.115 * puff, 0.093 * puff], [0, 0.462, 0, 0.1, 0.066]], { around: 40 }), trim, "upper")
  }

  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1
    const [shoulder, elbow] = [`shoulder${i}`, `elbow${i}`] as const
    const sleeve = (rings: Ring[], material: THREE.Material, joint: Joint, thick = puff * limbs) =>
      put(tube(rings.map(([x, y, z, a, b]) => [x, y, z, a * thick, b * thick] as const), { relief: quilted }), material, joint)
    if (summer) {
      sleeve([[-side * 0.012, 0.034, -0.002, 0.004, 0.004], [-side * 0.006, 0.026, -0.002, 0.026, 0.032], [0, 0, 0, 0.037, 0.042], [0, -0.05, 0, 0.038, 0.043], [0, -0.085, 0, 0.038, 0.043], [0, -0.087, 0, 0.02, 0.02]], top, shoulder)
      sleeve([[0, -0.06, 0, 0.026, 0.03], [0, -0.11, 0.002, 0.026, 0.029], [0, -0.16, 0, 0.023, 0.025], [0, -0.19, 0, 0.003, 0.003]], skin, shoulder)
      sleeve([[0, 0.02, 0, 0.003, 0.003], [0, 0, 0, 0.022, 0.024], [0, -0.04, 0, 0.025, 0.027], [0, -0.1, 0, 0.018, 0.021], [0, -0.15, 0, 0.013, 0.017]], skin, elbow)
    } else {
      sleeve([[-side * 0.012, 0.034, -0.002, 0.004, 0.004], [-side * 0.006, 0.026, -0.002, 0.026, 0.032], [0, 0, 0, 0.037, 0.042], [0, -0.06, 0, 0.036, 0.04], [0, -0.13, 0, 0.032, 0.035], [0, -0.17, 0, 0.031, 0.034], [0, -0.197, 0, 0.003, 0.003]], top, shoulder)
      sleeve([[0, 0.026, 0, 0.003, 0.003], [0, 0.005, 0, 0.03, 0.033], [0, -0.05, 0, 0.031, 0.033], [0, -0.11, 0, 0.026, 0.028], [0, -0.128, 0, 0.026, 0.028]], top, elbow)
      sleeve([[0, -0.122, 0, 0.022, 0.024], [0, -0.128, 0, 0.0245, 0.0265], [0, -0.142, 0, 0.022, 0.024], [0, -0.145, 0, 0.01, 0.01]], trim, elbow)
    }
    const finger = (z: number, y: number, length: number, r: number) => tube([
      [0, y + 0.006, z, r, r], [-side * 0.001, y - length * 0.4, z, r, r], [-side * 0.006, y - length * 0.8, z * 0.95, r * 0.9, r * 0.9], [-side * 0.01, y - length, z * 0.9, 0.001, 0.001],
    ], { around: 8, along: 10 })
    const hand = mergeGeometries([
      tube([[0, -0.138, 0, 0.011, 0.014], [0, -0.152, 0, 0.011, 0.016], [0, -0.17, 0, 0.0115, 0.021], [0, -0.184, 0, 0.0095, 0.02], [0, -0.19, 0, 0.002, 0.004]], { around: 16 }),
      ...([[0.0155, 0.026], [0.0055, 0.03], [-0.0045, 0.028], [-0.014, 0.022]] as const).map(([z, length]) => finger(z, -0.183, length, 0.0053)),
      tube([[0, -0.156, 0.012, 0.005, 0.006], [-side * 0.003, -0.168, 0.024, 0.0058, 0.0058], [-side * 0.006, -0.184, 0.029, 0.005, 0.005], [-side * 0.007, -0.191, 0.029, 0.001, 0.001]], { around: 8, along: 10 }),
    ])!
    put(hand, winter ? cloth(0x2a2d31) : skin, elbow)
  }

  if (look.backpack) {
    const canvas = mat(0x6f6a55, { roughness: 0.9 })
    const canvasDark = mat(0x4d4a3c, { roughness: 0.9 })
    const back = -0.112 * (winter ? 1.08 : 1)
    put(tube([[0, 0.585, back, 0.004, 0.004], [0, 0.592, back, 0.068, 0.034], [0, 0.65, back, 0.075, 0.042], [0, 0.74, back, 0.07, 0.038], [0, 0.79, back + 0.004, 0.056, 0.028], [0, 0.808, back + 0.006, 0.004, 0.004]], {
      around: 32, along: 32,
      relief: (angle) => 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))) ** 0.65,
    }), canvas, "upper")
    put(box(0.1, 0.075, 0.026), canvasDark, "upper", 0, 0.642, back - 0.044)
    put(new THREE.TorusGeometry(0.014, 0.0035, 6, 14, Math.PI), canvasDark, "upper", 0, 0.808, back + 0.012)
    for (const side of [-1, 1]) {
      const strap = new THREE.CatmullRomCurve3(([
        [0.05, 0.79, -0.075], [0.058, 0.838, -0.03], [0.064, 0.826, 0.03], [0.068, 0.76, 0.074], [0.076, 0.68, 0.072], [0.098, 0.63, 0.03], [0.085, 0.62, -0.075],
      ] as const).map(([x, y, z]) => new THREE.Vector3(side * x * (winter ? 1.06 : 1), y + (winter ? 0.004 : 0), z * puff)))
      put(new THREE.TubeGeometry(strap, 36, 0.0075, 8), canvasDark, "upper")
    }
  }

  put(tube([[0, 0.83, -0.006, 0.034, 0.034], [0, 0.87, -0.003, 0.028, 0.03], [0, 0.91, 0.002, 0.028, 0.032]]), skin, "upper")
  const [tone, stubble, lips] = [new THREE.Color(look.skin), new THREE.Color(look.hair), new THREE.Color(look.lips)]
  put(tube(HEAD, {
    around: 72, along: 72,
    color(at, out) {
      out.copy(tone)
      const mouth = Math.hypot(at.x * 0.7, at.y + 0.036)
      const jaw = smoothstep(-at.y, 0.008 + Math.max(at.z, 0) * 0.35, 0.04) * smoothstep(mouth, 0.008, 0.015) * smoothstep(at.z, -0.025, 0)
      if (look.beard) out.lerp(stubble, jaw * 0.6)
      const lip = Math.abs(at.y + 0.037 - at.x * at.x * 14)
      if (at.z > 0.03) out.lerp(lips, 1 - smoothstep(lip + Math.abs(at.x) * 0.16, 0.0028, 0.0046))
    },
  }), mat(0xffffff, { vertexColors: true, roughness: 0.55 }), "head")
  put(tube([[0, 0.016, 0.047, 0.002, 0.002], [0, 0.008, 0.05, 0.005, 0.006], [0, -0.008, 0.054, 0.007, 0.0085], [0, -0.0145, 0.053, 0.0095, 0.007], [0, -0.019, 0.049, 0.004, 0.003]], { around: 14, along: 14 }), skin, "head")
  const eyeWhite = mat(0xf3efe9, { roughness: 0.25 })
  const iris = mat(0x3b2a1e, { roughness: 0.12 })
  for (const side of [-1, 1]) {
    put(new THREE.SphereGeometry(0.0095, 16, 12), eyeWhite, "head", side * 0.0185, 0.006, 0.0425).scale.set(1, 0.62, 0.8)
    put(new THREE.SphereGeometry(0.0052, 12, 10), iris, "head", side * 0.0182, 0.006, 0.0465)
    const lid = put(tube([[-0.0105, 0, 0, 0.001, 0.001], [0, 0.0035, 0.003, 0.002, 0.002], [0.0105, 0, 0, 0.001, 0.001]], { around: 8, along: 10 }), skin, "head", side * 0.0185, 0.0085, 0.047)
    lid.scale.set(1, 1, 0.8)
    const line = put(box(0.019, look.beard ? 0.0042 : 0.0028, 0.005), hairy, "head", side * 0.0195, 0.021, 0.0485)
    line.rotation.set(0, side * 0.32, -side * 0.01)
    const ear = put(tube([[0, -0.017, 0.004, 0.001, 0.001], [0, -0.01, 0.002, 0.005, 0.006], [0, 0.006, -0.002, 0.006, 0.011], [0, 0.016, -0.003, 0.001, 0.002]], { around: 14, along: 14 }), skin, "head", side * 0.049, -0.002, -0.006)
    ear.rotation.y = side * 0.35
  }
  if (look.style !== "bald") put(tube(HEAD.slice(2), {
    around: 72, along: 60,
    relief(angle, t, at) {
      const forward = at.z / 0.056
      const line = forward > 0 ? 0.004 + 0.034 * smoothstep(forward, 0.25, 0.8) : 0.004 - 0.042 * smoothstep(-forward, 0.15, 0.7)
      const grown = smoothstep(at.y - line, -0.003, 0.012)
      const strands = Math.sin(angle * 31 + t * 9) * 0.012 + Math.sin(angle * 13 - t * 14) * 0.014
      const quiff = smoothstep(forward, 0.1, 0.8) * smoothstep(at.y, 0.03, 0.055) * 0.12
      return 0.93 + grown * (winter ? 0.1 : 0.17 + strands + (look.beard ? quiff : 0))
    },
  }), hairy, "head")
  if (look.style === "long") {
    put(tube([
      [0, -0.172, -0.034, 0.03, 0.01], [0, -0.166, -0.034, 0.06, 0.024], [0, -0.12, -0.036, 0.064, 0.04], [0, -0.06, -0.026, 0.06, 0.05], [0, -0.01, -0.012, 0.057, 0.058],
      [0, 0.03, -0.008, 0.056, 0.066], [0, 0.056, -0.008, 0.047, 0.057], [0, 0.074, -0.009, 0.028, 0.035], [0, 0.082, -0.009, 0.002, 0.002],
    ], {
      around: 72, along: 72,
      relief(angle, t, at) {
        const flat = winter ? 0.13 * smoothstep(at.y, -0.03, 0.01) : 0
        const face = smoothstep(at.z, 0.014, 0.034) * (1 - smoothstep(at.y, 0.03, 0.048))
        return 1 - flat - face * 0.42 + Math.sin(angle * 29) * 0.012 + Math.sin(angle * 13 + t * 6) * 0.01
      },
    }), hairy, "head")
  }
  if (winter) {
    const wool = cloth(look.wool)
    put(tube([[0, 0.02, -0.006, 0.053, 0.062], [0, 0.018, -0.006, 0.058, 0.067], [0, 0.042, -0.007, 0.057, 0.066], [0, 0.045, -0.008, 0.052, 0.061], [0, 0.07, -0.011, 0.046, 0.054], [0, 0.09, -0.014, 0.024, 0.028], [0, 0.094, -0.014, 0.002, 0.002]], {
      around: 72, along: 30, relief: (angle) => 1 + Math.sin(angle * 24) * 0.012,
    }), wool, "head")
    put(new THREE.SphereGeometry(0.017, 16, 12), wool, "head", 0, 0.103, -0.014)
    const scarf = cloth(look.scarf)
    put(new THREE.TorusGeometry(0.047, 0.019, 12, 32), scarf, "upper", 0, 0.876, 0.002).rotation.x = Math.PI / 2 + 0.18
    put(box(0.04, 0.13, 0.016), scarf, "upper", 0.028, 0.805, 0.083).rotation.set(-0.12, 0, 0.1)
  }

  return stitch(parts)
}

export type Person = ReturnType<typeof createPerson>
const wardrobes = new WeakMap<Stage, Record<string, Outfit>>()

export function createPerson(stage: Stage, people: readonly PersonSpec[]) {
  const looks = Object.fromEntries(people.map((one) => [one.id, lookOf(one)]))
  const { world, options } = stage
  const joint = (parent: THREE.Object3D, x: number, y: number, z = 0) => {
    const group = new THREE.Group()
    group.position.set(x, y, z)
    parent.add(group)
    return group
  }
  const person = joint(world, 0, 0)
  const body = joint(person, 0, 0)
  const legs = [-1, 1].map((side) => {
    const hip = joint(body, side * 0.048, 0.5)
    const knee = joint(hip, 0, -0.23)
    return { hip, knee, ankle: joint(knee, 0, -0.205) }
  })
  const torso = joint(body, 0, HIP_Y)
  const upper = joint(torso, 0, -HIP_Y)
  const arms = [-1, 1].map((side) => {
    const shoulder = joint(upper, side * 0.108, 0.785)
    shoulder.rotation.z = side * 0.1
    return { shoulder, elbow: joint(shoulder, 0, -0.17) }
  })
  const head = joint(upper, 0, 0.96, 0.006)

  const wardrobe = wardrobes.get(stage) ?? {}
  wardrobes.set(stage, wardrobe)
  const hips = joint(body, 0, 0)
  const joints: Record<Joint, THREE.Object3D> = {
    body: hips, upper, head, hip0: legs[0]!.hip, hip1: legs[1]!.hip, knee0: legs[0]!.knee, knee1: legs[1]!.knee, ankle0: legs[0]!.ankle, ankle1: legs[1]!.ankle,
    shoulder0: arms[0]!.shoulder, shoulder1: arms[1]!.shoulder, elbow0: arms[0]!.elbow, elbow1: arms[1]!.elbow,
  }
  const outfits = people.map(({ id: who }) => {
    const clothes = (wardrobe[who] ??= tailor(looks[who]!, options.season)).map(([where, one]) => {
      const copy = one.clone()
      joints[where].add(copy)
      return copy
    })
    return { who, clothes }
  })
  function wear(who: string) {
    if (!looks[who]) return
    for (const one of outfits) for (const part of one.clothes) part.visible = one.who === who
    const { scale, legs: short, head: big, trunk, width } = looks[who]!
    body.scale.setScalar(scale)
    const lower = 0.49 * (1 - short)
    legs.forEach(({ hip }, i) => {
      hip.scale.setScalar(short)
      hip.position.set((i ? 1 : -1) * 0.048 * trunk, 0.5 - lower, 0)
    })
    hips.scale.setScalar(trunk)
    hips.position.y = HIP_Y * (1 - trunk) - lower
    torso.scale.setScalar(trunk)
    torso.position.y = HIP_Y - lower
    head.scale.setScalar(big)
    head.position.y = 0.889 + 0.071 * big
    arms.forEach(({ shoulder }, i) => { shoulder.position.x = (i ? 1 : -1) * 0.108 * width(0.785) })
  }
  wear(people[0]!.id)
  const target = new THREE.Vector3()
  function reachFor(arm: (typeof arms)[number], at: THREE.Vector3) {
    const [ARM, FOREARM] = [0.17, 0.165]
    person.updateWorldMatrix(true, true)
    upper.worldToLocal(person.localToWorld(target.copy(at))).sub(arm.shoulder.position)
    const distance = THREE.MathUtils.clamp(target.length(), 0.1, ARM + FOREARM - 0.004)
    const bend = Math.PI - Math.acos((ARM ** 2 + FOREARM ** 2 - distance ** 2) / (2 * ARM * FOREARM))
    arm.elbow.rotation.x = -bend
    const hand = new THREE.Vector3(0, -ARM - FOREARM * Math.cos(bend), FOREARM * Math.sin(bend)).normalize()
    arm.shoulder.quaternion.setFromUnitVectors(hand, target.normalize())
  }

  function walkPose(phase: number, amount: number) {
    const stride = Math.sin(phase) * amount
    person.position.y = 0.07 + Math.abs(stride) * 0.018
    legs.forEach(({ hip, knee, ankle }, i) => {
      const side = i ? -1 : 1
      hip.rotation.x = side * stride * 0.48
      knee.rotation.x = 0.08 * amount + Math.max(0, -side * Math.cos(phase)) * 0.8 * amount
      const lean = hip.rotation.x + knee.rotation.x
      ankle.rotation.x = -lean * (lean > 0 ? 0.35 : 0.75)
    })
    arms.forEach(({ shoulder, elbow }, i) => {
      const swing = (i ? 1 : -1) * stride
      shoulder.rotation.x = swing * 0.38
      elbow.rotation.x = -0.3 * amount - 0.08 + swing * 0.15
    })
  }

  return { arms, person, torso, legs, reachFor, walkPose, wear }
}

import * as THREE from "three"
import { box, mesh, type Stage } from "../stage"

export const autumnTone = (tone: THREE.Color) =>
  tone.setHSL(0.02 + Math.random() * 0.1, 0.65 + Math.random() * 0.2, 0.3 + Math.random() * 0.14)

const SEASONS = {
  spring: {
    lawn: ["#3c6a27", "rgba(104,158,58,0.35)", "rgba(38,76,26,0.35)"], paving: 0xb8bcc2,
    grass: [0.255, 0.5, 0.21], grassShare: 1, grassHeight: 0.9,
    flowers: 260, petals: [0xffffff, 0xfacc15, 0xc084fc, 0xf9a8d4], leafShare: 0.9, core: 0x55783c,
  },
  summer: {
    lawn: ["#2c4f1f", "rgba(74,116,42,0.35)", "rgba(24,48,18,0.35)"], paving: 0xb8bcc2,
    grass: [0.245, 0.46, 0.17], grassShare: 1, grassHeight: 1,
    flowers: 90, petals: [0xffffff, 0xfde68a, 0xf9a8d4], leafShare: 1, core: 0x35552a,
  },
  autumn: {
    lawn: ["#4b4a22", "rgba(122,98,42,0.35)", "rgba(42,42,18,0.35)"], paving: 0xaeaba6,
    grass: [0.17, 0.38, 0.18], grassShare: 0.9, grassHeight: 0.85,
    flowers: 0, petals: [0xffffff], leafShare: 0.7, core: 0x7a4a1e,
  },
  winter: {
    lawn: ["#dfe8f1", "rgba(255,255,255,0.4)", "rgba(176,196,216,0.35)"], paving: 0xdde4ec,
    grass: [0.57, 0.14, 0.7], grassShare: 0.3, grassHeight: 0.5,
    flowers: 0, petals: [0xffffff], leafShare: 0, core: 0,
  },
  thaw: {
    lawn: ["#4a4a28", "rgba(112,104,58,0.35)", "rgba(44,42,24,0.35)"], paving: 0xb8bcc2,
    grass: [0.17, 0.27, 0.19], grassShare: 0.8, grassHeight: 0.65,
    flowers: 0, petals: [0xffffff], leafShare: 0, core: 0,
  },
} as const

export type SeasonLook = ReturnType<typeof createSeasonLook>
export function createSeasonLook(stage: Stage) {
  const { options } = stage

  const season = options.season
  const winter = season === "winter"
  const snowy = winter && options.snow !== false
  const look = SEASONS[winter && !snowy ? "thaw" : season]
  const snowMaterial = new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.9, envMapIntensity: 0.6 })
  const snowCap = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (snowy) mesh(box(w, h, d), snowMaterial.clone(), parent, x, y, z)
  }

  return { look, winter, snowy, season, snowCap, snowMaterial }
}

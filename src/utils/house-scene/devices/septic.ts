import * as THREE from "three"
import { CM, placed } from "../building/plan"
import { SEPTIC_X, SEPTIC_Z } from "../constants"
import { fuse } from "../fuse"
import { mat, mesh, type Stage } from "../stage"
import type { SeasonLook } from "../world/season"

export const SEPTIC = { x: SEPTIC_X, z: SEPTIC_Z, radius: 62 * CM, height: 30 * CM } as const
const LID = 33 * CM

export type Septic = ReturnType<typeof createSeptic>
export function createSeptic({ spread, shared, options, texture, plasterBump }: Stage, { season }: { season: SeasonLook }) {
  const septic = new THREE.Group()
  septic.visible = placed("septic")
  septic.position.set(SEPTIC.x, 0, SEPTIC.z)
  septic.rotation.y = 0.5
  spread.patchAt(SEPTIC.x, SEPTIC.z).add(septic)
  const { radius, height } = SEPTIC

  const concrete = mat(0xa3a29d, { roughness: 0.95, bumpMap: plasterBump, bumpScale: 3 })
  const profile = [[radius, -0.03], [radius, height - 0.018], [radius - 0.018, height], [0, height]].map(([x, y]) => new THREE.Vector2(x, y))
  for (let i = 0; i < 3; i++) mesh(new THREE.LatheGeometry(profile.slice(i, i + 2), 56), concrete, septic)

  const iron = texture(256, [1, 1], (g, s) => {
    const c = s / 2
    g.fillStyle = "#4b4f55"
    g.fillRect(0, 0, s, s)
    g.save()
    g.beginPath()
    g.arc(c, c, s * 0.4, 0, Math.PI * 2)
    g.clip()
    g.fillStyle = "#2b2e33"
    g.fillRect(0, 0, s, s)
    g.fillStyle = "#6a6f76"
    const step = s / 14
    for (let x = 0; x < 15; x++) for (let y = 0; y < 15; y++) if ((x + y) % 2) g.fillRect(x * step + 2, y * step + 2, step - 4, step - 4)
    g.restore()
    g.strokeStyle = "#2b2e33"
    g.lineWidth = 5
    g.beginPath()
    g.arc(c, c, s * 0.455, 0, Math.PI * 2)
    g.stroke()
  })
  const metal = { roughness: 0.6, metalness: 0.12 }
  const frame = mat(0x3b3f45, metal)
  mesh(new THREE.CylinderGeometry(LID + 0.03, LID + 0.036, 0.016, 48), frame, septic, 0, height + 0.008, 0)
  const lid = mat(0xffffff, { ...metal, map: iron, bumpMap: iron, bumpScale: 2 })
  mesh(new THREE.CylinderGeometry(LID, LID, 0.014, 48), lid, septic, 0, height + 0.021, 0)
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 12).rotateZ(Math.PI / 2), frame, septic, 0, height + 0.024, -LID - 0.012)
  mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 20, Math.PI), frame, septic, 0, height + 0.026, LID * 0.72)

  if (season.snowy) mesh(new THREE.LatheGeometry([[radius + 0.006, height - 0.012], [radius - 0.012, height + 0.02], [LID + 0.055, height + 0.022], [LID + 0.034, height]].map(([x, y]) => new THREE.Vector2(x, y)), 56), season.snowMaterial, septic)

  fuse(septic)

  const glow = { value: 0 }
  const light = (fragment: string) => new THREE.ShaderMaterial({
    uniforms: { uGlow: glow }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt;
      void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uGlow; varying vec3 vAt;
      void main() {
        float light = ${fragment};
        gl_FragColor = vec4(1.0, 0.05, 0.03, light * uGlow);
        #include <colorspace_fragment>
      }`,
  })
  const [reach, rise] = [1.15, 0.62]
  const halo = new THREE.Group()
  halo.add(new THREE.Mesh(new THREE.RingGeometry(radius * 0.98, radius + reach, 72).rotateX(-Math.PI / 2).translate(0, height + 0.045, 0), light(`pow(1.0 - clamp((length(vAt.xz) - ${radius.toFixed(4)}) / ${reach.toFixed(2)}, 0.0, 1.0), 2.2) * 0.85`)))
  halo.add(new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.1, radius + 0.01, rise, 56, 1, true).translate(0, height + rise / 2, 0), light(`pow(1.0 - clamp((vAt.y - ${height.toFixed(4)}) / ${rise.toFixed(2)}, 0.0, 1.0), 2.0) * 0.45`)))
  halo.visible = false
  septic.add(halo)

  let warned = 0
  function warnSeptic(time: number, dt: number) {
    const step = options.reducedMotion ? 1 : dt / 0.8
    warned += THREE.MathUtils.clamp(Number(!!shared.state.alerts?.includes("septic")) - warned, -step, step)
    halo.visible = warned > 0.01
    glow.value = warned * (options.reducedMotion ? 0.8 : 0.6 + 0.4 * Math.sin(time * 4.2))
    for (const one of [concrete, lid]) one.emissive.setRGB(glow.value * 0.4, 0, 0)
  }
  return { warnSeptic }
}

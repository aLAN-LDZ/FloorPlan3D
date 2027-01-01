import * as THREE from "three"
import { heatColor } from "~/utils/heat-ramp"
import type { Stage } from "../stage"
import { CM, PATIO_TOP, PLOT, SIGHTS, floorOf, wx, wy, wz } from "./plan"

const FADE_SECONDS = 0.6
const OUTSIDE = Math.max(0.25, wy(PATIO_TOP) + 0.03) + 0.01
const PLAIN = 0.4
const REACH = new THREE.Color(0x38bdf8)

/** Pola widzenia kamer: fala, gdy czujnik kamery kogoś widzi, a na mapie obecności kolor ruchu. Kamera bez czujnika pokazuje na mapie sam zasięg. */
export function createSights({ world, shared, options }: Stage) {
  const sights = SIGHTS.map(({ id, view, sensors, reach, angle, rays: { eye, ends, round } }) => {
    const uniforms = {
      uEye: { value: new THREE.Vector2(wx(eye[0]), wz(eye[1])) }, uReach: { value: reach * CM },
      uIsland: { value: new THREE.Vector3(0, PLOT.size.middle, view === "outside" ? PLOT.size.radius - 0.15 : 1e4) },
      uTime: { value: 0 }, uSeen: { value: 0 }, uFill: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) },
    }
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `attribute float aside; varying vec2 vPlan; varying float vAside;
        void main() { vPlan = position.xz; vAside = aside; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec2 uEye; uniform float uReach; uniform vec3 uIsland; uniform float uTime; uniform float uSeen; uniform float uFill; uniform vec3 uTint; varying vec2 vPlan; varying float vAside;
        void main() {
          if (distance(vPlan, uIsland.xy) > uIsland.z) discard;
          float far = distance(vPlan, uEye);
          float share = far / uReach;
          float side = ${round ? "1.0" : `smoothstep(0.0, 0.12, min(vAside, far * ${THREE.MathUtils.degToRad(angle).toFixed(4)} - vAside))`};
          float body = (1.0 - 0.75 * smoothstep(0.15, 1.0, share)) * side;
          float rim = smoothstep(uReach - 0.07, uReach - 0.03, far) * 0.5;
          float wave = fract(far / 0.9 - uTime * 0.45);
          float ring = smoothstep(0.62, 0.97, wave) * (1.0 - smoothstep(0.97, 1.0, wave));
          float seen = uSeen * (0.2 + ring * 0.5) * body;
          float fill = uFill * body;
          gl_FragColor = vec4(mix(uTint, vec3(0.1, 0.88, 0.78), seen / max(seen + fill, 0.001)), max(max(fill, seen), rim * max(uFill, uSeen)));
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    })
    const spots: number[] = []
    const asides: number[] = []
    ends.slice(1).forEach((to, i) => {
      for (const [[x, z], step] of [[eye, 0], [ends[i]!, i], [to, i + 1]] as const) {
        spots.push(wx(x), 0, wz(z))
        asides.push(Math.hypot(x - eye[0], z - eye[1]) * CM * THREE.MathUtils.degToRad(angle) * step / (ends.length - 1))
      }
    })
    const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
      .setAttribute("aside", new THREE.Float32BufferAttribute(asides, 1))
    const sheet = new THREE.Mesh(geometry, material)
    sheet.position.y = view === "outside" ? OUTSIDE : wy(floorOf(view) + 6)
    sheet.renderOrder = 4
    sheet.visible = false
    world.add(sheet)
    return { id, view, sensors, sheet, uniforms }
  })

  function showSights(time: number, dt: number) {
    const { view = "outside", room, presence, heat, heatBlend } = shared.state
    const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
    const near = (now: number, goal: number) => now + THREE.MathUtils.clamp(goal - now, -step, step)
    for (const { id, view: own, sensors, sheet, uniforms } of sights) {
      const open = view === own && shared.intro === 1 && !room && (own === "outside" || (shared.cutSettled && shared.indoors < 0.3))
      const mapped = open && !!heat && !heatBlend
      const share = mapped ? heat[id] : undefined
      if (share !== undefined) {
        const [r, g, b] = heatColor(share)
        uniforms.uTint.value.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
      } else if (mapped) uniforms.uTint.value.copy(REACH)
      uniforms.uFill.value = near(uniforms.uFill.value, share !== undefined ? 0.5 + 0.3 * share : mapped && !sensors ? PLAIN : 0)
      uniforms.uSeen.value = near(uniforms.uSeen.value, open && !heat && presence?.[id]?.on ? 1 : 0)
      uniforms.uTime.value = time
      sheet.visible = Math.max(uniforms.uFill.value, uniforms.uSeen.value) > 0.005
    }
  }
  return { showSights }
}

import * as THREE from "three"
import { heatColor } from "~/utils/heat-ramp"
import type { Stage } from "../stage"
import { PATIO_TOP, PLOT, ZONES, wx, wy, wz } from "./plan"

const FADE_SECONDS = 0.6
/** Nad trawą i nad tarasem, żeby źdźbła nie przebijały mapy. */
const HIGH = Math.max(0.25, wy(PATIO_TOP) + 0.03)
const SEEN = "vec3(0.1, 0.88, 0.78)"
const SOFT = 0.55

/** Strefy na działce: mapa ruchu i fala tam, gdzie czujnik właśnie kogoś widzi. Widać je tylko w widoku z zewnątrz, przycięte do wyspy. */
export function createZones({ world, shared, options }: Stage) {
  const zones = ZONES.map(({ id, ring, middle: [x, z] }) => {
    const corners = ring.map(([px, pz]) => new THREE.Vector2(wx(px), wz(pz)))
    const uniforms = {
      uCorners: { value: corners }, uMiddle: { value: new THREE.Vector2(wx(x), wz(z)) }, uIsland: { value: new THREE.Vector3(0, PLOT.size.middle, PLOT.size.radius - 0.15) },
      uTime: { value: 0 }, uSeen: { value: 0 }, uFill: { value: 0 }, uTint: { value: new THREE.Color() },
    }
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 vPlan;
        void main() { vPlan = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec2 uCorners[${corners.length}]; uniform vec2 uMiddle; uniform vec3 uIsland; uniform float uTime; uniform float uSeen; uniform float uFill; uniform vec3 uTint; varying vec2 vPlan;
        void main() {
          float inside = uIsland.z - distance(vPlan, uIsland.xy);
          if (inside < 0.0) discard;
          float edge = min(inside, 1000.0);
          for (int i = 0; i < ${corners.length}; i++) {
            vec2 a = uCorners[i];
            vec2 side = uCorners[i == ${corners.length - 1} ? 0 : i + 1] - a;
            edge = min(edge, distance(vPlan, a + side * clamp(dot(vPlan - a, side) / dot(side, side), 0.0, 1.0)));
          }
          float body = 0.45 + 0.55 * smoothstep(0.0, ${SOFT.toFixed(2)}, edge);
          float rim = 1.0 - smoothstep(0.0, 0.07, edge);
          float far = distance(vPlan, uMiddle);
          float wave = fract(far / 0.9 - uTime * 0.32);
          float ring = smoothstep(0.62, 0.97, wave) * (1.0 - smoothstep(0.97, 1.0, wave));
          float seen = uSeen * (0.16 + ring * 0.55 * exp(-far * 0.22));
          float fill = uFill * body;
          float shown = max(uFill, uSeen);
          gl_FragColor = vec4(mix(mix(uTint, ${SEEN}, seen / max(seen + fill, 0.001)), vec3(1.0), rim * 0.5), max(max(fill, seen), rim * shown * 0.8));
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    })
    const sheet = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(corners)).rotateX(Math.PI / 2), material)
    sheet.position.y = HIGH
    sheet.renderOrder = 3
    sheet.visible = false
    world.add(sheet)
    return { id, sheet, uniforms }
  })

  function showZones(time: number, dt: number) {
    const { view = "outside", room, presence, heat } = shared.state
    const open = view === "outside" && shared.intro === 1 && !room
    const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
    const near = (now: number, goal: number) => now + THREE.MathUtils.clamp(goal - now, -step, step)
    for (const { id, sheet, uniforms } of zones) {
      const share = open ? heat?.[id] : undefined
      if (share !== undefined) {
        const [r, g, b] = heatColor(share)
        uniforms.uTint.value.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
      }
      uniforms.uFill.value = near(uniforms.uFill.value, share === undefined ? 0 : 0.34 + 0.3 * share)
      uniforms.uSeen.value = near(uniforms.uSeen.value, open && !heat && presence?.[id]?.on ? 1 : 0)
      uniforms.uTime.value = time
      sheet.visible = Math.max(uniforms.uFill.value, uniforms.uSeen.value) > 0.005
    }
  }
  return { showZones }
}

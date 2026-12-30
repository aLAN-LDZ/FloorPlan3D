import * as THREE from "three"
import type { Stage } from "../stage"
import { CM, OPEN_SIDES, ROOMS, wx, wy, wz } from "./plan"

const FADE_SECONDS = 0.8
const [WIDE, NARROW] = [90 * CM, 45 * CM]

export function createPresence({ world, shared, options }: Stage) {
  const rooms = ROOMS.map(({ id, level, base, inside, middle: [x, z] }) => {
    const open = OPEN_SIDES[id] ?? []
    const side = (i: number, pick: (...all: number[]) => number) => pick(...inside.map((rect) => rect[i]!))
    const edges = new THREE.Vector4(wx(side(0, Math.min)), wx(side(1, Math.max)), wz(side(2, Math.min)), wz(side(3, Math.max)))
    const soft = new THREE.Vector4(...[0, 1, 2, 3].map((i) => (open[i] ? WIDE : NARROW)) as [number, number, number, number])
    const material = new THREE.ShaderMaterial({
      uniforms: { uEdges: { value: edges }, uSoft: { value: soft }, uMiddle: { value: new THREE.Vector2(wx(x), wz(z)) }, uTime: { value: 0 }, uGlow: { value: 0 }, uRings: { value: 0 } },
      vertexShader: `varying vec2 vPlan;
        void main() { vPlan = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec4 uEdges; uniform vec4 uSoft; uniform vec2 uMiddle; uniform float uTime; uniform float uGlow; uniform float uRings; varying vec2 vPlan;
        void main() {
          float far = distance(vPlan, uMiddle);
          float wave = fract(far / 0.62 - uTime * 0.32);
          float ring = smoothstep(0.62, 0.97, wave) * (1.0 - smoothstep(0.97, 1.0, wave));
          float light = uGlow * 0.3 + uRings * ring * 0.62 * exp(-far * 0.55);
          vec4 edge = smoothstep(vec4(0.0), uSoft, vec4(vPlan.x - uEdges.x, uEdges.y - vPlan.x, vPlan.y - uEdges.z, uEdges.w - vPlan.y));
          light *= edge.x * edge.y * edge.z * edge.w;
          gl_FragColor = vec4(vec3(0.1, 0.88, 0.78), light);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, toneMapped: false,
    })
    const group = new THREE.Group()
    const h = wy(base + 3)
    for (const [x0, x1, z0, z1] of inside) {
      group.add(new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * CM, (z1 - z0) * CM).rotateX(-Math.PI / 2).translate((wx(x0) + wx(x1)) / 2, h, (wz(z0) + wz(z1)) / 2), material))
    }
    group.visible = false
    world.add(group)
    return { id, level, group, uniforms: material.uniforms }
  })

  function showPresence(time: number, dt: number) {
    const { view, room, presence } = shared.state
    const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
    for (const { id, level, group, uniforms } of rooms) {
      const seen = shared.intro === 1 && presence?.[id]?.on && view === level && shared.cutSettled && !room && shared.indoors < 0.3
      const near = (now: number, goal: number) => now + THREE.MathUtils.clamp(goal - now, -step, step)
      uniforms.uGlow!.value = near(uniforms.uGlow!.value, seen ? 1 : 0)
      uniforms.uRings!.value = near(uniforms.uRings!.value, seen ? 1 : 0)
      uniforms.uTime!.value = time
      group.visible = uniforms.uGlow!.value > 0.005 || uniforms.uRings!.value > 0.005
    }
  }
  return { showPresence }
}

import * as THREE from "three"
import type { Weather } from "./city"
import type { Stage } from "./stage"

export const BEHIND = 1
const [FOG_NIGHT, FOG_DAY] = [new THREE.Color(0x3d444f), new THREE.Color(0xb9c3ce)]
const HEIGHT = 288, RADIUS = 0.015, MILK = 0.2
export function createGlass({ renderer, scene, camera, sunLight, moonLight, fill, ambient, canvas }: Stage) {
  for (const light of [sunLight, moonLight, fill, ambient]) light.layers.enable(BEHIND)
  const make = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType })
  const [sharp, a, b] = [make(), make(), make()]
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const vertexShader = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }"
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader, uniforms: { map: { value: null }, way: { value: new THREE.Vector2() } },
    fragmentShader: "uniform sampler2D map; uniform vec2 way; varying vec2 at; void main() { vec4 sum = vec4(0.0); float all = 0.0; for (int i = -8; i <= 8; i++) { float k = float(i) / 8.0, w = exp(-k * k * 3.0); sum += min(texture2D(map, at + way * k), vec4(3.0)) * w; all += w; } gl_FragColor = sum / all; }" })
  const pane = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader, uniforms: { map: { value: a.texture }, milk: { value: MILK }, light: { value: 1 }, seen: { value: 1 }, fog: { value: 0 }, clock: { value: 0 }, ratio: { value: 1 }, mist: { value: new THREE.Color() } },
    fragmentShader: `uniform sampler2D map; uniform float milk; uniform float light; uniform float seen; uniform float fog; uniform float clock; uniform float ratio; uniform vec3 mist; varying vec2 at;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float wisps(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 19.0) * 0.2; }
      void main() { vec4 s = texture2D(map, at); float alpha = clamp(s.a, 0.0, 1.0); vec3 c = s.rgb / max(alpha, 0.02);
        float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(l) * vec3(0.95, 1.0, 1.07), milk); c = c / (1.0 + l * 0.55) * 0.74 * light;
        c *= 1.0 - 0.38 * smoothstep(0.35, 0.95, length((at - 0.5) * vec2(1.25, 1.1)));
        vec2 p = at * vec2(ratio, 1.0) * 2.6 + vec2(clock * 0.03, clock * 0.012);
        float wisp = wisps(p + wisps(p * 0.8 - clock * 0.02) * 1.4), thick = fog * smoothstep(0.1, 0.62, wisp + fog * 0.22);
        c = mix(c, mist * (0.78 + wisp * 0.42), thick * 0.93);
        c *= 1.0 + (hash(gl_FragCoord.xy) - 0.5) * 0.03; gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha) * seen;
      }` })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur); quad.frustumCulled = false
  const page = new THREE.Scene(); page.add(quad)
  return (light: number, seen: number, from: THREE.PerspectiveCamera, { fog, sun }: Weather, time: number) => {
    pane.uniforms.fog!.value = fog
    pane.uniforms.clock!.value = time
    pane.uniforms.mist!.value.lerpColors(FOG_NIGHT, FOG_DAY, sun)
    pane.uniforms.seen!.value = seen
    pane.uniforms.light!.value = light
    const ratio = canvas.clientWidth / Math.max(canvas.clientHeight, 1), width = Math.round(HEIGHT * ratio)
    pane.uniforms.ratio!.value = ratio
    if (sharp.width !== width) for (const one of [sharp, a, b]) one.setSize(width, HEIGHT)
    from.layers.set(BEHIND)
    renderer.setRenderTarget(sharp); renderer.clear(); renderer.render(scene, from)
    quad.material = blur
    let last = sharp
    for (const share of [1, 0.5]) for (const [to, x, y] of [[b, RADIUS / ratio, 0], [a, 0, RADIUS]] as const) {
      blur.uniforms.map!.value = last.texture; blur.uniforms.way!.value.set(x * 2 * share, y * 2 * share)
      renderer.setRenderTarget(to); renderer.render(page, flat); last = to
    }
    renderer.setRenderTarget(null)
    quad.material = pane; renderer.render(page, flat)
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, camera); renderer.autoClear = true
  }
}

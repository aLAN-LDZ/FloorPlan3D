import * as THREE from "three"
import { FLATS, H, ROOF, WALLS_BOX, wx, wy, wz } from "../building/plan"
import { HOUSE_X, ISLAND_RADIUS, ISLAND_Z } from "../constants"
import { fadeOut, mesh, type Stage } from "../stage"

export const SMOKE_RATE = 0.17

const FOG_DAY = new THREE.Color(0xe3e9ef)
const FOG_NIGHT = new THREE.Color(0x566377)

const solid = ([x0, x1, z0, z1]: readonly [number, number, number, number], top: number) => [
  new THREE.Vector3((wx(x0) + wx(x1)) / 2, wy(top) / 2, (wz(z0) + wz(z1)) / 2),
  new THREE.Vector3((wx(x1) - wx(x0)) / 2, wy(top) / 2, (wz(z1) - wz(z0)) / 2),
] as const
const flat = FLATS.find(({ parapet }) => parapet)
const GARAGE = solid(flat?.over ?? WALLS_BOX, flat?.top ?? H.ceiling)
const HOUSE = solid(ROOF?.over ?? WALLS_BOX, ROOF?.eaves ?? H.ceiling)

export type Mist = ReturnType<typeof createMist>
export function createMist(stage: Stage) {
  const { texture, world, camera, glowSprite } = stage

  const chimneySmoke = { age: 0 }
  const smokeTexture = texture(256, [1, 1], (g, s) => {
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2
      const away = Math.random() * s * 0.2
      const x = s / 2 + Math.cos(angle) * away
      const y = s / 2 + Math.sin(angle) * away
      const radius = s * (0.12 + Math.random() * 0.14)
      const puff = g.createRadialGradient(x, y, 0, x, y, radius)
      fadeOut(puff, "255,255,255", 0.3, 1.4)
      g.fillStyle = puff
      g.fillRect(0, 0, s, s)
    }
  })

  const smoke = Array.from({ length: 16 }, (_, i) => {
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeTexture, color: 0xc9d1da, transparent: true, depthWrite: false, rotation: i * 2.4,
    }))
    puff.visible = false
    world.add(puff)
    return puff
  })

  const toIsland = { value: new THREE.Matrix4() }
  const house = { value: [...GARAGE, ...HOUSE] }
  const cloudy = texture(256, [1, 1], (g, s) => {
    g.fillStyle = "#000"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 150; i++) {
      const x = Math.random() * s
      const y = Math.random() * s
      const radius = s * (0.05 + Math.random() ** 2 * 0.2)
      for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
        const blob = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, radius)
        fadeOut(blob, i % 3 ? "255,255,255" : "0,0,0", 0.3, 1.5)
        g.fillStyle = blob
        g.fillRect(x + dx - radius, y + dy - radius, radius * 2, radius * 2)
      }
    }
  }, false)
  const FOG_TOP = 1.4
  const STEPS = 12
  const carpetMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      uMap: { value: cloudy }, uHouse: house, uToIsland: toIsland,
      uColor: { value: new THREE.Color() }, uAmount: { value: 0 }, uClock: { value: 0 }, uDrift: { value: new THREE.Vector2() },
    },
    vertexShader: `
uniform mat4 uToIsland;
varying vec3 vIsland;
varying vec3 vRay;
void main() {
  vIsland = position;
  vRay = position - uToIsland[3].xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform sampler2D uMap;
uniform vec3 uHouse[4];
uniform vec3 uColor;
uniform float uAmount;
uniform float uClock;
uniform vec2 uDrift;
varying vec3 vIsland;
varying vec3 vRay;
float awayFrom(vec3 at, vec3 middle, vec3 half_) { return length(max(abs(at - middle) - half_, 0.0)); }
void main() {
  vec3 ray = normalize(vRay);
  float stride = ${(FOG_TOP / STEPS).toFixed(4)} / max(-ray.y, 0.15);
  float clear = 1.0;
  vec3 light = vec3(0.0);
  for (int i = 0; i < ${STEPS}; i++) {
    vec3 at = vIsland + ray * stride * (float(i) + 0.5);
    float walls = min(awayFrom(at, uHouse[0], uHouse[1]), awayFrom(at, uHouse[2], uHouse[3]));
    if (walls <= 0.0 || at.y < 0.0) break;
    float height = at.y / ${FOG_TOP.toFixed(2)};
    vec2 spot = at.xz * 0.085;
    float big = texture2D(uMap, spot - uDrift + height * 0.07).r;
    float small = texture2D(uMap, spot * 2.3 - uDrift * 2.0 + vec2(uClock * 0.002, uClock * -0.002) + height * 0.16).r;
    float wisps = big * 0.65 + small * 0.35;
    float density = smoothstep(0.1 + height * 0.3, 0.5 + height * 0.3, wisps) * (1.0 - smoothstep(0.45, 1.0, height));
    density *= 1.0 - smoothstep(${(ISLAND_RADIUS - 2).toFixed(1)}, ${(ISLAND_RADIUS + 0.6).toFixed(1)}, length(at.xz - vec2(0.0, ${ISLAND_Z.toFixed(1)})) + (0.5 - wisps) * 1.6);
    density *= smoothstep(0.0, 0.35, walls);
    float veil = 1.0 - exp(-density * stride * uAmount * 1.5);
    light += clear * veil * uColor * mix(vec3(0.5, 0.57, 0.68), vec3(1.0), smoothstep(0.2, 0.7, wisps * 0.6 + height * 0.5));
    clear *= 1.0 - veil;
  }
  float thick = 1.0 - clear;
  if (thick < 0.002) discard;
  gl_FragColor = vec4(light / thick, thick);
  #include <colorspace_fragment>
}`,
  })
  const carpet = mesh(new THREE.PlaneGeometry(ISLAND_RADIUS * 2.3, ISLAND_RADIUS * 2.3).rotateX(-Math.PI / 2).translate(0, FOG_TOP, ISLAND_Z), carpetMaterial, world)
  carpet.castShadow = carpet.receiveShadow = false
  carpet.visible = false

  function spreadFog({ clock, driftX, driftZ }: { clock: number; driftX: number; driftZ: number }, amount: number, day: number) {
    carpet.visible = amount > 0.01
    if (!carpet.visible) return
    toIsland.value.copy(world.matrixWorld).invert().multiply(camera.matrixWorld)
    carpetMaterial.uniforms.uAmount!.value = amount
    carpetMaterial.uniforms.uClock!.value = clock
    carpetMaterial.uniforms.uDrift!.value.set(driftX, driftZ).multiplyScalar(0.004)
    carpetMaterial.uniforms.uColor!.value.lerpColors(FOG_NIGHT, FOG_DAY, day)
  }

  const porch = new THREE.PointLight(0xffb84d, 0, 7, 1.6)
  porch.position.set(HOUSE_X, 1.35, 1.6)
  world.add(porch)
  const porchGlow = glowSprite(0xffc46b, 2, world, HOUSE_X, 1.05, 2.6)
  porchGlow.material.blending = THREE.NormalBlending

  return { smokeTexture, smoke, chimneySmoke, porch, porchGlow, spreadFog }
}

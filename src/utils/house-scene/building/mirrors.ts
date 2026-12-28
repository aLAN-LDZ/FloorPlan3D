import * as THREE from "three"
import { Reflector } from "three/addons/objects/Reflector.js"
import type { Stage } from "../stage"
import type { Live } from "./items"
import { CM } from "./plan"
import { pillShape } from "./shapes"

const REST_SECONDS = 0.5
const PLAIN = {
  ...(Reflector as unknown as { ReflectorShader: { uniforms: object; vertexShader: string } }).ReflectorShader,
  name: "Lustro",
  fragmentShader: `uniform sampler2D tDiffuse;
    varying vec4 vUv;
    void main() {
      gl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb * vec3(0.93, 0.95, 0.94), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}
const NIGHT = new THREE.Color(0x0b1220)
const DAY = new THREE.Color(0x8fb2d2)

export function createMirrors({ shared, renderer }: Stage, parent: THREE.Object3D, places: readonly Live[]) {
  const pixels = matchMedia("(pointer: coarse)").matches ? 512 : 1024
  const sky = new THREE.Color()
  const all = places.map(({ room, place, at, size: [w, h], round }) => {
    const geometry = round ? new THREE.ShapeGeometry(pillShape(w, h), 24) : new THREE.PlaneGeometry(w * CM, h * CM)
    const holder = new THREE.Group()
    holder.applyMatrix4(place)
    parent.add(holder)
    const plain = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color: 0xb9c3c8, roughness: 0.05, metalness: 0.9 }))
    const ratio = Math.min(1, w / h)
    const mirror = new Reflector(geometry, { textureWidth: Math.round(pixels * ratio), textureHeight: pixels, multisample: 4, shader: PLAIN, clipBias: 0.001 })
    for (const one of [plain, mirror]) {
      one.position.set(at[0] * CM, at[1] * CM, at[2] * CM)
      one.userData.loose = true
      holder.add(one)
    }
    const reflect = mirror.onBeforeRender
    const seen = new THREE.Matrix4()
    const before = new THREE.Color()
    let drawnAt = -Infinity
    mirror.onBeforeRender = (...args) => {
      const [, , camera] = args
      const now = performance.now() / 1000
      if (seen.equals(camera.matrixWorld) && now - drawnAt < REST_SECONDS) return
      seen.copy(camera.matrixWorld)
      drawnAt = now
      renderer.getClearColor(before)
      const alpha = renderer.getClearAlpha()
      renderer.setClearColor(sky, 1)
      reflect.apply(mirror, args)
      renderer.setClearColor(before, alpha)
    }
    return { room, plain, mirror }
  })
  return {
    showMirrors(sun: number) {
      sky.lerpColors(NIGHT, DAY, sun)
      for (const { room, plain, mirror } of all) {
        mirror.visible = shared.state.room === room && shared.indoors > 0.6
        plain.visible = !mirror.visible
      }
    },
    disposeMirrors: () => all.forEach(({ mirror }) => mirror.dispose()),
  }
}

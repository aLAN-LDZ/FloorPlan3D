import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Stage } from "../stage"

export const DUSK = { light: new THREE.Color(0xff8a3d), sky: new THREE.Color(0xff9d73), cloud: new THREE.Color(0xff9e80), sun: new THREE.Color(0xffa24a), glow: new THREE.Color(0xff6a2b) }
export const DAWN = { light: new THREE.Color(0xffa863), sky: new THREE.Color(0xffb3a7), cloud: new THREE.Color(0xffb7c0), sun: new THREE.Color(0xffb877), glow: new THREE.Color(0xff8f7a) }
export const SUN_COLOR = new THREE.Color(0xffe2ad)
export const HAZY_SUN = new THREE.Color(0xffdf9e)

const RAINBOW_SIZE = 16

export const FLASH = new THREE.Color(0xcfdcff)
export const CLOUD_STORM = new THREE.Color(0x4b5563)

export type Horizon = ReturnType<typeof createHorizon>
export function createHorizon(stage: Stage) {
  const { skyCamera: camera, scene, texture, options } = stage

  const skyPicture = (map: THREE.Texture | null, width: number, height: number) => {
    const picture = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
    )
    picture.quaternion.copy(camera.quaternion)
    picture.visible = false
    scene.add(picture)
    return picture
  }
  const placePicture = (o: THREE.Object3D, x: number, y: number, away: number) =>
    o.position.set(x, y, -away).applyMatrix4(camera.matrixWorld)
  const horizonGlow = skyPicture(null, 34, 17)
  horizonGlow.material.defines = { USE_UV: "" }
  horizonGlow.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      float away = min(length(vUv - 0.5) * 2.0, 1.0);
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      diffuseColor.a = max(diffuseColor.a * 0.8 * pow(1.0 - away, 1.7) + grain * step(away, 0.97) / 170.0, 0.0);
    `)
  }
  const placeGlow = (x: number) => placePicture(horizonGlow, x * 1.3, 0.5, 31)
  placeGlow(0)

  const rainbow = skyPicture(texture(1024, [1, 1], (g, s) => {
    const c = s / 2
    const grad = g.createRadialGradient(c, c, 0, c, c, c)
    const bands = ["139,92,246", "79,70,229", "59,130,246", "34,197,94", "250,204,21", "249,115,22", "239,68,68"]
    grad.addColorStop(0.8, `rgba(${bands[0]},0)`)
    bands.forEach((color, i) => grad.addColorStop(0.83 + i * 0.022, `rgba(${color},0.85)`))
    grad.addColorStop(1, `rgba(${bands.at(-1)},0)`)
    g.fillStyle = grad
    g.fillRect(0, 0, s, s)
    const fade = g.createLinearGradient(0, 0, 0, s)
    fade.addColorStop(0.3, "rgba(0,0,0,1)")
    fade.addColorStop(0.56, "rgba(0,0,0,0)")
    g.globalCompositeOperation = "destination-in"
    g.fillStyle = fade
    g.fillRect(0, 0, s, s)
  }), RAINBOW_SIZE, RAINBOW_SIZE)
  placePicture(rainbow, -1.6, -2.6, 27)

  const boltMaterial = new THREE.MeshBasicMaterial({ color: 0xe6edff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
  const bolts = [-6.2, -3.6, 2.6, 5].map((x) => {
    const parts: THREE.BufferGeometry[] = []
    const up = new THREE.Vector3(0, 1, 0)
    const crack = (from: THREE.Vector3, steps: number, lean: number, width: number, forks: boolean) => {
      let at = from
      for (let i = 0; i < steps; i++) {
        const next = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9 + lean, -0.45 - Math.random() * 0.35, 0))
        const along = next.clone().sub(at)
        const thick = width * (1 - (i / steps) * 0.7)
        parts.push(new THREE.CylinderGeometry(thick, thick * 0.9, along.length(), 5)
          .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, along.clone().normalize()))
          .translate((at.x + next.x) / 2, (at.y + next.y) / 2, 0))
        if (forks && (i === 3 || i === 6)) crack(next, 4, i === 3 ? 0.4 : -0.4, thick * 0.5, false)
        at = next
      }
    }
    crack(new THREE.Vector3(0, 0, 0), 12, 0, 0.045, true)
    const bolt = new THREE.Mesh(mergeGeometries(parts)!, boltMaterial)
    placePicture(bolt, x, 6.4, 26)
    bolt.quaternion.copy(camera.quaternion)
    bolt.visible = false
    scene.add(bolt)
    return bolt
  })

  let strikeAt = 3
  let struck = 0
  function lightning(time: number, storm: number): number {
    if (storm < 0.5 || options.reducedMotion) {
      strikeAt = time + 2
      bolts.forEach((bolt) => { bolt.visible = false })
      return 0
    }
    const since = time - strikeAt
    if (since > 1.2) {
      strikeAt = time + 4 + Math.random() * 7
      struck = Math.floor(Math.random() * bolts.length)
    }
    const flash = since < 0 ? 0 : since < 0.4 ? Math.exp(-since * 9) : 0.6 * Math.exp(-(since - 0.4) * 6)
    boltMaterial.opacity = Math.min(1, flash * 1.6)
    bolts.forEach((bolt, i) => { bolt.visible = i === struck && flash > 0.03 })
    return flash * storm
  }

  return { lightning, horizonGlow, placeGlow, rainbow }
}

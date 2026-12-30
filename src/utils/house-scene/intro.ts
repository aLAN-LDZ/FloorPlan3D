import * as THREE from "three"
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js"
import type { Festive } from "./building/festive-lights"
import type { Cut } from "./building/cut"
import type { Home } from "./building/home"
import { APARTMENT } from "./building/plan"
import { INTRO_SECONDS, ISLAND_RADIUS, ISLAND_Z, LOGO_SHARE } from "./constants"
import { MOON_SIZE, type Moon } from "./sky/moon-and-stars"
import type { Stage } from "./stage"
import type { Lawn } from "./world/lawn"

const LOGO_DISTANCE = 14

const WORLD_BOTTOM = -1.2
const WORLD_TOP = 4.3

const MOON_PARTICLES = 0.08

export function createIntro(stage: Stage, parts: { lawn: Lawn; home: Home; cut: Cut; festive: Festive; moon: Moon }) {
  const { shared, renderer, world, camera, scene } = stage
  const { coarse } = parts.lawn
  const { home } = parts.home
  const { plane, wholePlane } = parts.cut
  const { lights } = parts.festive
  const { moon } = parts.moon

  const particles = { points: null as THREE.Points | null }
  const reveal = new THREE.Plane(new THREE.Vector3(0, -1, 0), shared.intro ? 100 : WORLD_BOTTOM)
  renderer.localClippingEnabled = true
  const clip = (o: THREE.Object3D, inCut: boolean, inWhole = false, inEdge?: THREE.Plane) => {
    const cut = inCut || !!o.userData.cut
    const whole = inWhole || !!o.userData.whole
    const edge: THREE.Plane | undefined = o.userData.edge ?? inEdge
    const m = (o as THREE.Mesh).material
    for (const one of Array.isArray(m) ? m : m ? [m] : []) {
      if (cut || !one.clippingPlanes) one.clippingPlanes = cut ? [reveal, whole || one.userData.whole ? wholePlane : plane] : edge ? [reveal, edge] : [reveal]
      one.clipShadows = true
    }
    o.children.forEach((child) => clip(child, cut, whole, edge))
  }
  clip(world, false)
  const morphUniforms = {
    uT: { value: 0 },
    uSize: { value: 4 },
    uWorld: { value: world.matrixWorld },
  }
  const LOGO_GRID = coarse ? 64 : 92

  function targetSampler() {
    world.updateMatrixWorld(true)
    const toLocal = world.matrixWorld.clone().invert()
    const surfaces: { sampler: MeshSurfaceSampler; matrix: THREE.Matrix4; color: THREE.Color; until: number }[] = []
    let total = 0
    home.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return
      const color = (Array.isArray(o.material) ? o.material[0] : o.material)?.color as THREE.Color | undefined
      if (!color || o.material.transparent) return
      const size = new THREE.Vector3()
      o.geometry.computeBoundingBox()
      o.geometry.boundingBox!.getSize(size)
      total += size.x * size.y + size.y * size.z + size.x * size.z
      surfaces.push({
        sampler: new MeshSurfaceSampler(o).build(),
        matrix: toLocal.clone().multiply(o.matrixWorld),
        color,
        until: total,
      })
    })
    const plants: THREE.InstancedMesh[] = []
    world.traverse((o) => { if (o instanceof THREE.InstancedMesh && !lights.includes(o)) plants.push(o) })
    const matrix = new THREE.Matrix4()

    return (position: THREE.Vector3, color: THREE.Color) => {
      const roll = Math.random()
      if (APARTMENT || roll < 0.5) {
        const pick = Math.random() * total
        const surface = surfaces.find((one) => pick <= one.until)!
        surface.sampler.sample(position)
        position.applyMatrix4(surface.matrix)
        color.copy(surface.color)
      } else if (roll < 0.85) {
        const plant = plants[Math.floor(Math.random() * plants.length)]!
        const index = Math.floor(Math.random() * plant.count)
        plant.getMatrixAt(index, matrix)
        plant.getColorAt(index, color)
        position.setFromMatrixPosition(matrix).applyMatrix4(plant.matrixWorld).applyMatrix4(toLocal)
      } else {
        const angle = Math.random() * Math.PI * 2
        position.set(Math.cos(angle) * (ISLAND_RADIUS - 0.1), -0.1 - Math.random() * 0.75, ISLAND_Z + Math.sin(angle) * (ISLAND_RADIUS - 0.1))
        color.setHex(0x6b4a35)
      }
    }
  }

  async function buildMorph(zoom: number) {
    const image = new Image()
    image.src = "/logo.png"
    await image.decode()
    if (shared.disposed) return
    const c = document.createElement("canvas")
    c.width = c.height = LOGO_GRID
    const g = c.getContext("2d")!
    g.drawImage(image, 0, 0, LOGO_GRID, LOGO_GRID)
    const pixels = g.getImageData(0, 0, LOGO_GRID, LOGO_GRID).data

    const from: number[] = []
    const to: number[] = []
    const fromColor: number[] = []
    const toColor: number[] = []
    const drift: number[] = []
    const delay: number[] = []
    const moonSeen = !APARTMENT && moon.visible && !shared.state.sun
    const side = LOGO_SHARE * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * LOGO_DISTANCE / zoom
    const sample = targetSampler()
    const point = new THREE.Vector3()
    const color = new THREE.Color()
    const fixed: number[] = []
    for (let i = 0; i < LOGO_GRID * LOGO_GRID; i++) {
      if (pixels[i * 4 + 3]! < 128) continue
      const u = ((i % LOGO_GRID) + 0.5) / LOGO_GRID - 0.5
      const v = 0.5 - (Math.floor(i / LOGO_GRID) + 0.5) / LOGO_GRID
      from.push(...point.set(u * side, v * side, -LOGO_DISTANCE).applyMatrix4(camera.matrixWorld).toArray())
      color.setRGB(pixels[i * 4]! / 255, pixels[i * 4 + 1]! / 255, pixels[i * 4 + 2]! / 255, THREE.SRGBColorSpace)
      fromColor.push(color.r, color.g, color.b)
      const toMoon = moonSeen && Math.random() < MOON_PARTICLES
      let height: number
      if (toMoon) {
        const angle = Math.random() * Math.PI * 2
        const radius = Math.sqrt(Math.random()) * 0.2 * MOON_SIZE
        point.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
        height = 0.6 + (point.y / MOON_SIZE + 0.2)
        point.applyQuaternion(camera.quaternion).add(moon.position)
        color.setHex(0xe6e9f0)
      } else {
        sample(point, color)
        height = THREE.MathUtils.clamp((point.y - WORLD_BOTTOM) / (WORLD_TOP - WORLD_BOTTOM), 0, 1)
      }
      fixed.push(Number(toMoon))
      to.push(point.x, point.y, point.z)
      toColor.push(color.r, color.g, color.b)
      delay.push(0.04 + height * 0.33 + Math.random() * 0.03)
      drift.push(...point.randomDirection().multiplyScalar(0.5 + Math.random() * 1.6).toArray())
    }
    const geometry = new THREE.BufferGeometry()
    const attribute = (name: string, values: number[], size: number) =>
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size))
    attribute("position", from, 3)
    attribute("aTo", to, 3)
    attribute("aFromColor", fromColor, 3)
    attribute("aToColor", toColor, 3)
    attribute("aDrift", drift, 3)
    attribute("aDelay", delay, 1)
    attribute("aFixed", fixed, 1)
    particles.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: morphUniforms,
      transparent: true,
      vertexShader: `
        attribute vec3 aTo;
        attribute vec3 aFromColor;
        attribute vec3 aToColor;
        attribute vec3 aDrift;
        attribute float aDelay;
        attribute float aFixed;
        uniform float uT;
        uniform float uSize;
        uniform mat4 uWorld;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float t = smoothstep(aDelay, aDelay + 0.5, uT);
          vec3 target = mix((uWorld * vec4(aTo, 1.0)).xyz, aTo, aFixed);
          vec3 p = mix(position, target, t) + aDrift * sin(3.14159 * t);
          vec4 view = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = uSize * ${LOGO_DISTANCE.toFixed(1)} / -view.z * mix(1.0, 0.7, t);
          vColor = mix(aFromColor, aToColor, t);
          vAlpha = 1.0 - smoothstep(aDelay + 0.5, aDelay + 0.6, uT);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float edge = 1.0 - smoothstep(0.4, 0.5, length(gl_PointCoord - 0.5));
          if (edge * vAlpha < 0.02) discard;
          gl_FragColor = vec4(vColor, edge * vAlpha);
          #include <colorspace_fragment>
        }`,
    }))
    particles.points.frustumCulled = false
    scene.add(particles.points)
  }

  function removeMorph() {
    if (!particles.points) return
    scene.remove(particles.points)
    particles.points.geometry.dispose()
    ;(particles.points.material as THREE.Material).dispose()
    particles.points = null
  }

  function stepIntro(dt: number) {
    shared.intro = Math.min(1, shared.intro + dt / INTRO_SECONDS)
    morphUniforms.uT.value = shared.intro
    reveal.constant = shared.intro < 1
      ? THREE.MathUtils.lerp(WORLD_BOTTOM, WORLD_TOP, Math.max(0, (shared.intro - 0.46) / 0.33))
      : 100
    if (shared.intro === 1) removeMorph()
  }

  return { clip, stepIntro, morphUniforms, LOGO_GRID, buildMorph, particles }
}

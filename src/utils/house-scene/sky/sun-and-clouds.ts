import * as THREE from "three"
import { SKY_DISTANCE } from "../devices/effects"
import { mat, mesh, type Stage } from "../stage"
import { cloudShapes } from "./cloud-shape"

export const CLOUD_WHITE = new THREE.Color(0xffffff)
export const CLOUD_GREY = new THREE.Color(0x8b95a3)

export type Sun = ReturnType<typeof createSun>
export function createSun(stage: Stage) {
  const { skyCamera: camera, scene, texture } = stage

  const skyEdges = { left: -5, right: 1.5 }
  const placeInSky = (o: THREE.Object3D, x: number, y: number) =>
    o.position.set(x, y, -SKY_DISTANCE).applyMatrix4(camera.matrixWorld)
  const beyond = (side: "left" | "right", size: number) =>
    skyEdges[side] * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * SKY_DISTANCE
    + (side === "left" ? -1 : 1) * (size / 2 + 0.3)

  const sun = new THREE.Group()
  scene.add(sun)
  const sunTexture = texture(1024, [1, 1], (g, s) => {
    const c = s / 2
    const disc = c * 0.265
    const halo = g.createRadialGradient(c, c, disc, c, c, c)
    for (let i = 0; i <= 12; i++) halo.addColorStop(i / 12, `rgba(255,220,120,${(0.3 * (1 - i / 12) ** 2.6).toFixed(4)})`)
    g.fillStyle = halo
    g.fillRect(0, 0, s, s)
    const face = g.createRadialGradient(c, c, 0, c, c, disc)
    face.addColorStop(0, "#fff6cf")
    face.addColorStop(0.6, "#ffefaf")
    face.addColorStop(1, "#ffe48a")
    g.fillStyle = face
    g.beginPath()
    g.arc(c, c, disc, 0, Math.PI * 2)
    g.fill()
  })
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture, transparent: true, depthWrite: false, toneMapped: false,
  }))
  sun.add(sunGlow)

  const cloudMaterial = mat(0xffffff, { transparent: true, opacity: 0, roughness: 1, vertexColors: true })
  const shapes = cloudShapes()
  const clouds = ([
    [-3.3, 3.9, -1.5, 0.8], [1, 4.3, -2.6, 0.65],
    [2.9, 4, -1.2, 0.7], [-1.2, 4.7, -2.2, 0.85], [3.6, 4.8, -2.8, 0.8], [-4.3, 4.7, -2.6, 0.75], [-0.4, 4.1, -3.2, 0.9], [1.9, 4.9, -1, 0.6],
  ] as const).map(([x, y, z, s], i) => {
    const cloud = new THREE.Group()
    const body = mesh(shapes[i % shapes.length]!, cloudMaterial, cloud)
    body.castShadow = body.receiveShadow = false
    body.rotation.y = i % 2 ? Math.PI : 0
    cloud.position.set(x, y, z)
    cloud.scale.setScalar(s)
    scene.add(cloud)
    return { cloud, x, size: s }
  })

  return { sunGlow, placeInSky, sun, beyond, cloudMaterial, clouds, skyEdges }
}

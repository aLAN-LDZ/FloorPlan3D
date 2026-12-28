import * as THREE from "three"
import { fadeOut, type Stage } from "../stage"

export const MOON_SIZE = 3.7

const STARS = 900

export type Moon = ReturnType<typeof createMoon>
export function createMoon(stage: Stage) {
  const { textures, initial, scene, skyCamera: camera, glowTexture } = stage

  const moonlight = { strength: 1 }
  const moonCanvas = document.createElement("canvas")
  moonCanvas.width = moonCanvas.height = 1024
  const moonTexture = new THREE.CanvasTexture(moonCanvas)
  moonTexture.colorSpace = THREE.SRGBColorSpace
  textures.push(moonTexture)

  let drawnPhase = -1
  function drawMoon(phase: number) {
    if (Math.abs(phase - drawnPhase) < 0.01) return
    drawnPhase = phase
    const turn = Math.cos(phase * Math.PI * 2)
    moonlight.strength = (1 - turn) / 2
    const g = moonCanvas.getContext("2d")!
    const s = moonCanvas.width
    const c = s / 2
    const disc = s * 0.2
    g.clearRect(0, 0, s, s)
    const glow = 0.2 + 0.8 * moonlight.strength
    const halo = g.createRadialGradient(c, c, disc * 0.9, c, c, c)
    fadeOut(halo, "190,210,255", 0.34 * glow, 2.6)
    g.fillStyle = halo
    g.fillRect(0, 0, s, s)
    g.save()
    g.beginPath()
    g.arc(c, c, disc, 0, Math.PI * 2)
    g.clip()
    const face = g.createRadialGradient(c - disc * 0.35, c - disc * 0.35, 0, c, c, disc * 1.25)
    face.addColorStop(0, "#fbfaf2")
    face.addColorStop(0.7, "#dcdfe6")
    face.addColorStop(1, "#a3abba")
    g.fillStyle = face
    g.fillRect(0, 0, s, s)
    for (const [x, y, radius, strength] of [
      [-0.38, -0.36, 0.42, 0.42], [-0.12, -0.5, 0.28, 0.3], [0.2, -0.32, 0.3, 0.38], [0.42, -0.08, 0.32, 0.4], [0.62, -0.32, 0.17, 0.36],
      [-0.58, 0.02, 0.36, 0.36], [-0.34, 0.28, 0.28, 0.3], [0.5, 0.22, 0.2, 0.26], [-0.08, -0.08, 0.24, 0.18],
    ] as const) {
      const sea = g.createRadialGradient(c + x * disc, c + y * disc, 0, c + x * disc, c + y * disc, radius * disc)
      fadeOut(sea, "104,116,140", strength, 1.1)
      g.fillStyle = sea
      g.fillRect(c - disc, c - disc, disc * 2, disc * 2)
    }
    for (const [x, y, radius] of [[-0.1, 0.68, 0.17], [-0.28, -0.02, 0.1], [0.24, 0.46, 0.09], [-0.62, -0.18, 0.07]] as const) {
      const crater = g.createRadialGradient(c + x * disc, c + y * disc, 0, c + x * disc, c + y * disc, radius * disc)
      fadeOut(crater, "255,255,250", 0.65, 1.8)
      g.fillStyle = crater
      g.fillRect(c - disc, c - disc, disc * 2, disc * 2)
    }
    g.restore()
    const waxing = phase < 0.5
    const dark = waxing ? -1 : 1
    g.fillStyle = "rgba(17,24,39,0.24)"
    if (moonlight.strength < 0.99) for (let layer = -6; layer <= 6; layer++) {
      g.beginPath()
      for (let i = 0; i <= 96; i++) {
        const y = -1 + i / 48
        g.lineTo(c + (Math.sqrt(1 - y * y) * -dark * turn + layer * 0.012) * disc, c + y * disc)
      }
      for (let i = 0; i <= 96; i++) {
        const angle = Math.PI / 2 - (i / 96) * Math.PI
        g.lineTo(c + dark * Math.cos(angle) * disc * 1.015, c + Math.sin(angle) * disc * 1.015)
      }
      g.closePath()
      g.fill()
    }
    moonTexture.needsUpdate = true
  }
  drawMoon(initial.moonPhase ?? 0.5)
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: moonTexture, transparent: true, depthWrite: false, toneMapped: false,
  }))

  moon.scale.setScalar(MOON_SIZE)
  scene.add(moon)

  const starPositions = new Float32Array(STARS * 3)
  camera.updateMatrixWorld()
  for (let i = 0; i < STARS; i++) {
    const star = new THREE.Vector3(-36 + Math.random() * 50, 13 - Math.random() * 78, -26 - Math.random() * 4)
    star.applyMatrix4(camera.matrixWorld).toArray(starPositions, i * 3)
  }
  const starGeometry = new THREE.BufferGeometry()
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3))
  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff, size: 0.16, map: glowTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  scene.add(new THREE.Points(starGeometry, starMaterial))

  return { moon, starMaterial, moonlight, drawMoon }
}

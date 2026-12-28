import * as THREE from "three"

export type Ring = readonly [x: number, y: number, z: number, side: number, across: number]

interface TubeOptions {
  around?: number
  along?: number
  color?: (at: THREE.Vector3, out: THREE.Color) => void
  relief?: (angle: number, t: number, at: THREE.Vector3) => number
}

export function tube(rings: readonly Ring[], { around = 24, along = rings.length * 4, color, relief }: TubeOptions = {}) {
  const curve = (points: THREE.Vector3[]) => new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.5)
  const path = curve(rings.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const radii = curve(rings.map(([, , , side, across]) => new THREE.Vector3(side, across, 0)))
  const positions: number[] = []
  const colors: number[] = []
  const index: number[] = []
  const [center, before, after, radius, across, at] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const tint = new THREE.Color()
  for (let i = 0; i <= along; i++) {
    const t = i / along
    path.getPoint(t, center)
    path.getPoint(Math.max(t - 0.01, 0), before)
    path.getPoint(Math.min(t + 0.01, 1), after)
    radii.getPoint(t, radius)
    after.sub(before)
    across.set(0, after.z, -after.y).normalize()
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * Math.PI * 2
      const place = (k: number) => at.copy(center)
        .addScaledVector(across, Math.sin(angle) * Math.max(radius.y, 0.0004) * k)
        .setX(center.x + Math.cos(angle) * Math.max(radius.x, 0.0004) * k)
      place(1)
      if (relief) place(relief(angle, t, at))
      positions.push(at.x, at.y, at.z)
      if (color) {
        color(at, tint)
        colors.push(tint.r, tint.g, tint.b)
      }
      if (i === along) continue
      const [a, b] = [i * around + j, i * around + (j + 1) % around]
      index.push(a, b, a + around, b, b + around, a + around)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  if (color) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

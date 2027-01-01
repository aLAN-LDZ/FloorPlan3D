import * as THREE from "three"
import type { Stage } from "../stage"
import type { SceneTrail } from "../types"
import { BOUNDS, CM, floorOf, wx, wy, wz } from "./plan"

const FADE_SECONDS = 0.5
const CELL = 3
const WIDE = 26
const STRENGTH = 0.62
const [LEFT, , BACK] = BOUNDS
const [WIDTH, DEPTH] = [BOUNDS[1] - LEFT, BOUNDS[3] - BACK]
const [THERE, BACK_AGAIN] = ["#ffffff", "#7c8798"]
const MOP = "#1d7dff"
const MOP_OVER_STRIPES = 0.72
const NAP = [Math.cos(0.6), Math.sin(0.6)] as const

type Track = SceneTrail["tracks"][number]
function stripes(pen: CanvasRenderingContext2D, points: Track["points"]) {
  let tone = ""
  points.slice(1).forEach(([x, z], i) => {
    const [fromX, fromZ] = points[i]!
    const next = (x - fromX) * NAP[0] + (z - fromZ) * NAP[1] >= 0 ? THERE : BACK_AGAIN
    if (next !== tone) {
      if (tone) pen.stroke()
      pen.strokeStyle = tone = next
      pen.beginPath()
      pen.moveTo(fromX, fromZ)
    }
    pen.lineTo(x, z)
  })
  if (tone) pen.stroke()
}

export function createTrail({ world, shared, options }: Stage) {
  let sheet: { canvas: HTMLCanvasElement; map: THREE.CanvasTexture; floor: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> } | null = null
  function open() {
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.ceil(WIDTH / CELL), height: Math.ceil(DEPTH / CELL) })
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.generateMipmaps = false
    map.minFilter = THREE.LinearFilter
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH * CM, DEPTH * CM).rotateX(-Math.PI / 2), material)
    floor.visible = false
    world.add(floor)
    return { canvas, map, floor }
  }
  function paint({ level, tracks, kind }: SceneTrail) {
    const { canvas, map, floor } = (sheet ??= open())
    const pen = canvas.getContext("2d")!
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, canvas.width, canvas.height)
    pen.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / DEPTH, (-LEFT * canvas.width) / WIDTH, (-BACK * canvas.height) / DEPTH)
    pen.lineCap = pen.lineJoin = "round"
    pen.lineWidth = WIDE
    const swept = kind === "mop" ? [] : tracks.filter((one) => one.kind !== "mop")
    for (const { points } of swept) stripes(pen, points)
    if (kind !== "vacuum") {
      pen.strokeStyle = MOP
      pen.globalAlpha = swept.length ? MOP_OVER_STRIPES : 1
      pen.beginPath()
      for (const { points } of tracks.filter((one) => one.kind !== "vacuum")) points.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z)))
      pen.stroke()
      pen.globalAlpha = 1
    }
    map.needsUpdate = true
    floor.position.set(wx(LEFT + WIDTH / 2), wy(floorOf(level) + 4), wz(BACK + DEPTH / 2))
  }

  let painted: SceneTrail | null = null
  function showTrail(dt: number) {
    const { view, room, trail } = shared.state
    if (trail && trail !== painted) paint(painted = trail)
    if (!sheet) return
    const { material } = sheet.floor
    const goal = trail && view === trail.level && shared.cutSettled && !room && shared.indoors < 0.3 ? STRENGTH : 0
    const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
    material.opacity += THREE.MathUtils.clamp(goal - material.opacity, -step, step)
    sheet.floor.visible = material.opacity > 0.005
  }
  return { showTrail }
}

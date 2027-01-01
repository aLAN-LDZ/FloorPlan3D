import * as THREE from "three"
import type { Stage } from "../stage"
import type { SceneTrail } from "../types"
import { BOUNDS, CM, floorOf, wx, wy, wz } from "./plan"

const FADE_SECONDS = 0.5
const CELL = 3
const [WIDE, NARROW] = [26, 13]
const STRENGTH = 0.62
const [LEFT, , BACK] = BOUNDS
const [WIDTH, DEPTH] = [BOUNDS[1] - LEFT, BOUNDS[3] - BACK]
const COLORS = { vacuum: "#38bdf8", mop: "#a78bfa" }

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
    for (const layer of ["vacuum", "mop"] as const) {
      if (kind !== "all" && kind !== layer) continue
      pen.strokeStyle = COLORS[layer]
      pen.lineWidth = layer === "mop" && kind === "all" ? NARROW : WIDE
      pen.beginPath()
      for (const { kind: done, points } of tracks) {
        if (done !== layer && done !== "both") continue
        points.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z)))
      }
      pen.stroke()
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

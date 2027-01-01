import * as THREE from "three"
import type { Festive } from "./building/festive-lights"
import { BASE_YAW, CAR_MOVED, CAR_X, CAR_Z, CM, EQUIPMENT, facing, ISLAND_Z, MOUNTS, WALLBOX, WORLD_SCALE, type Frame } from "./constants"
import { WATER } from "./devices/water"
import { APARTMENT, FIELDS, HOUSE, ROOF, ROOMS, floorOf, placed, roofAt, STANDS, WALLS_BOX, wx, wy, wz } from "./building/plan"
import type { Rooms } from "./building/rooms"
import { LOW, TOP_DOWN, createFraming } from "./framing"
import { createPicker } from "./sight"
import type { Stage } from "./stage"
import type { Covered, HouseView, SceneCamera, SceneLabel } from "./types"
import { LARGEST } from "./world/spread"

const MAX_ZOOM = 8
const ABOVE = new THREE.Vector3(1.4, 17, 5)
const INSIDE_ZOOM = 1.6
const CAMERA_SECONDS = 1.3
const ENTER_SECONDS = 2
const HOP_SECONDS = 1.6
const HOP_RISE = 0.36
const EYES = 162
const ROOM_ZOOM = 3
const PAN = [0.7, 0.4] as const
const PLAN_ZOOM = 4
const LEAVE_ZOOM = 0.8
const panels = HOUSE.solar?.find((one) => "side" in one)
const field = FIELDS[0]
const PANEL_YAW = field ? { "x-": 2, "x+": -1, "z+": 0, "z-": 3 }[field.side] : { left: 2, right: -1, front: 0, back: 3 }[panels && "side" in panels ? panels.side : "left"]
const by = ({ put }: Frame, along: number, y: number, out: number) => { const [x, z] = put(along, out); return new THREE.Vector3(x, y, z) }
const FOCUS: Record<SceneLabel, { at: THREE.Vector3; zoom: number; yaw?: number }> = {
  pv: { at: field ? new THREE.Vector3(wx(field.spec.at[0]), wy(roofAt(...field.spec.at)), wz(field.spec.at[1])) : new THREE.Vector3(ROOF?.ridge === "z" ? wx(ROOF.middle) - 0.6 : -1, 2, -1.2), zoom: 1.7, yaw: PANEL_YAW },
  home: { at: by(MOUNTS.powerBox, 0, 0.65, 0.3), zoom: 3, yaw: facing(MOUNTS.powerBox.turn) },
  battery: { at: by(EQUIPMENT, EQUIPMENT.battery * CM, 0.5, 0), zoom: 3 },
  heatPump: { at: by(MOUNTS.heatPump, 0, 0.6, 0.65), zoom: 3, yaw: facing(MOUNTS.heatPump.turn) },
  grid: { at: by(MOUNTS.powerBox, 0, 0.65, 0.3), zoom: 3, yaw: facing(MOUNTS.powerBox.turn) },
  car: { at: placed("suv") ? new THREE.Vector3(CAR_MOVED ? CAR_X : CAR_X - 0.4, 0.5, CAR_Z + 0.24) : new THREE.Vector3(WALLBOX.x, 0.6, WALLBOX.z), zoom: 2.8, yaw: 0.75 },
  inverter: { at: by(EQUIPMENT, 0, 0.5, 0), zoom: 3 },
  weather: { at: new THREE.Vector3(0, 0.95, 0), zoom: 3.3 },
  water: { at: new THREE.Vector3(WATER.x, WATER.y, WATER.z), zoom: 2.8, yaw: facing(MOUNTS.water.turn) },
  septic: { at: new THREE.Vector3(0, 0.2, 0), zoom: 3.6 },
}
const FOLLOW = 10
const GLIDE = 4.2
const RUN_UP = 0.45
const HOLD_SECONDS = 10
const STILL_SECONDS = 2
const [SWAY_STOP, SWAY_START] = [0.3, 2]

const FLAT_TILT = THREE.MathUtils.degToRad(80)
const FLAT_AWAY = THREE.MathUtils.clamp(18 * WORLD_SCALE / (5.7 / 9.4) * Math.max((WALLS_BOX[1] - WALLS_BOX[0]) / 1200, (WALLS_BOX[3] - WALLS_BOX[2]) / 800), 9, 32)
const onTouch = (e: TouchEvent) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault() }
type SafariGesture = Event & { scale: number; clientX: number; clientY: number }

export type Controls = ReturnType<typeof createControls>
export function createControls(stage: Stage, parts: { festive: Festive; rooms: Rooms }, redraw: () => void) {
  const { camera, skyCamera, frame, shared, options, world } = stage
  const pad = options.wheelPad
  const { lightStrings } = parts.festive
  const { framing, easeFraming, placeOver, planEye } = createFraming(stage)
  const chosen = () => shared.state.room ?? (shared.state.plan ? `plan ${shared.state.plan}` : null)

  const drag = { x: null as number | null, velocity: 0 }
  const goalView = { zoom: 1, x: 0, y: 0 }
  let panned = false
  const view = { zoom: 1, x: 0, y: 0 }
  const layout = { width: 1, height: 1, left: 0, top: 0, w: 1, h: 1 }
  const aside = { x: 0, y: 0 }
  function easeAside(dt: number) {
    const covered = chosen() ? shared.state.covered : null
    const [x, y] = [(covered?.right ?? 0) / 2, (covered?.bottom ?? 0) / 2]
    const gap = Math.abs(x - aside.x) + Math.abs(y - aside.y)
    if (!gap) return
    const step = gap < 0.5 ? 1 : Math.min(1, dt * GLIDE)
    aside.x += (x - aside.x) * step
    aside.y += (y - aside.y) * step
    aimCamera()
  }
  const lens = () => Math.max(view.zoom, 1)
  function aimAt(which: THREE.PerspectiveCamera, zoom: number, shift = zoom) {
    const { width, height, left, top, w, h } = layout
    which.setViewOffset(
      width * zoom, height * zoom,
      zoom * width / 2 + shift * view.x * height - width / 2 + left + aside.x, zoom * height / 2 + shift * view.y * height - height / 2 + top + aside.y, w, h,
    )
  }
  function aimCamera() {
    const { height, h } = layout
    aimAt(camera, lens(), view.zoom)
    const pointScale = height * lens() / h / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    for (const { halos } of lightStrings) halos.material.size = 0.24 * world.scale.x * pointScale
  }
  const maxZoom = () => (shared.state.room ? ROOM_ZOOM : shared.state.plan ? PLAN_ZOOM : MAX_ZOOM)
  const minZoom = () => (stage.spread.wide() && !chosen() && (shared.state.view ?? "outside") === "outside" ? LARGEST : 1)
  const roomAt = (zoom: number) => Math.max(1 / minZoom() - 1 / zoom, 0) / 2
  const holdTouch = () => { frame.style.touchAction = goalView.zoom > 1 || chosen() ? "none" : "" }
  let pace = FOLLOW
  let gliding = RUN_UP
  let goalYaw: number | null = null
  function limitView() {
    pace = FOLLOW
    gliding = RUN_UP
    goalView.zoom = THREE.MathUtils.clamp(goalView.zoom, minZoom(), maxZoom())
    const room = roomAt(goalView.zoom)
    const [wide, high] = panned ? [room + PAN[0], room + PAN[1]] : [room * 1.25, room]
    goalView.x = THREE.MathUtils.clamp(goalView.x, -wide, wide)
    goalView.y = THREE.MathUtils.clamp(goalView.y, -high, high)
    holdTouch()
  }
  const padAt = { top: 0, room: 0, idle: undefined as ReturnType<typeof setTimeout> | undefined }
  const cursor = { x: undefined as number | undefined, y: undefined as number | undefined }
  function settlePad() {
    if (!pad || padAt.idle !== undefined) return
    padAt.room = pad.scrollHeight - pad.clientHeight
    const rest = Math.round(goalView.zoom > minZoom() ? padAt.room / 2 : padAt.room)
    if (Math.abs(pad.scrollTop - rest) > 1) pad.scrollTop = rest
    padAt.top = pad.scrollTop
  }
  function onPadScroll() {
    const moved = pad!.scrollTop - padAt.top
    padAt.top = pad!.scrollTop
    if (pad!.scrollHeight - pad!.clientHeight !== padAt.room) return settlePad()
    if (!moved) return
    clearTimeout(padAt.idle)
    padAt.idle = setTimeout(() => {
      padAt.idle = undefined
      settlePad()
    }, 200)
    zoomAt(Math.exp(-THREE.MathUtils.clamp(moved, -120, 120) * 0.0022), cursor.x, cursor.y)
  }
  const [pivot, look, upright] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)]
  let shrunk = 1
  function zoomAt(factor: number, clientX?: number, clientY?: number) {
    if (shared.intro < 1 || !(factor > 0 && Number.isFinite(factor))) return
    const rect = frame.getBoundingClientRect()
    const x = clientX === undefined ? 0 : (clientX - rect.left - rect.width / 2 + aside.x) / layout.height
    const y = clientY === undefined ? 0 : (clientY - rect.top - rect.height / 2 + aside.y) / layout.height
    const before = goalView.zoom
    if (shared.state.plan) {
      shrunk = before > 1 || factor > 1 ? 1 : shrunk * factor
      if (shrunk < LEAVE_ZOOM) {
        shrunk = 1
        options.onLeave?.()
        return
      }
    }
    goalView.zoom = THREE.MathUtils.clamp(before * factor, minZoom(), maxZoom())
    if (factor < 1 && goalView.zoom === minZoom()) panned = false
    if (clientX !== undefined) {
      const [from, to] = [stage.spread.centre(before), stage.spread.centre(goalView.zoom)]
      pivot.set(to[0] - from[0], 0, to[1] - from[1]).multiplyScalar(WORLD_SCALE).applyAxisAngle(upright, world.rotation.y).applyQuaternion(look.copy(outer.quaternion).invert())
      const high = outer.position.distanceTo(CENTRE) * Math.tan(THREE.MathUtils.degToRad(skyCamera.fov / 2)) * 2
      goalView.x -= pivot.x / high
      goalView.y += pivot.y / high
    }
    goalView.x += x / before - x / goalView.zoom
    goalView.y += y / before - y / goalView.zoom
    limitView()
    settlePad()
    if (!options.reducedMotion) return
    Object.assign(view, goalView)
    aimCamera()
    redraw()
  }
  const inside = { value: 0 }
  const MIDDLE = new THREE.Vector3(0, 0.3, 0)
  const CENTRE = new THREE.Vector3(0, 0.6, 0)
  const orbit = new THREE.Spherical().setFromVector3(skyCamera.position.clone().sub(CENTRE))
  const usual = Math.PI / 2 - orbit.phi
  const [HALFWAY, SHALLOW, LOWEST] = [54, 34, 9].map(THREE.MathUtils.degToRad) as [number, number, number]
  const over = new THREE.Spherical().setFromVector3(ABOVE.clone().sub(MIDDLE))
  const flatwise = APARTMENT ? FLAT_TILT : Math.PI / 2 - over.phi
  const leans = {
    outside: { goal: usual, now: usual, stops: [usual, TOP_DOWN, LOW] },
    inside: { goal: flatwise, now: flatwise, stops: [flatwise, HALFWAY, SHALLOW] },
  }
  let leant = 0
  const outer = skyCamera.clone()
  const upper = skyCamera.clone()
  const sky = new THREE.Matrix4()
  const nearSky = new THREE.Matrix4()
  const closer = new THREE.Vector3()
  const plain = new THREE.Matrix4()
  const straighten = () => { for (const one of [leans.outside, leans.inside]) one.goal = one.stops[0]! }
  function easeLean(dt: number) {
    const step = shared.state.tilt ?? 0
    if (step !== leant) {
      leant = step
      straighten()
      const one = leans[(shared.state.view ?? "outside") === "outside" ? "outside" : "inside"]
      one.goal = one.stops[step]!
    }
    for (const one of [leans.outside, leans.inside]) one.now = options.reducedMotion ? one.goal : one.now + (one.goal - one.now) * Math.min(1, dt * 6)
    orbit.phi = Math.PI / 2 - leans.outside.now
    outer.position.setFromSpherical(orbit).add(CENTRE)
    outer.lookAt(CENTRE)
    over.phi = Math.PI / 2 - leans.inside.now
    upper.position.setFromSpherical(over).add(MIDDLE)
    upper.lookAt(MIDDLE)
  }
  let least = minZoom()
  let shownView: HouseView = "outside"
  const aboveTurn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ABOVE, MIDDLE, upright))
  function easeInside(dt: number) {
    const wanted = shared.state.view ?? "outside"
    if (wanted !== shownView) {
      if (wanted === "outside" || shownView === "outside") {
        panned = false
        Object.assign(goalView, { zoom: wanted === "outside" ? 1 : INSIDE_ZOOM, x: 0, y: 0 })
        holdTouch()
        pace = GLIDE
        gliding = 0
        settlePad()
      }
      shownView = wanted
    }
    const goal = Number(wanted !== "outside")
    if (inside.value === goal) return
    const step = dt / CAMERA_SECONDS
    inside.value += THREE.MathUtils.clamp(goal - inside.value, -step, step)
  }
  const stand = { room: null as string | null, eye: new THREE.Vector3(), yaw: 0, pitch: 0 }
  function placeIn(id: string) {
    const [room, place] = [ROOMS.find((one) => one.id === id), STANDS[id]]
    if (!room || !place) return null
    const { eye: [x, z], look } = place
    return { eye: new THREE.Vector3(wx(x), wy(floorOf(room.level) + EYES), wz(z)), yaw: Math.atan2(look[0] - x, look[1] - z), pitch: -0.2 }
  }
  type Place = NonNullable<ReturnType<typeof placeIn>>
  let hop: { from: Place; to: Place; t: number } | null = null
  function easeHop(dt: number) {
    if (!hop) return
    if (!hop.t && !shared.cutSettled && !options.reducedMotion) return
    hop.t = Math.min(hop.t + dt / HOP_SECONDS, 1)
    const { from, to, t } = hop
    const { lerp, smoothstep } = THREE.MathUtils
    const along = smoothstep(t, 0.2, 0.8)
    stand.eye.lerpVectors(from.eye, to.eye, along)
    stand.yaw = from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)) * along
    stand.pitch = lerp(from.pitch, to.pitch, along)
    shared.indoors = 1 - HOP_RISE * smoothstep(t, 0, 0.45) * (1 - smoothstep(t, 0.55, 1))
    if (t < 1) return
    hop = null
    shared.hopping = false
  }
  function easeRoom(dt: number) {
    const wanted = shared.state.room ?? null
    if (framing.value && !shared.indoors && wanted && !options.reducedMotion) return
    if (wanted && wanted !== stand.room && !hop && (shared.indoors === 0 || shared.indoors === 1)) {
      const to = placeIn(wanted)
      if (!to) return
      if (shared.indoors) {
        hop = { from: { eye: stand.eye.clone(), yaw: stand.yaw, pitch: stand.pitch }, to, t: 0 }
        shared.hopping = true
      } else Object.assign(stand, to)
      stand.room = wanted
      drag.velocity = 0
    }
    const at = chosen()
    if (at !== lastRoom) {
      lastRoom = at
      panned = false
      Object.assign(goalView, { zoom: at || shared.state.view === "outside" ? 1 : INSIDE_ZOOM, x: 0, y: 0 })
      holdTouch()
      pace = GLIDE
      gliding = 0
      settlePad()
    }
    if (hop) return easeHop(dt)
    const goal = Number(!!wanted && wanted === stand.room)
    if (!goal && shared.indoors === 1 && shared.state.view !== "outside" && !shared.cutSettled && !options.reducedMotion) return
    const step = dt / ENTER_SECONDS
    shared.indoors += THREE.MathUtils.clamp(goal - shared.indoors, -step, step)
    if (shared.indoors === 0 && !goal) stand.room = null
  }
  let lastRoom: string | null = null
  const outsideFov = camera.fov
  const eye = new THREE.Vector3()
  const down = MIDDLE.clone().sub(ABOVE)
  const aboveYaw = APARTMENT ? Math.PI : Math.atan2(down.x, down.z)
  const backdrop = camera.clone()
  const turned = new THREE.Quaternion()
  const one = new THREE.Vector3(1, 1, 1)
  const placeFlat = (which: THREE.PerspectiveCamera, tilt: number) => {
    world.localToWorld(eye.set((wx(WALLS_BOX[0]) + wx(WALLS_BOX[1])) / 2, wy(60), (wz(WALLS_BOX[2]) + wz(WALLS_BOX[3])) / 2))
    which.position.set(eye.x, eye.y + Math.sin(tilt) * FLAT_AWAY, eye.z + Math.cos(tilt) * FLAT_AWAY)
    which.rotation.set(-tilt, 0, 0, "YXZ")
  }
  function placeBackdrop() {
    placeFlat(backdrop, FLAT_TILT)
    const t = THREE.MathUtils.smoothstep(shared.indoors, 0, 0.6)
    backdrop.position.lerp(camera.position, t)
    backdrop.quaternion.slerp(camera.quaternion, t)
    backdrop.fov = THREE.MathUtils.lerp(outsideFov, camera.fov, t)
    aimAt(backdrop, THREE.MathUtils.lerp(Math.max(view.zoom, INSIDE_ZOOM), lens(), t))
    backdrop.updateMatrixWorld()
  }
  function placeCamera() {
    const t = THREE.MathUtils.smoothstep(inside.value, 0, 1)
    camera.position.lerpVectors(outer.position, upper.position, t)
    camera.quaternion.slerpQuaternions(outer.quaternion, upper.quaternion, t)
    plain.compose(eye.lerpVectors(skyCamera.position, ABOVE, t), turned.slerpQuaternions(skyCamera.quaternion, aboveTurn, t), one).invert()
    sky.compose(camera.position, camera.quaternion, one).multiply(plain)
    const raised = THREE.MathUtils.smoothstep(leans.outside.now, usual, TOP_DOWN) * (1 - t)
    nearSky.compose(camera.position, camera.quaternion, closer.setScalar(1 - 0.45 * raised)).multiply(plain)
    if (APARTMENT) placeFlat(camera, leans.inside.now)
    placeOver()
    const near = shared.indoors > 0 ? 0.03 : 0.1
    let fov = outsideFov
    if (shared.indoors > 0) {
      const { smoothstep, lerp } = THREE.MathUtils
      const v = shared.indoors
      const enter = smoothstep(v, 0.3, 1)
      world.localToWorld(eye.copy(stand.eye))
      const over = smoothstep(v, 0, 0.75)
      camera.position.set(lerp(camera.position.x, eye.x, over), lerp(camera.position.y, eye.y, smoothstep(v, 0, 0.95)), lerp(camera.position.z, eye.z, over))
      const facing = stand.yaw + world.rotation.y - aboveYaw
      const turn = Math.atan2(Math.sin(facing), Math.cos(facing))
      camera.rotation.set(lerp(-leans.inside.now, stand.pitch, smoothstep(v, 0.5, 1)), aboveYaw + turn * smoothstep(v, 0.1, 0.9) + Math.PI, 0, "YXZ")
      const { height } = layout
      const [w, h] = [layout.w - aside.x * 2, layout.h - aside.y * 2]
      const half = Math.sqrt(0.95 * Math.max(height, 1) / Math.max(w, 1) * 0.72 * Math.max(height, 1) / Math.max(h, 1))
      fov = THREE.MathUtils.lerp(outsideFov, THREE.MathUtils.radToDeg(Math.atan(half)) * 2, enter)
    }
    camera.updateMatrixWorld()
    if (Math.abs(fov - camera.fov) < 0.001 && near === camera.near) return
    camera.fov = fov
    camera.near = near
    aimCamera()
  }
  let holding = 0
  let swaying = 1
  let still = !!options.still
  function swing(on: boolean) {
    still = !on
  }
  function easeSway(dt: number) {
    shared.swing = THREE.MathUtils.clamp(shared.swing + (still ? -dt / STILL_SECONDS : dt), 0, 1)
    if (still && !shared.swing) {
      shared.sway = swaying = 0
      return
    }
    holding = pointers.size && !tap ? HOLD_SECONDS : Math.max(holding - dt, 0)
    swaying = THREE.MathUtils.clamp(swaying + (holding ? -dt / SWAY_STOP : dt / SWAY_START), 0, 1)
    shared.sway += dt * swaying
  }
  function easeView(dt: number) {
    if (!options.reducedMotion) easeSway(dt)
    easeAside(dt)
    easeLean(dt)
    easeInside(dt)
    easeRoom(dt)
    const { right, bottom } = (chosen() && shared.state.covered) || { right: 0, bottom: 0 }
    easeFraming(dt, { width: layout.w - right, height: layout.h - bottom, frame: layout.height })
    gliding = Math.min(gliding + dt, RUN_UP)
    const speed = THREE.MathUtils.smoothstep(gliding, 0, RUN_UP)
    if (goalYaw !== null) {
      shared.yaw += (goalYaw - shared.yaw) * Math.min(1, dt * GLIDE * speed)
      if (Math.abs(goalYaw - shared.yaw) < 0.001) goalYaw = null
    }
    if (least !== minZoom()) {
      least = minZoom()
      if (goalView.zoom < least) limitView()
      settlePad()
    }
    const gap = Math.abs(goalView.zoom - view.zoom) + Math.abs(goalView.x - view.x) + Math.abs(goalView.y - view.y)
    if (!gap) return
    const step = gap < 0.0005 ? 1 : Math.min(1, dt * pace * speed)
    for (const key of ["zoom", "x", "y"] as const) view[key] += (goalView[key] - view[key]) * step
    aimCamera()
  }
  function focus(device: SceneLabel | null, covered: Covered = { right: 0, bottom: 0 }) {
    shownView = shared.state.view ?? "outside"
    lastRoom = chosen()
    panned = false
    const target = device && !APARTMENT && FOCUS[device]
    if (target) {
      if (device === "weather" || device === "septic") [target.at.x, target.at.z] = stage.spread.whereIs(device === "weather" ? "station" : device)
      straighten()
      const point = target.at.clone().setZ(target.at.z - ISLAND_Z).multiplyScalar(WORLD_SCALE).applyAxisAngle(new THREE.Vector3(0, 1, 0), BASE_YAW + (target.yaw ?? 0))
      point.applyMatrix4(shownView === "outside" ? skyCamera.matrixWorldInverse : new THREE.Matrix4().compose(ABOVE, aboveTurn, new THREE.Vector3(1, 1, 1)).invert())
      const height = -point.z * Math.tan(THREE.MathUtils.degToRad(outsideFov / 2)) * 2
      const { zoom } = target
      Object.assign(goalView, {
        zoom,
        x: point.x / height + covered.right / 2 / layout.height / zoom,
        y: -point.y / height + covered.bottom / 2 / layout.height / zoom,
      })
      drag.velocity = 0
      goalYaw = Math.round((shared.yaw - (target.yaw ?? 0)) / (Math.PI * 2)) * Math.PI * 2 + (target.yaw ?? 0)
    } else {
      Object.assign(goalView, { zoom: shownView === "outside" || lastRoom ? 1 : INSIDE_ZOOM, x: 0, y: 0 })
      goalYaw = null
    }
    holdTouch()
    pace = GLIDE
    gliding = 0
    settlePad()
    if (!options.reducedMotion) return
    shared.yaw = goalYaw ?? shared.yaw
    goalYaw = null
    Object.assign(view, goalView)
    aimCamera()
    redraw()
  }
  function goHome() {
    const away = Math.abs(Math.sin(shared.yaw / 2)) > 0.001 || goalView.zoom !== 1 || panned || Math.abs(view.zoom - 1) > 0.001
    drag.velocity = 0
    const start = Math.round(shared.yaw / (Math.PI * 2)) * Math.PI * 2
    if (options.reducedMotion) shared.yaw = start
    focus(null)
    if (!options.reducedMotion) goalYaw = start
    return away
  }
  const spot = () => [shared.state.view ?? "outside", shared.state.room ?? "", shared.state.plan ?? ""].join()
  const placed = (): SceneCamera => ({ spot: spot(), yaw: goalYaw ?? shared.yaw, sway: shared.sway, swaying, holding, ...goalView, look: [stand.yaw, stand.pitch] })
  function take(now: SceneCamera) {
    const same = now.spot === spot()
    shownView = shared.state.view ?? "outside"
    lastRoom = chosen()
    inside.value = Number(shownView !== "outside")
    const place = shared.state.room ? placeIn(shared.state.room) : null
    if (place) Object.assign(stand, place, same && { yaw: now.look[0], pitch: now.look[1] })
    stand.room = place ? shared.state.room! : null
    shared.indoors = Number(!!place)
    shared.hopping = false
    hop = goalYaw = null
    drag.velocity = 0
    shared.yaw = now.yaw
    const { zoom, x, y } = same ? now : { zoom: lastRoom || shownView === "outside" ? 1 : INSIDE_ZOOM, x: 0, y: 0 }
    Object.assign(goalView, { zoom, x, y })
    const room = roomAt(zoom)
    panned = Math.abs(x) > room * 1.25 + 1e-6 || Math.abs(y) > room + 1e-6
    limitView()
    Object.assign(view, goalView)
    framing.value = 0
    easeView(10)
    shared.sway = now.sway
    swaying = now.swaying
    holding = now.holding
    aimCamera()
    settlePad()
  }
  const overScene = (e: Event) => {
    const { clientX, clientY } = e as WheelEvent
    return frame.contains(document.elementFromPoint(clientX, clientY))
  }
  const onWheel = (e: WheelEvent) => {
    if (!overScene(e) || (pad && !e.cancelable)) return
    if (shared.intro < 1 || (e.deltaY > 0 && goalView.zoom <= minZoom() && !panned && !e.ctrlKey && !shared.state.plan)) return
    e.preventDefault()
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? 4 : 1)
    zoomAt(Math.exp(-THREE.MathUtils.clamp(pixels, -120, 120) * 0.0022), e.clientX, e.clientY)
  }

  let gestureScale = 1
  const onGesture = (event: Event) => {
    if (!overScene(event)) return
    const e = event as SafariGesture
    e.preventDefault()
    if (e.type === "gesturestart") gestureScale = 1
    zoomAt(e.scale / gestureScale, e.clientX, e.clientY)
    if (e.scale > 0) gestureScale = e.scale
  }
  const early = { passive: false, capture: true }
  settlePad()
  pad?.addEventListener("scroll", onPadScroll, { passive: true })
  if (options.zoomable) {
    document.addEventListener("gesturestart", onGesture, early)
    document.addEventListener("gesturechange", onGesture, early)
    document.addEventListener("wheel", onWheel, early)
    frame.addEventListener("touchstart", onTouch, { passive: false })
    frame.addEventListener("touchmove", onTouch, { passive: false })
  }

  const pick = createPicker(stage)
  const { pickRoom, pickDevice, hover, pointAt } = parts.rooms
  function under(clientX: number, clientY: number): (() => void) | null {
    if (shared.intro < 1) return null
    pointAt(null)
    const { picking } = shared.state
    if (picking) {
      const found = options.onRoom && shared.cutSettled ? pickRoom(clientX, clientY) : null
      const room = found && picking.rooms.includes(found) ? found : null
      hover(room)
      return room ? () => options.onRoom!(room) : null
    }
    const own = options.onDevice && (shared.state.view ?? "outside") === "outside" ? pickDevice(clientX, clientY) : null
    if (own) {
      pointAt(own)
      return () => options.onDevice!(own)
    }
    const device = options.onPick ? pick(clientX, clientY) : null
    if (device) return () => options.onPick!(device)
    const near = options.onDevice && !shared.state.room ? pickDevice(clientX, clientY) : null
    const room = !near && options.onRoom && shared.cutSettled ? pickRoom(clientX, clientY) : null
    hover(room)
    pointAt(near)
    if (near) return () => options.onDevice!(near)
    if (room) return () => {
      hover(null)
      options.onRoom!(room)
    }
    const thing = options.onDevice ? pickDevice(clientX, clientY) : null
    pointAt(thing)
    return thing ? () => options.onDevice!(thing) : null
  }
  let tap: { x: number; y: number; at: number } | null = null
  const TAP_PIXELS = 8
  let swipe: { x: number; y: number } | null = null
  const SWIPE_PIXELS = 60
  const TAP_MS = 500
  const pointers = new Map<number, { x: number; y: number }>()
  const pinch = () => {
    const [a, b] = [...pointers.values()]
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1) } : null
  }
  let sliding: number | null = null
  const onWheelPress = (e: MouseEvent) => { if (e.button === 1) e.preventDefault() }
  const onDown = (e: PointerEvent) => {
    if (e.button === 1 && options.zoomable && !shared.state.room && shared.intro === 1 && !pointers.size) {
      sliding = e.pointerId
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      drag.x = tap = swipe = null
      drag.velocity = 0
      goalYaw = null
      frame.style.cursor = "grabbing"
      frame.setPointerCapture(e.pointerId)
      return
    }
    if (e.button) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    drag.x = pointers.size === 1 ? e.clientX : null
    tap = pointers.size === 1 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null
    swipe = pointers.size === 1 ? { x: e.clientX, y: e.clientY } : null
    frame.style.cursor = ""
    drag.velocity = 0
    goalYaw = null
    frame.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    cursor.x = e.clientX
    cursor.y = e.clientY
    const last = pointers.get(e.pointerId)
    if (!last) {
      if (e.pointerType === "mouse") frame.style.cursor = under(e.clientX, e.clientY) ? "pointer" : ""
      return
    }
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_PIXELS) tap = null
    if (!tap) holding = HOLD_SECONDS
    const before = pinch()
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const after = pinch()
    if (before && after) {
      if (!options.zoomable) return
      goalView.x -= (after.x - before.x) / layout.height / goalView.zoom
      goalView.y -= (after.y - before.y) / layout.height / goalView.zoom
      zoomAt(after.apart / before.apart, after.x, after.y)
      return
    }
    if (sliding === e.pointerId) {
      panned = true
      goalView.x -= (e.clientX - last.x) / layout.height / goalView.zoom
      goalView.y -= (e.clientY - last.y) / layout.height / goalView.zoom
      limitView()
      if (options.reducedMotion) {
        Object.assign(view, goalView)
        aimCamera()
        redraw()
      }
      return
    }
    if (drag.x === null) return
    if (shared.state.room) {
      const turn = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / layout.height / view.zoom
      stand.yaw += (e.clientX - last.x) * turn
      stand.pitch = THREE.MathUtils.clamp(stand.pitch + (e.clientY - last.y) * turn, -1.1, 1.1)
      drag.x = e.clientX
      if (options.reducedMotion) redraw()
      return
    }
    if (shared.state.plan) {
      goalView.x -= (e.clientX - last.x) / layout.height / goalView.zoom
      goalView.y -= (e.clientY - last.y) / layout.height / goalView.zoom
      limitView()
      drag.x = e.clientX
      if (options.reducedMotion) {
        Object.assign(view, goalView)
        aimCamera()
        redraw()
      }
      return
    }
    drag.velocity = (e.clientX - drag.x) * 0.008 / lens()
    shared.yaw += drag.velocity
    drag.x = e.clientX
    if (!APARTMENT && shared.state.view === "outside" && goalView.zoom <= 1) {
      leans.outside.goal = THREE.MathUtils.clamp(leans.outside.goal + (e.clientY - last.y) * 0.0035, LOWEST, TOP_DOWN)
      if (options.reducedMotion) easeLean(1)
    } else if (goalView.zoom > 1) {
      goalView.y -= (e.clientY - last.y) / layout.height / goalView.zoom
      limitView()
    }
    if (options.reducedMotion) {
      Object.assign(view, goalView)
      aimCamera()
      redraw()
    }
  }
  const onUp = (e: PointerEvent) => {
    const tapped = e.type === "pointerup" && tap && e.timeStamp - tap.at < TAP_MS
    tap = null
    if (swipe && e.type === "pointerup" && shared.state.plan && pointers.size === 1 && goalView.zoom === 1) {
      const [dx, dy] = [e.clientX - swipe.x, e.clientY - swipe.y]
      if (Math.abs(dx) > SWIPE_PIXELS && Math.abs(dx) > Math.abs(dy) * 1.5) options.onTurn?.(dx > 0 ? -1 : 1)
    }
    swipe = null
    const act = tapped ? under(e.clientX, e.clientY) : null
    if (act) {
      drag.velocity = 0
      act()
    }
    if (e.pointerType !== "mouse") {
      hover(null)
      pointAt(null)
    }
    pointers.delete(e.pointerId)
    if (sliding === e.pointerId) {
      sliding = null
      frame.style.cursor = ""
    }
    drag.x = pointers.size === 1 ? [...pointers.values()][0]!.x : null
  }
  frame.addEventListener("mousedown", onWheelPress)
  frame.addEventListener("pointerdown", onDown)
  frame.addEventListener("pointermove", onMove)
  frame.addEventListener("pointerup", onUp)
  frame.addEventListener("pointercancel", onUp)
  frame.addEventListener("lostpointercapture", onUp)

  let pose: number[] = []
  function moved() {
    const now = [leans.outside.now, leans.inside.now * 2, shared.yaw, view.zoom, view.x, view.y, inside.value * 2, shared.indoors * 2, stand.yaw, stand.pitch, stand.eye.x, stand.eye.z, framing.value * 2, planEye.x, planEye.y, planEye.z]
    const away = now.reduce((most, one, i) => Math.max(most, Math.abs(one - (pose[i] ?? one))), 0)
    pose = now
    return away > 0.0006
  }

  function release() {
    clearTimeout(padAt.idle)
    pad?.removeEventListener("scroll", onPadScroll)
    if (options.zoomable) {
      document.removeEventListener("gesturestart", onGesture, early)
      document.removeEventListener("gesturechange", onGesture, early)
      document.removeEventListener("wheel", onWheel, early)
    }
    frame.removeEventListener("touchstart", onTouch)
    frame.removeEventListener("touchmove", onTouch)
    frame.removeEventListener("mousedown", onWheelPress)
    frame.removeEventListener("pointerdown", onDown)
    frame.removeEventListener("pointermove", onMove)
    frame.removeEventListener("pointerup", onUp)
    frame.removeEventListener("pointercancel", onUp)
    frame.removeEventListener("lostpointercapture", onUp)
  }

  return { sky, nearSky, backdrop, placeBackdrop, view, inside, drag, layout, moved, easeView, placeCamera, aimCamera, zoomAt, focus, goHome, placed, take, swing, release }
}

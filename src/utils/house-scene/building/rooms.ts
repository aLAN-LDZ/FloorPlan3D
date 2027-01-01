import { edgeZ, gateZ, ISLAND_RADIUS, ISLAND_Z } from "../constants"
import { lampPlaces } from "../house/adopt"
import type { Point, Triple } from "../house/format"
import * as THREE from "three"
import type { Solid } from "./items"
import { fuse } from "../fuse"
import { mat, mesh, type Stage } from "../stage"
import type { RoomDevice } from "../types"
import type { Cut } from "./cut"
import { FIXTURES } from "./fixtures"
import type { Home } from "./home"
import { EQUIPMENT, MOUNTS, type Frame } from "../constants"
import { BUTTON, CM, GLAZED, GROUNDS, H, BUTTONS, LAND, OPENINGS, PATIO_TOP, roomOf, POWER_ID, ROOMS, SPACES, TECH_ID, TREE_ID, floorOf, nearestRoom, planAt, under, wx, wy, wz, yardAt, type Room, SIGHTS, ZONES } from "./plan"
import { createChristmasTree } from "./christmas-tree"
import { createHeat } from "./heat"
import { createTrail } from "./trail"
import { createPresence } from "./presence"
import { createSights } from "./sights"
import { createZones } from "./zones"
import { createSight, houseAway } from "../sight"
import type { Windows } from "./windows"

const WARM = new THREE.Color(0xffd2a0)
const POWER = 0.95
const FADE_SECONDS = 0.35
const SPILL = { deep: 300, wider: 90, power: 0.75, tone: new THREE.Color(0xffa750) }
const REACH = 0.17
const [HOVERED, PICKED] = [0.22, 0.5]

const ceilingAt = (room: Room, x: number, z: number) => Math.min((room.level === "ground" ? H.ceiling : H.upperCeiling) - 2, under(x, z, room.level))

const LOW = 85
const DETAIL = [80, 135] as const
const STAY = 0.9
const APART = 40
const LAMPS = new Map(BUTTONS.flatMap(({ room, entity, lamp }) => (room && entity && Array.isArray(lamp) ? [[`${room} ${entity}`, lamp as Point] as const] : [])))
type Spot = readonly [x: number, z: number]
interface Track { from: Spot; to: Spot; base: Spot }
interface Gated { rim: (x: number) => number; aside: number; track?: Track }
interface Fixture { room: number; device: string | null; bulb: THREE.MeshPhysicalMaterial }

export type Rooms = ReturnType<typeof createRooms>
export function createRooms(stage: Stage, parts: { home: Home; cut: Cut; windows: Windows }) {
  const { world, shared, options, camera, canvas, spread } = stage
  const { home, roomLight, screens: hung, glows, touchables } = parts.home
  const { plane, wholePlane } = parts.cut

  const things = new THREE.Group()
  home.add(things)
  let fixtures: Fixture[] = []
  let screens: { device: string; glass: THREE.MeshPhysicalMaterial }[] = []
  let builtFor = ""

  world.updateMatrixWorld(true)
  const glass = parts.windows.panes.map((pane) => {
    const box = new THREE.Box3().setFromObject(pane).applyMatrix4(world.matrixWorld.clone().invert())
    const at = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    const [, middle, long] = size.toArray().sort((a, b) => a - b) as [number, number, number]
    const half = size.x > size.z ? new THREE.Vector3(size.x / 2, 0, 0) : new THREE.Vector3(0, 0, size.z / 2)
    return { half, area: middle * long / (CM * 100) ** 2, room: ROOMS.findIndex(({ id }) => id === nearestRoom(at.y > wy(H.upper - 12) ? "upper" : "ground", at.x, at.z)?.id), at }
  })

  roomLight.bake(home, glass)
  const { showTree } = createChristmasTree(stage, home, roomLight, wholePlane)
  let treeGlow = 0
  const lamplit = new Set((SPACES.find((all) => all.some(({ id }) => id === TREE_ID)) ?? []).map((room) => ROOMS.indexOf(room)))

  const devicesOf = (id: string) => shared.state.rooms?.[id] ?? []

  function furnish() {
    const wanted = ROOMS.map(({ id }) => devicesOf(id).map((one) => `${one.id}:${one.kind}:${one.temperature}`).join()).join("|")
    if (wanted === builtFor && fixtures.length) return
    builtFor = wanted
    things.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      o.material.dispose()
    })
    things.clear()
    fixtures = []
    screens = []
    const metal = mat(0x1d2126, { metalness: 0.4, roughness: 0.4 })
    const pale = mat(0xece9e3, { roughness: 0.6 })
    const shade = mat(0x1d2126, { metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide })
    ROOMS.forEach((room, index) => {
      const devices = devicesOf(room.id)
      const lights = devices.filter((one) => one.kind === "light")
      const { style = "plain", drop: hangs } = room.lamp ?? {}
      const own = FIXTURES[style]
      const drop = hangs ?? own?.drop ?? (style === "pendant" ? 45 : 0)
      const spare = lampPlaces(room, Math.max(lights.length, 1))
      spare.map((one, i) => LAMPS.get(`${room.id} ${lights[i]?.id}`) ?? one).forEach(([x, z], i) => {
        const top = ceilingAt(room, x, z)
        const bulb = mat(0xbdb8ae, { emissive: 0xffd2a0, emissiveIntensity: 0, roughness: 0.5 })
        const low = top - drop
        if (own) (i ? own.rest : own.first)({ parent: things, x, z, top, metal, pale, bulb })
        else if (drop) {
          mesh(new THREE.CylinderGeometry(0.5 * CM, 0.5 * CM, drop * CM, 6), metal, things, wx(x), wy(top - drop / 2), wz(z))
          mesh(new THREE.CylinderGeometry(4 * CM, 19 * CM, 15 * CM, 28, 1, true), shade, things, wx(x), wy(low - 3), wz(z))
          mesh(new THREE.SphereGeometry(8 * CM, 20, 14), bulb, things, wx(x), wy(low - 7), wz(z))
        } else {
          mesh(new THREE.CylinderGeometry(18 * CM, 18 * CM, 3 * CM, 32), metal, things, wx(x), wy(top - 1.5), wz(z))
          mesh(new THREE.CylinderGeometry(16 * CM, 15 * CM, 5 * CM, 32), bulb, things, wx(x), wy(top - 5), wz(z))
        }
        const device = lights[i]?.id ?? null
        fixtures.push({ room: index, device, bulb })
        const glow = i ? undefined : glows.get(room.id)
        if (glow) for (const one of [glow.whole, glow.built]) fixtures.push({ room: index, device, bulb: one })
      })

      const screenOn = hung.find((one) => one.room === room.id)
      const player = screenOn && devices.find(({ kind }) => kind === "media")
      if (player) {
        const { place, at, size } = screenOn
        const glass = mat(0x05070a, { emissive: 0x6fa8ff, emissiveIntensity: 0, roughness: 0.15 })
        const screen = mesh(new THREE.BoxGeometry(size[0] * CM, size[1] * CM, Math.max(size[2], 0.5) * CM), glass, things)
        screen.applyMatrix4(new THREE.Matrix4().multiplyMatrices(place, new THREE.Matrix4().makeTranslation(at[0] * CM, at[1] * CM, at[2] * CM)))
        screen.castShadow = false
        glass.userData.whole = true
        screens.push({ device: player.id, glass })
      }
    })
    things.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.material.clippingPlanes = [o.material.userData.whole ? wholePlane : plane]
      o.castShadow = false
    })
    fuse(things)
  }
  furnish()

  const levels = ROOMS.map(() => 0)
  const shades = ROOMS.map(() => WARM.clone())
  const tone = new THREE.Color()
  const spillMap = stage.texture(128, [1, 1], (g, s) => {
    const pixels = g.createImageData(s, s)
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const [across, away] = [(x + 0.5) / s, (y + 0.5) / s]
      const side = THREE.MathUtils.smoothstep(Math.min(across, 1 - across), 0, 0.2 + away * 0.25)
      const shade = Math.round(255 * side * (1 - away) ** 2.2 * THREE.MathUtils.smoothstep(away, 0, 0.04))
      pixels.data.set([shade, shade, shade, 255], (y * s + x) * 4)
    }
    g.putImageData(pixels, 0, 0)
  })
  spillMap.wrapS = spillMap.wrapT = THREE.ClampToEdgeWrapping
  const spills = OPENINGS.flatMap(({ level, outward, kind, axis, rect: [x0, x1, z0, z1], thick, between }) => {
    const room = ROOMS.findIndex(({ id }) => id === (between[0] ?? between[1]))
    if (level !== "ground" || !outward || !GLAZED.includes(kind) || room < 0) return []
    const [wide, away] = [(axis === "x" ? x1 - x0 : z1 - z0) + SPILL.wider, outward * (thick / 2 + SPILL.deep / 2)]
    const [x, z] = axis === "x" ? [(x0 + x1) / 2, (z0 + z1) / 2 + away] : [(x0 + x1) / 2 + away, (z0 + z1) / 2]
    const material = new THREE.MeshBasicMaterial({ map: spillMap, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    const pool = mesh(new THREE.PlaneGeometry(wide * CM, SPILL.deep * CM).rotateX(-Math.PI / 2), material, spread.patchAt(wx(x), wz(z)), wx(x), yardAt(x, z) ? wy(PATIO_TOP) + 0.014 : 0.125, wz(z))
    pool.rotation.y = axis === "x" ? (outward > 0 ? 0 : Math.PI) : outward * Math.PI / 2
    pool.castShadow = pool.receiveShadow = pool.visible = false
    return [{ pool, material, room, share: Math.min((axis === "x" ? x1 - x0 : z1 - z0) / 160, 1) }]
  })
  function spillLight(night: number) {
    for (const { pool, material, room, share } of spills) {
      material.opacity = (levels[room] ?? 0) * night * share * SPILL.power
      pool.visible = material.opacity > 0.004
      if (pool.visible) material.color.copy(shades[room]!).lerp(SPILL.tone, 0.55)
    }
  }
  const brightness = (one: RoomDevice | undefined) => (one?.on ? Math.max(one.level ?? 1, 0.08) : 0)
  function lightRooms(dt: number) {
    furnish()
    const step = options.reducedMotion ? 1 : dt / FADE_SECONDS
    ROOMS.forEach((room, i) => {
      const lamps = devicesOf(room.id).filter((one) => one.kind === "light")
      const goal = lamps.length ? lamps.reduce((sum, one) => sum + brightness(one), 0) / lamps.length : 0
      levels[i]! += THREE.MathUtils.clamp(Math.sqrt(goal) - levels[i]!, -step, step)
      const lit = lamps.filter((one) => one.on)
      if (lit.length) {
        shades[i]!.setRGB(0, 0, 0)
        for (const one of lit) shades[i]!.add(one.color === undefined ? tone.copy(WARM) : tone.setHex(one.color).lerp(WARM, 0.15))
        shades[i]!.multiplyScalar(1 / lit.length)
      } else if (!lamps.length) shades[i]!.copy(WARM)
      roomLight.glow[i]!.copy(shades[i]!).multiplyScalar(levels[i]! * POWER)
    })
    const lights = devicesOf(TREE_ID).find((one) => one.tree)
    treeGlow = showTree(shared.intro === 1 && !!shared.state.festive, lights?.on ?? true, dt)
    for (const { room, device, bulb } of fixtures) {
      const one = device ? devicesOf(ROOMS[room]!.id).find(({ id }) => id === device) : undefined
      const goal = brightness(one)
      bulb.emissiveIntensity += THREE.MathUtils.clamp(goal * 3 - bulb.emissiveIntensity, -step * 3, step * 3)
      bulb.emissive.copy(one?.color === undefined ? WARM : tone.setHex(one.color))
    }
    for (const { device, glass } of screens) {
      const on = Object.values(shared.state.rooms ?? {}).some((all) => all.some((one) => one.id === device && one.on))
      glass.emissiveIntensity = on ? 0.4 : 0
    }
  }
  const windowGlow = (index: number) => {
    const { room } = glass[index]!
    return Math.max(levels[room] ?? 0, lamplit.has(room) ? treeGlow * 0.55 : 0)
  }

  const marks = ROOMS.map((room) => {
    const material = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: HOVERED, depthWrite: false, toneMapped: false })
    const group = new THREE.Group()
    for (const [x0, x1, z0, z1] of room.inside) {
      const flat = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * CM, (z1 - z0) * CM).rotateX(-Math.PI / 2), material)
      flat.position.set((wx(x0) + wx(x1)) / 2, wy(floorOf(room.level) + 4), (wz(z0) + wz(z1)) / 2)
      group.add(flat)
    }
    group.visible = false
    world.add(group)
    return { group, material }
  })
  let hovered: string | null = null
  const hover = (id: string | null) => { hovered = id }
  function markRooms() {
    const { view, room: inside, picking } = shared.state
    marks.forEach(({ group, material }, i) => {
      const { id, level } = ROOMS[i]!
      const picked = !!picking?.picked.includes(id) && level === view && !inside && shared.cutSettled
      group.visible = picked || hovered === id
      material.opacity = picked ? PICKED : HOVERED
    })
  }

  const ray = new THREE.Raycaster()
  const point = new THREE.Vector2()
  const toIsland = new THREE.Matrix4()
  const aim = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return false
    point.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2)
    ray.setFromCamera(point, camera)
    ray.ray.applyMatrix4(toIsland.copy(world.matrixWorld).invert())
    return true
  }
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0))
  const hit = new THREE.Vector3()
  function pickRoom(clientX: number, clientY: number) {
    const view = shared.state.view ?? "outside"
    if (view === "outside" || shared.state.room || !aim(clientX, clientY)) return null
    floor.constant = -wy((view === "ground" ? H.ground : H.upper) + 35)
    const id = ray.ray.intersectPlane(floor, hit) ? nearestRoom(view, hit.x, hit.z, 14)?.id ?? null : null
    return id === shared.state.plan ? null : id
  }
  const block = (id: string, room: string, shown: () => boolean, from: THREE.Vector3, to: THREE.Vector3): Solid & { shown: () => boolean } => {
    const box = new THREE.Box3().setFromPoints([from, to])
    const size = box.getSize(new THREE.Vector3())
    const middle = box.getCenter(new THREE.Vector3())
    const shape = new THREE.BoxGeometry(size.x, size.y, size.z).translate(middle.x, middle.y, middle.z)
    return { id, room, shown, shape, boxes: [box], place: new THREE.Matrix4() }
  }
  const corner = (at: Frame, along: number, y: number, out: number) => { const [x, z] = at.put(along, out); return new THREE.Vector3(x, y, z) }
  const base = roomOf(POWER_ID)?.base ?? 0
  const near = (x: number, high: number, deep: number) => [corner(EQUIPMENT, (x - 48) * CM, wy(base), 0), corner(EQUIPMENT, (x + 48) * CM, wy(base + high), deep * CM)] as const
  const solids = [
    ...touchables.map((one) => ({ ...one, shown: () => devicesOf(one.room).some(({ id }) => id === one.id) })),
    block("@inverter", POWER_ID, () => shared.state.inverter, ...near(0, 185, 45)),
    block("@battery", POWER_ID, () => shared.state.battery, ...near(EQUIPMENT.battery, 150, 65)),
    block("@heatPump", TECH_ID, () => !!shared.state.heatPump && !shared.state.room, corner(MOUNTS.heatPump, -0.55, 0, 0), corner(MOUNTS.heatPump, 0.55, 1.1, 0.65)),
  ].map((one) => {
    const material = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, clippingPlanes: [wholePlane] })
    const mark = new THREE.Mesh(one.shape, material)
    mark.applyMatrix4(one.place)
    mark.visible = false
    world.add(mark)
    return { ...one, mark, back: one.place.clone().invert(), view: roomOf(one.room)?.level ?? "outside" }
  })
  let pointed: string | null = null
  const point3 = new THREE.Vector3()
  const local = new THREE.Ray()
  function pickSolid() {
    const { room: inside, view = "outside" } = shared.state
    let best: { id: string; far: number } | undefined
    const wallAway = view === "outside" ? houseAway(ray) : Infinity
    for (const { id, room, view: where, shown, boxes, place, back } of solids) {
      if (inside ? room !== inside : where !== view) continue
      if (!shown()) continue
      local.copy(ray.ray).applyMatrix4(back)
      for (const box of boxes) {
        if (!local.intersectBox(box, point3)) continue
        const far = point3.applyMatrix4(place).distanceTo(ray.ray.origin)
        if (far < Math.min(best?.far ?? Infinity, wallAway)) best = { id, far }
      }
    }
    return best?.id ?? null
  }
  function pointAt(id: string | null) { pointed = id }
  function pickDevice(clientX: number, clientY: number) {
    const { room: inside, view = "outside" } = shared.state
    if ((!inside && view !== "outside" && !shared.cutSettled) || !aim(clientX, clientY)) return null
    const solid = pickSolid()
    if (solid || view === "outside") return solid
    const near = [...buttons].filter(([id, one]) => (inside || inView.has(id)) && (inside ? one.room === inside : one.view === view && (!shared.state.plan || one.room === shared.state.plan)))
      .flatMap(([id, one]) => [one.lamp, inside ? one.at : one.flat].flatMap((at) => (at ? [{ id, away: ray.ray.distanceToPoint(at) }] : [])))
      .filter(({ away }) => away < REACH).sort((a, b) => a.away - b.away)
    return near[0] ? BUTTON + near[0].id : null
  }

  const middles = new Map(ROOMS.map(({ id, level, middle: [x, z] }) => [id, new THREE.Vector3(wx(x), wy(floorOf(level) + 20), wz(z))]))
  const zoneMiddles = new Map(ZONES.map(({ id, middle: [x, z] }) => [id, new THREE.Vector3(wx(x), 0.3, wz(z))]))
  for (const { id, view, at: [x, h, z] } of SIGHTS) (view === "outside" ? zoneMiddles : middles).set(id, new THREE.Vector3(wx(x), wy(h + (view === "outside" ? 0 : floorOf(view))), wz(z)))
  const project = (at: THREE.Vector3) => {
    hit.copy(at).applyMatrix4(world.matrixWorld).project(camera)
    return Math.abs(hit.x) < 1 && Math.abs(hit.y) < 1 && hit.z < 1 ? { x: (hit.x + 1) / 2 * canvas.clientWidth, y: (1 - hit.y) / 2 * canvas.clientHeight } : null
  }
  const stands = new WeakMap<HTMLElement, { x: number; y: number } | null>()
  const show = (element: HTMLElement, at: { x: number; y: number } | null) => {
    stands.set(element, at)
    const { style } = element
    if (at) style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`
    style.visibility = at ? "visible" : "hidden"
    style.opacity = at ? "1" : "0"
  }
  const place = (element: HTMLElement, at: THREE.Vector3 | undefined, shown: boolean) => show(element, shown && at ? project(at) : null)

  const details = new Map<string, number>()
  const side = new THREE.Vector3()
  function metreOf(id: string) {
    const at = middles.get(id)!
    hit.copy(at).applyMatrix4(world.matrixWorld)
    const metre = side.setFromMatrixColumn(camera.matrixWorld, 0).setLength(100 * CM * world.scale.x).add(hit).project(camera).x - hit.project(camera).x
    return metre / 2 * canvas.clientWidth
  }
  function detailOf(id: string) {
    if (id === shared.state.plan) return 3
    const pixels = metreOf(id)
    const before = details.get(id) ?? 0
    return DETAIL.filter((from, i) => pixels > from * (before > i ? STAY : 1)).length
  }
  /** Kamera za domem chowa etykietę tak samo jak swój przycisk. */
  const camerasSeen = new Map<string, boolean>()
  function placeTags(elements: HTMLElement[]) {
    const { view = "outside" } = shared.state
    const open = view !== "outside" && !shared.state.room && shared.indoors === 0 && shared.cutSettled
    const yard = view === "outside" && !shared.state.room && shared.intro === 1
    for (const element of elements) {
      const zone = zoneMiddles.get(element.dataset.room!)
      const id = element.dataset.room!
      if (yard && zone && id.startsWith(BUTTON)) camerasSeen.set(id, inSight(zone, camerasSeen.get(id) ?? false))
      place(element, zone ?? middles.get(id), zone ? yard && camerasSeen.get(id) !== false : open)
    }
  }
  const inSight = createSight(stage)
  const discEdge = (x: number) => edgeZ(THREE.MathUtils.clamp(x, 1 - ISLAND_RADIUS, ISLAND_RADIUS - 1))
  const landEdge = (x: number) => (LAND?.frontAt(x)?.z ?? Infinity) - 0.1
  function gatedAt(id: string, does: string | undefined, x: number, z: number): Gated | null {
    const gate = GROUNDS.gates.find(({ button }) => button === id) ?? (does === "gate" ? GROUNDS.gates[0] : undefined)
    if (!does && !gate) return null
    const { aslant } = GROUNDS
    if (aslant && !gate) {
      const x0 = does === "wicket" ? GROUNDS.exit : GROUNDS.discIntercom
      const [from, to] = [[x0, gateZ(x0)] as const, does === "wicket" ? aslant.leaf : aslant.bell]
      const [near, far] = [from, to].map(([a, b]) => Math.hypot(a - x, b - z)) as [number, number]
      return Math.min(near, far) > 1.6 ? null : { rim: discEdge, aside: 0, track: { from, to, base: far < near ? to : from } }
    }
    const [near, far] = [Math.abs(z - discEdge(x)), Math.abs(z - landEdge(x))]
    if (Math.min(near, far) > 1.2) return null
    const { wicket, exit, farExit } = GROUNDS
    const [from, to, aside] = gate ? [gate.from, gate.to, gate.disc.at - (gate.from + gate.to) / 2] : [...wicket, exit - farExit] as const
    return { rim: far < near ? landEdge : discEdge, aside: x > from - 1.5 && x < to + 1.5 ? aside : 0 }
  }
  const buttons = new Map(BUTTONS.map(({ id, room: inside, level, view, lamp, does, at: [x, h, z] }) => {
    const room = roomOf(inside)
    const from = room?.base ?? floorOf(level)
    const top = room ? ceilingAt(room, x, z) - 8 : Infinity
    const high = Math.min(from + h, top)
    return [id, {
      gated: inside ? null : gatedAt(id, does, wx(x), wz(z)),
      room: inside, view, from, seen: true, at: new THREE.Vector3(wx(x), wy(high), wz(z)), flat: new THREE.Vector3(wx(x), wy(Math.min(high, from + LOW)), wz(z)),
      lamp: room && Array.isArray(lamp) ? new THREE.Vector3(wx(lamp[0]), wy(ceilingAt(room, lamp[0], lamp[1]) - 15), wz(lamp[1])) : undefined,
    }]
  }))
  const level3 = new THREE.Plane()
  function moveButton(id: string, clientX: number, clientY: number, lift: boolean): Triple | null {
    const one = buttons.get(id)
    if (!one || !aim(clientX, clientY)) return null
    const flat = one.view !== "outside" && !shared.state.room
    const now = flat ? one.flat : one.at
    if (lift) level3.setFromNormalAndCoplanarPoint(hit.set(ray.ray.direction.x, 0, ray.ray.direction.z).normalize(), now)
    else level3.set(hit.set(0, 1, 0), -now.y)
    if (!ray.ray.intersectPlane(level3, hit)) return null
    if (lift) {
      const room = roomOf(one.room)
      const [x, z] = planAt(one.at.x, one.at.z)
      one.at.y = THREE.MathUtils.clamp(hit.y, wy(one.from), wy(room ? ceilingAt(room, x, z) - 8 : one.from + 800))
    } else {
      const inside = one.view === "outside" ? nearestRoom("ground", hit.x, hit.z, 0) : nearestRoom(one.view, hit.x, hit.z, 0)
      if (one.view === "outside" ? inside || (Math.hypot(hit.x, hit.z - ISLAND_Z) > ISLAND_RADIUS && !LAND?.within(hit.x, hit.z)) : !inside || (shared.state.room && inside.id !== shared.state.room)) return null
      const off = one.gated?.track && trackOf(one.gated.track)
      const x = hit.x - (off ? off[0] : one.gated ? asideOf(one.gated) : 0)
      const z = off ? hit.z - off[1] : one.gated ? hit.z - spread.rimZ(hit.x) + one.gated.rim(x) : hit.z
      for (const at of [one.at, one.flat]) at.set(x, at.y, z)
      one.room = inside?.id
    }
    if (one.view !== "outside") one.flat.y = Math.min(one.at.y, wy(one.from + LOW))
    placeButtons()
    const [x, z] = planAt(one.at.x, one.at.z)
    return [Math.round(x), Math.round(one.at.y / CM + H.terrain - one.from), Math.round(z)]
  }
  const inView = new Set<string>()
  const gateAt = new THREE.Vector3()
  const asideOf = ({ aside }: Gated) => aside * (1 - spread.uniform.value)
  const trackOf = ({ from, to, base }: Track) => [0, 1].map((k) => THREE.MathUtils.lerp(from[k]!, to[k]!, spread.uniform.value) - base[k]!) as [number, number]
  function gatePlace({ at, gated }: { at: THREE.Vector3; gated: Gated | null }) {
    if (!gated) return at
    if (gated.track) { const [x, z] = trackOf(gated.track); return gateAt.set(at.x + x, at.y, at.z + z) }
    const x = at.x + asideOf(gated)
    return gateAt.set(x, at.y, at.z - gated.rim(at.x) + spread.rimZ(x))
  }
  function placeOwnButtons(box: HTMLElement) {
    const { view = "outside", room, plan } = shared.state
    const open = view !== "outside" && !room && shared.indoors === 0 && shared.cutSettled
    if (open) for (const { id, level } of ROOMS) if (level === view) details.set(id, detailOf(id))
    inView.clear()
    const all = [...box.querySelectorAll<HTMLElement>("[data-button]")].map((element) => {
      const { button: id, set, rank } = element.dataset
      const one = buttons.get(id!)
      let at: ReturnType<typeof project> = null
      if (one && one.view === view) {
        if (view === "outside") {
          const now = gatePlace(one)
          one.seen = inSight(now, one.seen) && (!!one.gated || spread.shown(now.x, now.z) > 0.5)
          if (one.seen) at = project(now)
        } else if (room) at = one.room === room && shared.indoors > 0.95 ? project(one.at) : null
        else if (open && (!plan || !one.room || one.room === plan)) at = project(one.flat)
      }
      return { element, id: id!, set, at, one, rank: Number(rank), half: Math.max(element.offsetWidth, 36) / 2, detail: open && one?.room ? details.get(one.room) ?? 0 : 3 }
    })
    const taken: { x: number; y: number; half: number }[] = []
    const free = ({ x, y }: { x: number; y: number }, half: number) => !taken.some((one) => Math.abs(one.x - x) < one.half + half + 2 && Math.abs(one.y - y) < 38)
    const joined = new Set<string>()
    for (const element of box.querySelectorAll<HTMLElement>("[data-group]")) {
      const id = element.dataset.group!
      const lamps = all.filter((one) => one.set === id && one.one?.view === view && one.at)
      const near = view === "outside" && lamps.some((a, i) => lamps.slice(i + 1).some((b) => Math.hypot(a.at!.x - b.at!.x, a.at!.y - b.at!.y) < APART))
      const whole = !room && lamps.length > 1 && (near || lamps.some(({ detail }) => detail === 0))
      if (!whole) { show(element, null); continue }
      joined.add(id)
      const at = { x: lamps.reduce((sum, one) => sum + one.at!.x, 0) / lamps.length, y: lamps.reduce((sum, one) => sum + one.at!.y, 0) / lamps.length }
      taken.push({ ...at, half: 18 })
      show(element, at)
    }
    for (const { element, id, set, at, rank, half, detail } of all.sort((a, b) => a.rank - b.rank)) {
      const held = element.matches(":active")
      const seen = at && (held || (!(set && joined.has(set)) && rank <= detail + 1 && (detail > 1 || free(at, half))))
      show(element, seen ? at : null)
      if (!seen) continue
      inView.add(id)
      taken.push({ ...at, half })
    }
  }
  function placeMenu(box: HTMLElement) {
    const menu = box.querySelector<HTMLElement>("[data-menu]")
    const list = menu?.firstElementChild as HTMLElement | null | undefined
    if (!menu || !list) return
    const { menu: id } = menu.dataset
    const button = box.querySelector<HTMLElement>(`[data-group="${id}"]`)
    const at = button && stands.get(button)
    menu.style.visibility = at ? "visible" : "hidden"
    if (!at) return
    const { offsetWidth: wide, offsetHeight: tall } = list
    const { clientWidth, clientHeight } = canvas
    const right = at.x + 26 + wide < clientWidth - 8
    const beside = right || at.x - 26 - wide > 8
    const x = right ? at.x + 26 : beside ? at.x - 26 - wide : THREE.MathUtils.clamp(at.x - wide / 2, 8, Math.max(clientWidth - wide - 8, 8))
    const lowest = Math.max(clientHeight - tall - 84, 8)
    const y = beside ? THREE.MathUtils.clamp(at.y - tall / 2, 8, lowest) : at.y + 26 < lowest ? at.y + 26 : Math.max(at.y - 26 - tall, 8)
    menu.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    list.style.transformOrigin = `${(at.x - x).toFixed(0)}px ${(at.y - y).toFixed(0)}px`
  }
  function placeButtons() {
    markRooms()
    if (!options.labelBox) return
    const { view = "outside", room } = shared.state
    const chosen = pointed ?? shared.state.item
    for (const { id, mark, view: where, shown } of solids) mark.visible = id === chosen && view === where && (!room || shared.indoors > 0.95) && shown()
    placeOwnButtons(options.labelBox)
    placeTags([...options.labelBox.querySelectorAll<HTMLElement>("[data-room]")])
    placeMenu(options.labelBox)
  }

  return { ...createPresence(stage), ...createZones(stage), ...createSights(stage), ...createHeat(stage), ...createTrail(stage), release: roomLight.dispose, lightRooms, spillLight, windowGlow, hover, pointAt, pickRoom, pickDevice, placeButtons, place, moveButton }
}

import * as THREE from "three"
import type { Festive } from "./building/festive-lights"
import type { Cut } from "./building/cut"
import type { DrivewayGate } from "./building/driveway-gate"
import type { Garages } from "./building/garages"
import type { Bins } from "./building/bins"
import type { Wicket } from "./building/wicket"
import type { Rooms } from "./building/rooms"
import { CHIMNEY, type Home } from "./building/home"
import type { Lamps } from "./building/lamps"
import { GLASS_DAY, GLASS_NIGHT, WINDOW_SKY, WINDOW_WARM, type Windows } from "./building/windows"
import { APARTMENT, ENTRY, GARAGE_DOORS, PASSAGE, POWER_ID, groundAt } from "./building/plan"
import { BASE_YAW, HOUSE_X, IDLE_W } from "./constants"
import type { Controls } from "./controls"
import type { Battery } from "./devices/battery"
import type { PowerBox } from "./devices/power-box"
import type { Cables } from "./devices/cables"
import type { Car } from "./devices/car"
import type { Defrost } from "./devices/defrost"
import type { DayBars } from "./devices/day-bars"
import { GLOW_IDLE, GLOW_LIVE, SIGNAL_NONE } from "./devices/effects"
import type { Gateway } from "./devices/gateway"
import type { Septic } from "./devices/septic"
import type { Vacuum } from "./devices/vacuum"
import type { Water } from "./devices/water"
import type { WeatherStation } from "./devices/weather-station"
import type { HeatPump } from "./devices/heat-pump"
import type { Inverter } from "./devices/inverter"
import type { Campfire } from "./resident/campfire"
import type { Chores } from "./resident/chores"
import { WORKERS, type HouseholdMoves } from "./resident/household"
import type { Person } from "./resident/person"
import type { Birds } from "./sky/birds"
import { CLOUD_STORM, DAWN, DUSK, FLASH, HAZY_SUN, SUN_COLOR, type Horizon } from "./sky/dusk-and-storm"
import { SMOKE_RATE, type Mist } from "./sky/mist"
import type { Fireworks } from "./sky/fireworks"
import { MOON_SIZE, type Moon } from "./sky/moon-and-stars"
import type { Heaven } from "./sky/heaven"
import { createWind } from "./sky/wind"
import type { Rainfall } from "./sky/rainfall"
import { CLOUD_GREY, CLOUD_WHITE, type Sun } from "./sky/sun-and-clouds"
import { DAY, NIGHT, type Stage } from "./stage"
import { createShadows } from "./shadows"
import { gateOf } from "./types"
import type { Timeline } from "./timeline"
import type { Lawn } from "./world/lawn"
import type { Leaves } from "./world/leaves"
import type { Plants } from "./world/plants"

const pop = (p: number) => p + Math.sin(p * Math.PI) * 0.18

const CLOUD_REACH = 6.2

const setScale = (o: THREE.Object3D, s: number) => {
  o.visible = s > 0.01
  if (o.visible) o.scale.setScalar(s)
}

const PORCH = new THREE.Color(0xffb84d)
const SKY_ONLY = new Set(["sun", "glow", "clouds", "rain", "snow", "fog", "thunder", "rainbow"])
const PAST_PACE = { people: 3, gates: 9 }
const GARAGE_SECONDS = 12

export type Animation = ReturnType<typeof createAnimation>
export function createAnimation(
  stage: Stage,
  parts: {
    lawn: Lawn; plants: Plants; windows: Windows; leaves: Leaves; home: Home; cut: Cut; rooms: Rooms; car: Car;
    heatPump: HeatPump; defrost: Defrost; septic: Septic; water: Water; weatherStation: WeatherStation; drivewayGate: DrivewayGate; garages: Garages; wicket: Wicket; bins: Bins; lamps: Lamps; festive: Festive; person: Person; household: HouseholdMoves; campfire: Campfire; birds: Birds;
    chores: Chores; mist: Mist; inverter: Inverter; gateway: Gateway; battery: Battery; powerBox: PowerBox; cables: Cables;
    dayBars: DayBars; vacuum: Vacuum; sun: Sun; rainfall: Rainfall; moon: Moon; horizon: Horizon; fireworks: Fireworks; timeline: Timeline; heaven: Heaven;
    controls: Controls
    residents: readonly THREE.Object3D[]
  },
) {
  const { shared, options, sunLight, moonLight, fitShadows, fill, scene, ambient, world, spread } = stage
  const { wind: grassClock, thinGrass } = parts.lawn
  const { wind, blow } = createWind()
  const { trees } = parts.plants
  const { windowMaterials } = parts.windows
  const { dropLeaves } = parts.leaves
  const { castInside, lightInterior, roomLight, trifles, showMirrors, burnHearth, door, passage, moveDoors, lightThrough, doorOpen, garageDoor, garageAt, moveGarageDoor, landHomePanels, panelSnow } = parts.home
  const { moveCut } = parts.cut
  const { lightRooms, spillLight, windowGlow, showPresence, showZones, showSights, showHeat, showTrail } = parts.rooms
  const { wallbox, wallboxLed, gone, moveCars } = parts.car
  const { heatPump, fan } = parts.heatPump
  const { defrost } = parts.defrost
  const { showWater } = parts.water
  const { warnSeptic } = parts.septic
  const { station, blowStation } = parts.weatherStation
  const { moveGarages, doorsLook, doorParts } = parts.garages
  const { moveDrivewayGate, gateParts, gatesLook } = parts.drivewayGate
  const { moveWicket, leaf, wicketAt } = parts.wicket
  const { moveBins, binsLook } = parts.bins
  const { lightYard } = parts.lamps
  const { twinkle } = parts.festive
  const { person, walkPose, wear } = parts.person
  const { household } = parts
  const { burn } = parts.campfire
  const { flyBirds } = parts.birds
  const { chores, resident } = parts.chores
  const { smoke, chimneySmoke, porch, porchGlow, spreadFog } = parts.mist
  const { fadeInverter, inverter, screen, statusLed, inverterGlow } = parts.inverter
  const { fadeGateway, led, waves } = parts.gateway
  const { fadeBattery, battery, bolt, chargeLevels } = parts.battery
  const { powerBox, fadePowerBox } = parts.powerBox
  const {
    travelled, powerFlow, plugCable, batteryCable, pvCables, homeCable, homeDrop, gridCable, gridDrop, waterPipe,
  } = parts.cables
  const { growDayBars } = parts.dayBars
  const { moveVacuum } = parts.vacuum
  const { sunGlow, sun, beyond, cloudMaterial, clouds } = parts.sun
  const { precipitate } = parts.rainfall
  const { moon, starMaterial, moonlight } = parts.moon
  const { lightning, horizonGlow, placeGlow, rainbow } = parts.horizon
  const { fire, boom } = parts.fireworks
  const { progress } = parts.timeline
  const { heaven } = parts
  const { view, inside, aimCamera: resizeHalos } = parts.controls

  const { keepShadows, disposeShadows } = createShadows(stage, [...parts.residents, door, passage, garageDoor, ...gateParts, ...doorParts, leaf])
  const garages = GARAGE_DOORS.map(({ button }) => ({ button, open: 0, fresh: true }))
  let lastTime = 0
  let before: typeof shared.state.past
  let cloudDrift = 0
  function apply(time: number) {
    const p = progress
    const dt = Math.min(Math.max(time - lastTime, 0), 0.1)
    const moving = spread.move(dt)
    const spreading = spread.look(view.zoom) || moving
    if (spreading) {
      resizeHalos()
      fitShadows()
    }
    blow(shared.state, dt)
    lastTime = time
    const { past } = shared.state
    const leap = past === "jump" || !!before !== !!past
    before = past
    const gateDt = past ? dt * PAST_PACE.gates : dt

    const { clamp, lerp, smoothstep } = THREE.MathUtils
    const cover = smoothstep(p.clouds, 0.35, 1)
    const skyIn = smoothstep(shared.intro, 0.74, 0.96)
    const arriving = !APARTMENT && household.anyoneHome()
    const open = arriving ? smoothstep(p.lit, 0.4, 0.54) - smoothstep(p.lit, 0.86, 1) : 0
    lightInterior(p.sun, shared.indoors)
    lightRooms(dt)
    moveVacuum(time, dt, inside.value)
    trifles.visible = shared.state.view === "ground" && inside.value > 0.2
    showMirrors(p.sun)
    burnHearth(time, clamp(chimneySmoke.age / 2, 0, 1) * smoothstep(inside.value, 0, 0.6))
    const outdoors = 1 - smoothstep(inside.value, 0, 0.6)

    const walked = clamp(p.lit / 0.72, 0, 1)
    person.visible = arriving && p.lit > 0 && walked < 1
    let doorway = APARTMENT ? 0 : household.moveHousehold(dt, leap)
    if (!APARTMENT && past && !leap) for (let i = 1; i < PAST_PACE.people; i++) doorway = household.moveHousehold(dt)
    if (person.visible) {
      const z = lerp(4.3, 0.2, walked)
      wear(resident.who = household.adultsInside()[0] ?? WORKERS[0]!.id)
      person.position.set(HOUSE_X, groundAt(HOUSE_X, z), z)
      person.rotation.y = Math.PI
      person.scale.setScalar(clamp(walked * 12, 0.01, 1))
      walkPose((4.3 - z) * 8.5, 1)
    }
    const ajar = APARTMENT ? 0 : Math.max(open, doorway, chores(dt))
    const doorsMoving = moveDoors(dt)
    roomLight.openDoors(lightThrough)
    door.rotation.y = -Math.max(ajar, doorOpen(ENTRY?.id ?? "")) * 1.75
    passage.rotation.y = Math.max(passage.rotation.y, doorOpen(PASSAGE?.id ?? "") * 1.5)
    burn(time, resident.fireHeat)
    twinkle(time, p.festive * lerp(1, 0.6, p.sun), 1 - smoothstep(p.sun, 0.3, 0.9))

    const daylight = smoothstep(p.sun, 0.6, 1)
    windowMaterials.forEach((m, i) => {
      const lamp = windowGlow(i) * (1 - daylight * 0.75)
      m.color.lerpColors(GLASS_NIGHT, GLASS_DAY, daylight)
      m.emissive.lerpColors(WINDOW_WARM, WINDOW_SKY, daylight)
      m.emissiveIntensity = lamp * 2.4 * (1 - shared.indoors) + daylight * lerp(0.75, 0.5, cover)
    })
    spillLight((1 - smoothstep(p.sun, 0.2, 0.7)) * (1 - p.fog * 0.4))
    const front = lightYard(clamp((p.lit - 0.76) / 0.2, 0, 1), p.sun, dt)
    const gale = smoothstep(wind.breeze, 3, 15)
    const blown = Math.min(wind.breeze, 12) * 0.25
    smoke.forEach((puff, i) => {
      const t = (time * SMOKE_RATE + i / smoke.length) % 1
      puff.visible = !!CHIMNEY && outdoors > 0.9 && t < chimneySmoke.age * SMOKE_RATE
      if (CHIMNEY) puff.position.set(
        CHIMNEY.x + wind.x * blown * t ** (2 - gale * 0.8) + Math.sin(t * 7 + i) * 0.06 * t,
        CHIMNEY.y + t * 1.35 * (1 - gale * 0.6),
        CHIMNEY.z + wind.z * blown * t ** (2 - gale * 0.8) + Math.cos(t * 5 + i * 2) * 0.06 * t,
      )
      puff.scale.setScalar(0.24 + t * 0.75)
      puff.material.opacity = smoothstep(t, 0, 0.08) * (1 - t) ** (1.4 + gale) * 0.6
    })
    porch.color.copy(front.color ?? PORCH)
    porch.intensity = front.level * THREE.MathUtils.lerp(3.5, 2, p.sun)
    porchGlow.material.opacity = front.level * THREE.MathUtils.lerp(0.22, 0.08, p.sun)

    fadeInverter(p.inverter)
    inverter.scale.setScalar(1 + Math.sin(p.inverter * Math.PI) * 0.18)
    screen.emissiveIntensity = p.inverter * 1.1
    statusLed.emissiveIntensity = p.inverter * 1.8
    const glowSeen = shared.state.room === POWER_ID ? 1 : 1 - shared.indoors
    inverterGlow.material.opacity = p.inverter * glowSeen * (0.42 + Math.sin(time * 3) * 0.08)

    fadeGateway(p.gateway)
    led.emissiveIntensity = p.gateway * (1.6 + Math.sin(time * 6) * 1.4)
    led.emissive.lerpColors(SIGNAL_NONE, GLOW_LIVE, p.connected)
    led.color.copy(led.emissive)
    waves.forEach((ring, i) => {
      ;(ring.material as THREE.MeshBasicMaterial).color.copy(led.emissive)
      const t = (time * 0.45 + i / 3) % 1
      ring.scale.setScalar(0.12 + t * 1.15)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = p.gateway * (1 - t) * 0.8
    })

    const { live } = shared.state
    const current = (key: keyof typeof travelled, watts: number | undefined): [number, number, boolean] =>
      live ? powerFlow(key, watts ?? 0, dt) : [1, time * 0.9, false]

    garages.forEach((garage, i) => {
      const gate = garage.button ? shared.state.gates?.[garage.button] : i ? undefined : gateOf(shared.state)
      const helped = i ? 0 : smoothstep(resident.garageOpen, 0, 1)
      if (!gate?.available) return void moveGarageDoor(i, Math.max(gate ? garage.open : 0, helped))
      const goal = gate.moving ? Number(gate.moving === "opening") : gate.level ?? Number(gate.on)
      const step = options.reducedMotion || garage.fresh || leap ? 1 : gateDt / GARAGE_SECONDS
      garage.open += clamp(goal - garage.open, -step, step)
      garage.fresh = false
      moveGarageDoor(i, Math.max(garage.open, helped))
    })
    moveDrivewayGate(time, gateDt, household.drivingBy, leap)
    moveGarages(gateDt, household.usingGarage, leap)
    moveWicket(past ? dt * PAST_PACE.people : dt, household.arrivingOnFoot(), leap)
    moveBins(dt)
    setScale(wallbox, pop(p.car))
    const carFlow = current("car", live?.car)
    wallboxLed.emissiveIntensity = p.car * (carFlow[0] ? 1.6 + Math.sin(time * 4) : 0.5)
    if (resident.connecting) carFlow[0] = 0
    plugCable(p.car > 0.98 && !!shared.state.carPlugged && !resident.connecting && household.parked("suv"), ...carFlow)

    setScale(station, pop(p.weatherStation))
    blowStation(wind, dt)

    setScale(heatPump, pop(p.heatPump))
    const heatPumpFlow = current("heatPump", live?.heatPump)
    fan.rotation.z -= dt * 9 * heatPumpFlow[0] * defrost(time, dt, outdoors)

    inverterGlow.material.color.lerpColors(GLOW_IDLE, GLOW_LIVE, p.connected)
    screen.emissiveIntensity += p.connected * (1 + Math.sin(time * 5)) * 0.25

    fadeBattery(p.battery)
    battery.scale.setScalar(1 + Math.sin(p.battery * Math.PI) * 0.12)
    if (live) battery.visible = p.battery > 0.01
    const [batteryAmount, ...batteryRest] = current("battery", live?.battery)
    batteryCable(p.battery > 0.2 && p.inverter > 0.5, smoothstep(p.battery, 0.3, 0.6) * batteryAmount, ...batteryRest)
    bolt.emissiveIntensity = p.battery * 1.5
    chargeLevels.forEach((level, i) => {
      if (live) {
        const full = clamp(live.soc / 20 - i, 0, 1)
        const filling = live.battery > IDLE_W && i === Math.min(Math.floor(live.soc / 20), 4)
        level.emissiveIntensity = p.battery * (filling ? 0.9 + Math.sin(time * 3) * 0.7 : full * 1.6)
        return
      }
      const on = clamp(p.battery * 8 - 3 - i, 0, 1)
      level.emissiveIntensity = on * (i === 4 ? 1.1 + Math.sin(time * 3) * 0.8 : 1.6)
    })

    landHomePanels(p.panels)
    const buried = p.panelSnow * smoothstep(p.panels, 0.9, 1)
    for (const snow of panelSnow) snow.visible = buried > 0.02
    for (const snow of panelSnow) snow.scale.y = Math.max(buried, 0.02)
    const [pvAmount, ...pvRest] = current("pv", live?.pv)
    for (const pvCable of pvCables) pvCable(p.panels > 0.7 && p.inverter > 0.5, smoothstep(p.panels, 0.8, 1) * pvAmount, ...pvRest)

    fadePowerBox(p.grid)
    if (live) powerBox.visible = p.grid > 0.01
    const [gridAmount, ...gridRest] = current("grid", live?.grid)
    for (const one of [gridCable, gridDrop]) one(p.grid > 0.3 && (one === gridCable || p.inverter > 0.5), smoothstep(p.grid, 0.4, 0.8) * gridAmount, ...gridRest)
    const [homeAmount, ...homeRest] = current("home", live?.load)
    for (const one of [homeCable, homeDrop]) one(p.grid > 0.3 && (one === homeCable || p.inverter > 0.5), smoothstep(p.grid, 0.4, 0.8) * homeAmount, ...homeRest)

    growDayBars(shared.state.dayBars, dt)

    const overcast = cover * p.sun
    const bodies = heaven.now
    const sunSize = 5.4 + Math.sin(time * 1.5) * 0.15
    sunGlow.scale.setScalar(sunSize)
    const moonUp = moonlight.strength * smoothstep(bodies.moon.altitude, 0, 12)
    const skyShown = skyIn * Math.max(outdoors, smoothstep(shared.indoors, 0.5, 1))
    moon.material.opacity = skyShown * smoothstep(bodies.moon.altitude, -3, 0.5) * (1 - cover * 0.35 - p.fog * 0.25) * lerp(1, 0.45 * moonlight.strength, p.sun)
    cloudMaterial.opacity = skyIn * outdoors * lerp(0.92, 0.97, p.sun)
    cloudMaterial.color.lerpColors(CLOUD_WHITE, CLOUD_GREY, Math.max(overcast * 0.6, p.rain))
    const dusk = bodies.sun.azimuth < 180 ? DAWN : DUSK
    const glow = p.glow * (1 - Math.max(cover * 0.75, p.fog * 0.6))
    const flash = lightning(time, p.thunder * skyIn)
    cloudMaterial.color.lerp(dusk.cloud, glow * 0.75).lerp(CLOUD_STORM, p.thunder * 0.8)
    const inner = lerp(0.015, 0.16, p.sun) * (1 - Math.max(p.rain, p.thunder) * 0.6)
    cloudMaterial.emissive.copy(cloudMaterial.color).multiplyScalar(inner).lerp(FLASH, Math.min(flash * 0.8, 1))
    horizonGlow.visible = glow > 0.01
    horizonGlow.material.color.copy(dusk.glow)
    horizonGlow.material.opacity = skyIn * glow * lerp(0.6, 0.2, smoothstep(Math.abs(heaven.aside(bodies.sun)), 70, 130))
    rainbow.visible = p.rainbow > 0.01
    rainbow.material.opacity = skyIn * p.rainbow * p.sun * 0.5
    sunGlow.material.color.setRGB(1, 1, 1).lerp(HAZY_SUN, overcast).lerp(dusk.sun, p.glow * 0.85)
    sunLight.color.copy(SUN_COLOR).lerp(dusk.light, glow * 0.85)
    cloudDrift += (wind.x * Math.cos(world.rotation.y) + wind.z * Math.sin(world.rotation.y)) * wind.breeze * dt * 0.02
    clouds.forEach(({ cloud, x, size }, i) => {
      const grown = clamp(p.clouds * clouds.length - i, 0, 1)
      cloud.visible = skyIn * outdoors > 0.01 && grown > 0.01
      const at = THREE.MathUtils.euclideanModulo(x + cloudDrift + CLOUD_REACH, CLOUD_REACH * 2) - CLOUD_REACH
      const seen = smoothstep(CLOUD_REACH - Math.abs(at), 0, 1.4)
      cloud.scale.setScalar(size * Math.max(grown * seen, 0.01))
      cloud.position.x = at + Math.sin(time * 0.18 + i * 2) * 0.2
    })
    starMaterial.opacity = (1 - p.sun) * (1 - Math.max(cover, p.fog) * 0.85) * (0.75 + Math.sin(time * 2) * 0.15)
    sunGlow.material.opacity = skyShown * smoothstep(bodies.sun.altitude, -3.5, 0) * (1 - overcast * 0.25 - p.fog * 0.25)
    heaven.aim(sunLight, bodies.sun, 4 * smoothstep(bodies.sun.altitude, -1, 7) * (1 - overcast * 0.5) * (1 - p.fog * 0.4))
    heaven.aim(moonLight, bodies.moon, 2.3 * moonUp ** 0.6 * (1 - smoothstep(p.sun, 0, 0.6)) * (1 - cover * 0.4) * (1 - p.fog * 0.3))
    fire(dt, skyIn * (1 - smoothstep(p.sun, 0, 0.3)))
    const starlight = (1 - p.sun) * (1 - moonUp)
    fill.intensity = lerp(0.15, 0.3, p.sun) + starlight * 0.2 + overcast * 0.12 + flash * 1.4 + boom.strength * 0.9
    fill.color.lerpColors(NIGHT.fill, DAY.fill, p.sun).lerp(dusk.light, glow * 0.6).lerp(FLASH, Math.min(1, flash)).lerp(boom.color, boom.strength * 0.7)
    scene.environmentIntensity = lerp(0.12, 0.2, p.sun)
    ambient.color.lerpColors(NIGHT.sky, DAY.sky, p.sun).lerp(dusk.sky, glow * 0.6)
    ambient.intensity = lerp(0.24, 0.38, p.sun) + starlight * 0.16 + overcast * 0.18 - p.thunder * 0.08 + flash * 0.9

    grassClock.value = wind.clock
    dropLeaves(wind)
    flyBirds(time, dt, p.sun > 0.5 && p.rain < 0.15)
    const [cos, sin] = [Math.cos(world.rotation.y), Math.sin(world.rotation.y)]
    const lean = wind.breeze * 0.018
    precipitate(wind.clock, p.rain * skyIn * outdoors, p.snow * skyIn * outdoors, (wind.x * cos + wind.z * sin) * lean, (wind.z * cos - wind.x * sin) * lean)
    spreadFog(wind, p.fog * skyIn * outdoors, p.sun)
    trees.forEach((tree, i) => {
      const lean = wind.breeze * 0.004 + Math.sin(time * 1.1 + i) * (0.013 + wind.breeze * 0.003)
      tree.rotation.x = wind.z * lean
      tree.rotation.z = -wind.x * lean
    })
    world.position.y = Math.sin(shared.sway * 0.8) * 0.07 * shared.swing
    world.rotation.y = BASE_YAW + shared.yaw + Math.sin(shared.sway * 0.25) * 0.22 * shared.swing / Math.max(view.zoom, 1) * outdoors
    const [middleX, middleZ] = spread.centre()
    const [turnSin, turnCos, size] = [Math.sin(world.rotation.y), Math.cos(world.rotation.y), world.scale.x]
    world.position.x = -(turnSin * middleZ + turnCos * middleX) * size
    world.position.z = -(turnCos * middleZ - turnSin * middleX) * size
    const cutting = moveCut(dt)
    showPresence(time, dt)
    showZones(time, dt)
    showSights(time, dt)
    showHeat(dt)
    showTrail(dt)
    warnSeptic(time, dt)
    showWater(time, dt)
    const { water } = shared.state
    const [waterAmount, ...waterRest] = powerFlow("water", water?.flowing ? 2500 : 0, dt)
    waterPipe(!!water, waterAmount, ...waterRest)
    moveCars()
    world.updateMatrixWorld()
    heaven.follow()
    const sunX = heaven.place(sun, bodies.sun, { left: beyond("left", sunSize), right: beyond("right", sunSize) })
    heaven.place(moon, bodies.moon, { left: beyond("left", MOON_SIZE), right: beyond("right", MOON_SIZE) })
    placeGlow(clamp(sunX, -8, 8))
    roomLight.follow()
    thinGrass(shared.indoors)
    castInside(shared.state.view !== undefined && shared.state.view !== "outside" || cutting || shared.indoors > 0)
    keepShadows(dt, {
      force: shared.intro < 1 || cutting || doorsMoving || spreading,
      busy: !APARTMENT && (shared.doing !== null || person.visible || household.members.some(({ rig }) => rig.person.visible)),
      moving: door.rotation.y + passage.rotation.y * 10 + garageAt() * 100 + gatesLook() * 1000 + doorsLook() * 100_000 + wicketAt() * 10_000,
      still: Object.entries(p).reduce((sum, [key, one], i) => (SKY_ONLY.has(key) ? sum : sum + one * (i + 1)), (shared.state.car ? 0.5 : 0) + gone.sedan * 100 + gone.suv * 1000 + binsLook()),
    })
  }

  return { apply, disposeShadows }
}

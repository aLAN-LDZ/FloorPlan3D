import * as THREE from "three"
import type { Home } from "../building/home"
import { GROUNDS, HOUSE, LAND, groundAt } from "../building/plan"
import { BUSHES, CAR_SIZE, DRIVE_START, HOUSE_X, WALLBOX, WIDER } from "../constants"
import type { Car } from "../devices/car"
import { besidePort, CARS, freeRoute, localTo, REARRANGED, walkTo } from "../devices/ways"
import { clearOf } from "../house/paving"
import type { Stage } from "../stage"
import type { Timeline } from "../timeline"
import type { Chore } from "../types"
import type { Lawn } from "../world/lawn"
import type { SeasonLook } from "../world/season"
import { FIRE, FIRE_SEAT, type Campfire } from "./campfire"
import type { CarCable } from "./car-cable"
import type { Dog } from "./dog"
import { along, between, planOuting, progressOf, there, turnTo, type Outing, type Spot, type Stop } from "./moves"
import { WORKERS, type HouseholdMoves } from "./household"
import type { Mowing } from "./mowing"
import type { Person } from "./person"
import { LEAF_PILE, SWEEPS, type Raking } from "./raking"
import { DRIVE_END, DRIVE_X, LANES, PARKED, PLOWABLE, SHOVELABLE, STORED, TOSS_SECONDS, covered, type SnowClearing } from "./snow-clearing"
import { DRESS_STEP, HEAVE_SECONDS, PACK_SECONDS, SNOWMAN, type Snowman } from "./snowman"
import type { Sparkler } from "./sparkler"
import type { Umbrella } from "./umbrella"
import { LASTS, type YardMemory } from "./yard"

const SHRUB: Spot = [-1.42, 3.6]
const WATERED = BUSHES.some(([x, z]) => x === SHRUB[0] && z === SHRUB[1])
const OWN_DRIVE = GROUNDS.own.drive
const FARTHER = DRIVE_START - 0.74
const DOG_WAITS: Spot = [1.2, 3.1]
const DOG_BY_FIRE: Spot = [4.72 + WIDER, 0.75]
const THROWS: Spot[] = [[2.3, 2.9], [1.9, 4.1], [2, 2.85]]
const THROW_SECONDS = 5
const WATER_SECONDS = 7
const FIRE_SECONDS = 45
const CHEER_SECONDS = 30
const PLAY_SECONDS = 1 + THROWS.length * THROW_SECONDS + 1

const DOOR_SECONDS = 0.8
const GARAGE_SECONDS = 3
const GRAB_SECONDS = 1.3
const PLUG_SECONDS = 1.8

const LEAP_SECONDS = 6.2
const SHAKE_SECONDS = 3.6
const DOG_BY_LEAVES: Spot = [0.2, 3.1]
const besideSnowman = (away: number): Spot => [SNOWMAN[0] - away * 0.2, SNOWMAN[1] + away * 0.98]

const DOOR: Spot = [HOUSE_X, 0.2]
const PASSAGE_Z = 0.05
const INDOORS: Spot = [-0.85, PASSAGE_Z]
const AROUND: Spot[] = [[HOUSE_X, 3.25], [4.55 + WIDER, 3.25], [4.6 + WIDER, -0.2]]

const besidePath = (): Spot => [0.2, -0.2]

export type Chores = ReturnType<typeof createChores>
export function createChores(
  stage: Stage,
  parts: {
    yard: YardMemory; season: SeasonLook; lawn: Lawn; home: Home; household: HouseholdMoves; person: Person; dog: Dog; campfire: Campfire;
    snowClearing: SnowClearing; mowing: Mowing; umbrella: Umbrella; snowman: Snowman; raking: Raking;
    car: Car; carCable: CarCable; sparkler: Sparkler; timeline: Timeline
  },
) {
  const { shared, options, world } = stage
  const { ageOf, doneAt, lasts } = parts.yard
  const { winter, snowy, season } = parts.season
  const { mowRoute, regrown, mown } = parts.lawn
  const { passage } = parts.home
  const { arms, torso, person, walkPose, legs, wear } = parts.person
  const { household } = parts
  const { kid } = household
  const { canInHand, canOnGround, ball, water, dog, dogLegs, dogHead, tail } = parts.dog
  const { stick, campfire } = parts.campfire
  const { TOSSES, shovel, swing, clods, covers, laySnow, blower, plume, plowDrive, clearPath } = parts.snowClearing
  const { clippings, mower, mowLawn } = parts.mowing
  const { umbrella, holdUmbrella } = parts.umbrella
  const { outfit, showSnowman, snowmanDone, buildSnowman } = parts.snowman
  const { rake, layLeaves, lyingLeaves, heap, rakeAt, rakeLeaves } = parts.raking
  const { looseCable, carryCable } = parts.carCable
  const { plug } = parts.car
  const { sparkler, sparkle } = parts.sparkler
  const { progress } = parts.timeline

  const resident = {
    wanted: null as Chore | null,
    connecting: false,
    who: WORKERS[0]!.id,
    fireHeat: 0,
    garageOpen: 0,
  }
  function toPlug(): Stop[] {
    const [box, port]: [Spot, Spot] = [[WALLBOX.x, WALLBOX.z + 0.45], besidePort([plug.x, plug.z], 0.33)]
    return [
      ...there(DOOR, ...walkTo(box).slice(0, -1)), { at: box, doing: "grab", seconds: GRAB_SECONDS },
      ...there(...walkTo(port, box).slice(1, -1)), { at: port, doing: "plug", seconds: PLUG_SECONDS }, ...there(...walkTo(port).reverse().slice(1), DOOR),
    ]
  }
  const outings: Record<Chore, Outing> = {
    water: planOuting([
      ...there(DOOR, [HOUSE_X, 3.1]), { at: [-0.95, 3.4], doing: "water", seconds: WATER_SECONDS }, ...there([HOUSE_X, 3.1], DOOR),
    ], besidePath),
    play: planOuting([
      ...there(DOOR, [HOUSE_X, 3], [-0.3, 3.25]), { at: [0.6, 3.4], doing: "play", seconds: PLAY_SECONDS },
      ...there([-0.3, 3.25], [HOUSE_X, 3], DOOR),
    ], besidePath),
    shovel: planOuting([
      ...there(DOOR, [LANES[0], 2.44]),
      ...TOSSES.slice(0, TOSSES.length / 2).map((at): Stop => ({ at, doing: "toss", seconds: TOSS_SECONDS })),
      ...there([HOUSE_X, 6.95], [LANES[1], 7]),
      ...TOSSES.slice(TOSSES.length / 2).map((at): Stop => ({ at, doing: "toss", seconds: TOSS_SECONDS })),
      ...there(DOOR),
    ], null, 0.5),
    plow: planOuting([
      ...there(INDOORS, [PARKED[0], PASSAGE_Z]), { at: PARKED, doing: "hitch", seconds: 0.9 }, ...there([PARKED[0], 1.7 + FARTHER], [DRIVE_X[0]!, 2.1 + FARTHER]),
      ...there(
        [DRIVE_X[0]!, DRIVE_END[0]!], [DRIVE_X[1]!, DRIVE_END[1]!], [DRIVE_X[1]!, 4 + FARTHER], [DRIVE_X[2]!, 4 + FARTHER], [DRIVE_X[2]!, DRIVE_END[2]!], [DRIVE_X[3]!, DRIVE_END[3]!], [DRIVE_X[3]!, 4 + FARTHER],
      ),
      ...there([OWN_DRIVE ? DRIVE_X[2]! : -2.7, 4.5 + FARTHER], [PARKED[0], 4.3 + FARTHER], [PARKED[0], 1.9 + FARTHER]), { at: PARKED, doing: "hitch", seconds: 0.9 }, ...there([PARKED[0], PASSAGE_Z], INDOORS),
    ], null, 0.75),
    snowman: planOuting([
      ...there(DOOR, [HOUSE_X, 3.25]), { at: [2.6, 3.3], doing: "pack", seconds: PACK_SECONDS },
      ...there([6.7 + WIDER, 2.4], [7.3 + WIDER, 0.6], besideSnowman(2)), { at: besideSnowman(0.47), doing: "place", seconds: 0.6 },
      ...([[7.2 + WIDER, 1.2], [7 + WIDER, 1.6]] as Spot[]).flatMap((at): Stop[] => [
        { at, doing: "pack", seconds: PACK_SECONDS }, ...there(besideSnowman(2)),
        { at: besideSnowman(0.9), doing: "heave", seconds: HEAVE_SECONDS }, { at: besideSnowman(0.47), doing: "place", seconds: HEAVE_SECONDS },
      ]),
      { at: besideSnowman(0.45), doing: "dress", seconds: DRESS_STEP * outfit.length + 1 },
      ...there([7.3 + WIDER, 0.6], [6.7 + WIDER, 2.4], [4.55 + WIDER, 3.25], [HOUSE_X, 3.25], DOOR),
    ], null, 0.75),
    mow: planOuting([
      ...there(INDOORS, [PARKED[0], PASSAGE_Z]), { at: PARKED, doing: "hitch", seconds: 0.9 },
      ...(OWN_DRIVE ? there([PARKED[0], 1.7 + FARTHER], [PARKED[0], 3.7 + FARTHER]) : there([PARKED[0], 1.7], [PARKED[0], 3.7], [-2.2, 4.68], [-0.68, 4.66], [-0.5, 3.25])),
      ...there(...mowRoute, ...(OWN_DRIVE ? [] : [[-4.95, 4.4] as Spot]), [PARKED[0], 3.9 + FARTHER], [PARKED[0], 1.9 + FARTHER]),
      { at: PARKED, doing: "hitch", seconds: 0.9 }, ...there([PARKED[0], PASSAGE_Z], INDOORS),
    ], null, 1.2),
    rain: planOuting([
      ...there(DOOR, [HOUSE_X, 3.25], [0.4, 3.4]), { at: [2.2, 3.4], doing: "shake", seconds: SHAKE_SECONDS },
      ...there([0.4, 3.35], [HOUSE_X, 3.2], DOOR),
    ], besidePath, 0.75),
    rake: planOuting([
      ...there(DOOR, [HOUSE_X, 3.05], [-0.2, 3.35]),
      ...there(...SWEEPS[0]!, [0.1, 4.9], ...SWEEPS[1]!, [2.1, 4.4], ...SWEEPS[2]!, [2.2, 3], ...SWEEPS[3]!),
      { at: [0.6, 2.95], doing: "leap", seconds: LEAP_SECONDS }, ...there([0.1, 3.35], [-0.3, 3.2], [HOUSE_X, 3], DOOR),
    ], besidePath, 0.65),
    fire: planOuting([
      ...there(DOOR, ...AROUND), { at: FIRE_SEAT, doing: "fire", seconds: FIRE_SECONDS }, ...there(...[...AROUND].reverse(), DOOR),
    ], (x) => [-0.2 + 0.4 * THREE.MathUtils.smoothstep(x, 0, 3), 0.2]),
    sparkler: planOuting([
      ...there(DOOR, [HOUSE_X, 3.25]), { at: [0.35, 3.45], doing: "cheer", seconds: CHEER_SECONDS }, ...there([HOUSE_X, 3.25], DOOR),
    ], null),
    plug: planOuting(freeRoute("suv") && REARRANGED ? toPlug() : [
      ...there(DOOR, [HOUSE_X, 2.45], OWN_DRIVE ? [WALLBOX.x, 2.45] : [-1.45, 2.45]), { at: OWN_DRIVE ? [WALLBOX.x, WALLBOX.z + 0.45] : [-1.5, 1.2], doing: "grab", seconds: GRAB_SECONDS },
      { at: [plug.x + 0.33, plug.z + 0.02], doing: "plug", seconds: PLUG_SECONDS }, ...there(OWN_DRIVE ? [WALLBOX.x, 2.45] : [-1.45, 2.45], [HOUSE_X, 2.45], DOOR),
    ], null),
  }
  const free = (route: Outing) => Array.from({ length: Math.ceil(route.length / 0.15) }, (_, i) => along(route, i * 0.15)).every(([x, z]) => (Object.keys(CARS) as (keyof typeof CARS)[]).every((key) => { const [a, b] = localTo(key, x, z); return Math.abs(a) > CAR_SIZE[0] / 2 + 0.1 || Math.abs(b) > CAR_SIZE[1] / 2 + 0.1 }))
  const walkable = (route: Outing) => !GROUNDS.garages.length || Array.from({ length: Math.ceil(route.length / 0.2) }, (_, i) => along(route, i * 0.2)).every(([x, z]) => clearOf(GROUNDS.garages, x, z, 0.05))
  const possible = Object.fromEntries((Object.keys(outings) as Chore[]).map((chore) => [chore, (["plow", "plug"].includes(chore) || walkable(outings[chore])) && (!(OWN_DRIVE || HOUSE.outside.path) || ["plug", "plow", "mow"].includes(chore) || free(outings[chore]))])) as Record<Chore, boolean>

  const onLand = Object.fromEntries((Object.keys(outings) as Chore[]).map((chore) => [chore, !LAND || Array.from({ length: Math.ceil(outings[chore].length / 0.3) }, (_, i) => along(outings[chore], i * 0.3)).every(([x, z]) => LAND!.within(x, z, 0.35))])) as Record<Chore, boolean>

  let lastChore: Chore | null = null

  let outingTime = 0

  let untilOuting = 5
  let dogPhase = 0

  function chores(dt: number): number {
    const { clamp, smoothstep, lerp } = THREE.MathUtils
    const p = progress
    canInHand.visible = stick.visible = shovel.visible = rake.visible = umbrella.visible = looseCable.visible = sparkler.visible = false
    canOnGround.visible = !winter
    arms.forEach(({ shoulder }, i) => { shoulder.rotation.set(0, 0, i ? 0.1 : -0.1) })
    torso.rotation.set(0, 0, 0)
    swing.rotation.y = 0
    const burning = shared.doing === "fire" && progressOf(outings.fire, outingTime).doing === "fire"
    resident.fireHeat = clamp(resident.fireHeat + (burning ? dt / 2.5 : -dt / 6), 0, 1)
    ball.visible = false
    water.forEach((drop) => { drop.visible = false })
    clods.forEach((clod) => { clod.visible = false })
    if (snowy && p.snow > 0.1) {
      for (const cover of covers) {
        if (cover.chore === shared.doing) continue
        if (Math.max(...cover.left) < 1) {
          cover.left.fill(1)
          cover.depth = 0
        }
        cover.depth = Math.min(1, cover.depth + dt * p.snow / 240)
      }
    }
    laySnow()
    clippings.forEach((one) => { one.visible = false })
    regrown.value = Math.min(ageOf("mow"), 1)
    mower.visible = STORED && season === "summer"
    mower.position.set(PARKED[0], 0.05, PARKED[1])
    mower.rotation.y = 0
    blower.visible = STORED && winter
    blower.position.set(PARKED[0], 0.05, PARKED[1])
    blower.rotation.y = 0
    plume.forEach((flake) => { flake.visible = false })
    resident.garageOpen = Math.max(0, resident.garageOpen - dt / GARAGE_SECONDS)
    passage.rotation.y = 0
    showSnowman()
    layLeaves()

    const home = p.lit > 0.99
    const day = p.sun > 0.95
    const allowed: Record<Chore, boolean> = {
      water: day && !winter && WATERED,
      play: day && household.kidInside(),
      shovel: day && snowy && SHOVELABLE,
      plow: day && snowy && PLOWABLE,
      snowman: day && snowy,
      rake: day && !!lyingLeaves,
      mow: STORED && day && season === "summer" && !shared.state.waste?.length,
      rain: day && ((p.rain > 0.3 && p.thunder < 0.1) || shared.doing === "rain"),
      fire: !!campfire && p.sun < 0.05,
      plug: p.car > 0.98 && household.parked("suv"),
      sparkler: !!shared.state.fireworks && p.sun < 0.05,
    }
    const inside = household.adultsInside()
    const suits = (chore: Chore) => !shared.state.past && home && allowed[chore] && possible[chore] && (onLand[chore] || !stage.spread.wide()) && (shared.doing ? inside.includes(resident.who) : inside.length > 0 && !household.active())
    const expired = (chore: keyof typeof LASTS) => !!doneAt[chore] && !lasts(chore)
    if (shared.doing && !suits(shared.doing)) {
      shared.doing = null
      person.visible = dog.visible = false
      if (home) kid.person.visible = false
    }
    if (resident.wanted && (!household.anyoneHome() || (!STORED && ["plow", "mow"].includes(resident.wanted)))) resident.wanted = null
    resident.connecting = resident.wanted === "plug" || shared.doing === "plug"
    if (!shared.doing) {
      dog.visible = false
      if (resident.wanted) {
        if (!suits(resident.wanted)) return 0
        shared.doing = resident.wanted
        resident.wanted = null
      } else {
        const buried = covers.find((cover) => covered(cover) && suits(cover.chore))
        const options = (["water", "play", "fire", "sparkler"] as const).filter(suits)
        const fresh = options.filter((chore) => chore !== lastChore)
        const midnight = shared.state.fireworks?.strength === 1 && suits("sparkler")
        const pool: Chore[] = midnight ? ["sparkler"] : suits("rain") ? ["rain"] : buried ? [buried.chore] : suits("snowman") && (!snowmanDone.balls || expired("snowman")) ? ["snowman"] : suits("rake") && (!heap.raked || expired("rake")) ? ["rake"] : suits("mow") && !lasts("mow") ? ["mow"] : fresh.length ? fresh : options
        untilOuting -= pool.length && (p.rain < 0.15 || suits("rain")) && p.snow < 0.75 ? dt : 0
        if (!pool.length || untilOuting > 0) return 0
        shared.doing = pool[Math.floor(Math.random() * pool.length)]!
      }
      lastChore = shared.doing
      doneAt[shared.doing] = Date.now()
      options.onChore?.(shared.doing)
      resident.who = shared.doing === "plug" && inside.includes(household.driverOf("suv") ?? "") ? household.driverOf("suv")! : inside[Math.floor(Math.random() * inside.length)]!
      wear(resident.who)
      if (shared.doing === "snowman") snowmanDone.balls = snowmanDone.outfit = 0
      if (shared.doing === "mow") mown.value = 0
      if (shared.doing === "rake") {
        heap.raked = heap.moved = true
        heap.burst = 0
        rakeAt.fill(9)
      }
      outingTime = -DOOR_SECONDS
      person.rotation.y = dog.rotation.y = 0
      person.scale.setScalar(1)
      for (const one of [dog, kid.person]) one.position.set(HOUSE_X + 0.2, groundAt(HOUSE_X, 0.4), 0.4)
      kid.person.rotation.y = 0
      kid.person.scale.setScalar(1)
    }
    outingTime += dt
    const route = outings[shared.doing]
    const t = outingTime
    if (t > route.seconds + DOOR_SECONDS) {
      untilOuting = shared.doing === "rain" ? 40 : shared.doing !== "fire" ? 16 : winter ? 60 : 30
      shared.doing = null
      resident.connecting = false
      dog.visible = person.visible = kid.person.visible = false
      return 0
    }

    const { distance, doing, since } = progressOf(route, t)
    const [x, z] = along(route, distance)
    person.visible = distance > 0.05 && distance < route.length - 0.05
    person.position.set(x, groundAt(x, z), z)
    const [aheadX, aheadZ] = along(route, distance + 0.05)
    walkPose(distance * 8.5, doing ? 0 : 1)
    const arm = arms[1]!
    const fromGarage = shared.doing === "plow" || shared.doing === "mow"
    const parked = route.stops.map((stop) => stop.doing).lastIndexOf("hitch")
    const reversing = fromGarage && distance > route.lengths[parked - 2]! && distance < route.lengths[parked]!

    if (doing === "water") {
      turnTo(person, Math.atan2(SHRUB[0] - x, SHRUB[1] - z), dt)
      const raised = smoothstep(since, 0.6, 1.2) * (1 - smoothstep(since, WATER_SECONDS - 0.9, WATER_SECONDS - 0.3))
      arm.shoulder.rotation.x = lerp(arm.shoulder.rotation.x, -0.9, raised)
      arm.elbow.rotation.x = lerp(arm.elbow.rotation.x, -0.5, raised)
      canInHand.visible = since > 0.6 && since < WATER_SECONDS - 0.3
      canOnGround.visible = !canInHand.visible
      const facing = person.rotation.y
      water.forEach((drop, i) => {
        drop.visible = raised > 0.95
        if (!drop.visible) return
        const fall = (since * 1.7 + i / water.length) % 1
        const reach = 0.44 + fall * 0.2
        const spread = ((i % 4) - 1.5) * 0.02 * (0.4 + fall) + 0.1
        drop.position.set(
          x + Math.sin(facing) * reach + Math.cos(facing) * spread,
          0.66 - fall * fall * 0.38,
          z + Math.cos(facing) * reach - Math.sin(facing) * spread,
        )
      })
    } else if (doing === "play") {
      turnTo(person, Math.atan2(DOG_WAITS[0] - x, DOG_WAITS[1] - z), dt)
    } else if (doing === "fire") {
      turnTo(person, Math.atan2(FIRE[0] - x, FIRE[1] - z), dt)
      const seated = smoothstep(since, 0.4, 1.2) * (1 - smoothstep(since, FIRE_SECONDS - 1.2, FIRE_SECONDS - 0.4))
      person.position.y -= 0.23 * seated
      legs.forEach(({ hip, knee }) => {
        hip.rotation.x = -1.45 * seated
        knee.rotation.x = 1.4 * seated
      })
      stick.visible = seated > 0.95
      stick.rotation.set(1.05 + Math.sin(since * 0.9) * 0.05, 0, since * 0.6)
      arm.shoulder.rotation.x = -0.55 * seated
      arm.elbow.rotation.x = lerp(-0.08, -0.6, seated)
      arms[0]!.shoulder.rotation.x = -0.6 * seated
      arms[0]!.elbow.rotation.x = lerp(-0.08, -0.7, seated)
    } else if (doing === "cheer") {
      const waving = smoothstep(since, 9, 10) * (1 - smoothstep(since, 21, 22))
      turnTo(person, waving > 0.5 ? 0.45 - world.rotation.y : Math.PI + 0.9, dt)
      const lit = smoothstep(since, 0.6, 1.6) * (1 - smoothstep(since, CHEER_SECONDS - 1.4, CHEER_SECONDS - 0.5))
      torso.rotation.x = -0.1 * lit * (1 - waving)
      arm.shoulder.rotation.x = lerp(arm.shoulder.rotation.x, -2.3, lit)
      arm.shoulder.rotation.z = 0.1 + lit * (0.35 + Math.sin(since * 4.2) * 0.3)
      arm.elbow.rotation.x = lerp(arm.elbow.rotation.x, -0.35 + Math.cos(since * 4.2) * 0.15, lit)
      const other = arms[0]!
      other.shoulder.rotation.x = lerp(other.shoulder.rotation.x, -2.5, waving)
      other.shoulder.rotation.z = -0.1 - waving * (0.35 + Math.sin(since * 7) * 0.25)
      sparkler.visible = since > 0.5 && since < CHEER_SECONDS - 0.4
      sparkle(since, lit)
    } else if (doing === "grab") {
      turnTo(person, Math.atan2(WALLBOX.x - x, WALLBOX.z - z), dt)
      arm.shoulder.rotation.x = -1.35 * smoothstep(since, 0.1, 0.6)
    } else if (doing === "plug") {
      turnTo(person, Math.atan2(plug.x - x, plug.z - z), dt)
      const reach = smoothstep(since, 0.2, 0.8) * (1 - smoothstep(since, PLUG_SECONDS - 0.5, PLUG_SECONDS))
      arm.shoulder.rotation.x = lerp(-0.6, -0.85, reach)
      arm.elbow.rotation.x = lerp(-0.4, -0.1, reach)
      if (since > 1) resident.connecting = false
    } else if (person.visible && !reversing) {
      turnTo(person, Math.atan2(aheadX - x, aheadZ - z), dt)
    }

    if (fromGarage) {
      if (reversing) {
        walkPose(-distance * 8.5, 1)
        turnTo(person, 0, dt)
      }
      if (shared.doing === "plow") plowDrive(route, distance, z, dt)
      else mowLawn(route, distance)
      const [out, back] = [route.pauses[0]!.at + 3, route.pauses.at(-1)!.at]
      const needed = distance < out || (distance > back - 2.2 - route.speed * GARAGE_SECONDS && distance < back + 0.2)
      if (needed) resident.garageOpen = Math.min(1, resident.garageOpen + 2 * dt / GARAGE_SECONDS)
      const near = Math.max(1 - smoothstep(distance, 0.9, 1.5), smoothstep(distance, route.length - 1.5, route.length - 0.9))
      passage.rotation.y = near * 1.5
      dog.visible = false
      return 0
    }
    if (shared.doing === "rain") {
      if (doing === "shake") turnTo(person, Math.atan2(dog.position.x - x, dog.position.z - z), dt)
      holdUmbrella(smoothstep(distance, 1.3, 1.8) * (1 - smoothstep(distance, route.length - 1.8, route.length - 1.3)))
    }
    if (shared.doing === "rake") {
      if (doing === "leap") turnTo(person, Math.atan2(LEAF_PILE[0] - x, LEAF_PILE[1] - z), dt)
      rakeLeaves(route, distance, x, z)
    }
    if (shared.doing === "snowman") buildSnowman(route, distance, doing, since, dt)
    if (shared.doing === "shovel") clearPath(route, distance, doing === "toss" ? since : null, z, dt)
    if (shared.doing === "plug") {
      const plugAt = route.pauses[1]!
      const carrying = doing === "grab" ? since > 0.7 : distance > route.pauses[0]!.at && distance < plugAt.at
      if (carrying && !doing) {
        arm.shoulder.rotation.x = -0.6
        arm.elbow.rotation.x = -0.4
      }
      if (carrying || (doing === "plug" && resident.connecting)) carryCable()
      if (distance > plugAt.at) resident.connecting = false
    }

    const leaving = smoothstep(t, -DOOR_SECONDS, 0) * (1 - smoothstep(distance, 1.1, 1.7))
    const returning = smoothstep(distance, route.length - 1.8, route.length - 1.1) * (1 - smoothstep(t, route.seconds, route.seconds + DOOR_SECONDS))
    const doorOpen = Math.max(leaving, returning)
    if (!route.dogBeside) {
      dog.visible = false
      return doorOpen
    }

    const withKid = shared.doing === "play"
    const mate = withKid ? kid.person : dog
    let carrying = false
    const [behindX, behindZ] = along(route, distance - 0.4)
    const [sideX, sideZ] = route.dogBeside(behindX)
    const beside: Spot = [behindX + sideX, behindZ + sideZ]
    let spot: readonly [number, number] = beside
    let sitting = doing === "water" ? smoothstep(since, 0.5, 1) * (1 - smoothstep(since, WATER_SECONDS - 0.5, WATER_SECONDS)) : 0
    let lying = 0
    if (doing === "fire") {
      const moved = smoothstep(since, 0.3, 1.6) * (1 - smoothstep(since, FIRE_SECONDS - 1.6, FIRE_SECONDS - 0.2))
      spot = between(beside, DOG_BY_FIRE, moved)
      lying = smoothstep(since, 2.4, 3.2) * (1 - smoothstep(since, FIRE_SECONDS - 2.8, FIRE_SECONDS - 2))
    }
    if (doing === "play") {
      const round = since - 1
      const index = Math.floor(round / THROW_SECONDS)
      const target = THROWS[index]
      if (round < 0 || !target) {
        const moved = round < 0 ? smoothstep(since, 0, 1) : 1 - smoothstep(since, PLAY_SECONDS - 1, PLAY_SECONDS)
        const [mx, mz] = between(beside, DOG_WAITS, moved)
        spot = [mx, mz - Math.sin(moved * Math.PI) * 0.3]
      } else {
        const s = round - index * THROW_SECONDS
        const reach = withKid ? 0.17 : 0.27
        const swing = smoothstep(s, 0, 0.45) - 1.75 * smoothstep(s, 0.45, 0.65) + 0.75 * smoothstep(s, 0.9, 1.4)
        arm.shoulder.rotation.x = swing * 1.1
        arm.elbow.rotation.x = -0.5
        const run = smoothstep(s, 0.75, 2.1) - smoothstep(s, 2.3, 3.9)
        spot = between(DOG_WAITS, target, run)
        sitting = 1 - smoothstep(s, 0.5, 0.75) + smoothstep(s, 4, 4.3)
        ball.visible = true
        const facing = person.rotation.y
        const hand = [x + Math.sin(facing) * 0.15 + Math.cos(facing) * 0.12, z + Math.cos(facing) * 0.15 - Math.sin(facing) * 0.12] as const
        const flight = clamp((s - 0.6) / 0.95, 0, 1)
        const nose = [spot[0] + Math.sin(mate.rotation.y) * reach, spot[1] + Math.cos(mate.rotation.y) * reach] as const
        if (s < 2.15) {
          const [bx, bz] = between(hand, target, flight)
          ball.position.set(bx, lerp(0.7, 0.12, flight) + Math.sin(flight * Math.PI) * 0.65, bz)
        } else if (s < 4.15) {
          carrying = true
          ball.position.set(nose[0], 0.35, nose[1])
        }
        else {
          const given = smoothstep(s, 4.15, 4.6)
          const [bx, bz] = between(nose, hand, given)
          ball.position.set(bx, lerp(0.35, 0.6, given), bz)
        }
      }
    }
    let hop = 0
    let roll = 0
    if (shared.doing === "rake") {
      const leapAt = route.pauses[0]!.at
      const arrive = route.lengths[2]!
      if (doing === "leap") {
        const jump = smoothstep(since, 0.7, 1.5)
        const back = smoothstep(since, 4.4, 5.4)
        spot = between(DOG_BY_LEAVES, LEAF_PILE, jump - back)
        hop = Math.sin(jump * Math.PI) * 0.5 + 0.16 * jump * (1 - smoothstep(since, 4.4, 4.7))
        const rolling = smoothstep(since, 1.7, 2.1) * (1 - smoothstep(since, 3.7, 4.1))
        roll = rolling * (Math.PI + Math.sin(since * 9) * 0.5)
        hop += rolling * 0.22
        sitting = 1 - smoothstep(since, 0.4, 0.7) + smoothstep(since, 5.6, 6)
        heap.burst = Math.max(heap.burst, clamp((since - 1.35) / 1.3, 0, 1))
      } else {
        const waiting = smoothstep(distance, arrive, arrive + 0.7) * (1 - smoothstep(distance, leapAt, leapAt + 0.9))
        spot = between(beside, DOG_BY_LEAVES, waiting)
        sitting = smoothstep(waiting, 0.9, 1)
      }
    }
    mate.visible = person.visible && distance > 0.45
    if (withKid) {
      const [kx, kz] = [spot[0] - mate.position.x, spot[1] - mate.position.z]
      const step = Math.hypot(kx, kz)
      const pace = dt > 0 ? step / dt : 0
      dogPhase += step * 17
      if (pace > 0.15) turnTo(mate, Math.atan2(kx, kz), dt)
      else if (doing) turnTo(mate, Math.atan2(x - spot[0], z - spot[1]), dt)
      mate.position.set(spot[0], 0, spot[1])
      kid.walkPose(dogPhase, Math.min(pace, 1.2))
      const eager = sitting * (doing ? 1 : 0)
      mate.position.y += eager * Math.abs(Math.sin(since * 6)) * 0.035
      kid.torso.rotation.set(0, 0, Math.sin(dogPhase) * 0.07 * Math.min(pace, 1))
      kid.arms.forEach(({ shoulder, elbow }, i) => {
        if (carrying) shoulder.rotation.x = -1.15
        if (carrying) elbow.rotation.x = -0.35
        shoulder.rotation.z = (i ? 1 : -1) * (0.1 + eager * (0.5 + Math.sin(since * 12) * 0.2))
        if (eager) shoulder.rotation.x = -2.2 * eager
      })
      return doorOpen
    }
    const shaking = doing === "shake" ? smoothstep(since, 0.7, 1) * (1 - smoothstep(since, 2.4, 2.8)) : 0
    if (shaking) {
      roll = Math.sin(since * 34) * 0.42 * shaking
      water.forEach((drop, i) => {
        const fly = (since * 2.2 + i / water.length) % 1
        const angle = i * 2.4
        drop.visible = dog.visible
        drop.position.set(
          dog.position.x + Math.cos(angle) * (0.1 + fly * 0.4),
          0.3 + Math.sin(fly * Math.PI) * 0.2 - fly * 0.2,
          dog.position.z + Math.sin(angle) * (0.1 + fly * 0.4),
        )
      })
    }
    const [dx, dz] = [spot[0] - dog.position.x, spot[1] - dog.position.z]
    const step = Math.hypot(dx, dz)
    const pace = dt > 0 ? step / dt : 0
    dogPhase += step * 15
    if (pace > 0.15) turnTo(dog, Math.atan2(dx, dz), dt)
    else if (doing === "fire") turnTo(dog, Math.atan2(FIRE[0] - spot[0], FIRE[1] - spot[1]), dt)
    else if (shared.doing === "rake") turnTo(dog, Math.atan2(LEAF_PILE[0] - DOG_BY_LEAVES[0], LEAF_PILE[1] - DOG_BY_LEAVES[1]), dt)
    else if (doing) turnTo(dog, Math.atan2(x - spot[0], z - spot[1]), dt)
    dog.position.set(spot[0], groundAt(spot[0], spot[1]) + Math.abs(Math.sin(dogPhase)) * Math.min(pace, 2) * 0.018 - sitting * 0.03 - lying * 0.1 + hop, spot[1])
    const rear = 0.55 * sitting
    dog.rotation.x = -rear
    dog.rotation.z = roll
    const gait = Math.min(pace, 1.6) * 0.45
    dogLegs.forEach(({ leg, lower }, i) => {
      const step = dogPhase + (i === 0 || i === 3 ? 0 : Math.PI)
      const lift = Math.max(0, -Math.cos(step)) * gait
      const hind = i > 1
      leg.rotation.x = Math.sin(step) * gait + (hind ? -0.85 : 0.55) * sitting - (hind ? 1.2 : 1.45) * lying
      lower.rotation.x = lift * 1.3 + (hind ? 1.75 * sitting + 1.9 * lying : 0)
    })
    dogHead.rotation.x = 0.3 * sitting + 0.25 * lying
    tail.rotation.z = Math.sin(t * lerp(16, 5, lying)) * (0.3 + sitting * 0.4) * (1 - lying * 0.6)

    return doorOpen
  }

  return { chores, resident }
}

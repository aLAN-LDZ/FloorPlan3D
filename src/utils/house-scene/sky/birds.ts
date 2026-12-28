import * as THREE from "three"
import { BOUNDS, FLATS, ROOF, ROOFS, roofAt, wx, wy, wz } from "../building/plan"
import { box, mat, mesh, type Stage } from "../stage"
import type { SeasonLook } from "../world/season"

interface Bird { body: THREE.Group; head: THREE.Group; wings: THREE.Group[]; at: number; to: number; clock: number; rest: number; flight: number }

const AWAY = new THREE.Vector3(-13, 8, -9)

export type Birds = ReturnType<typeof createBirds>
export function createBirds(stage: Stage, parts: { season: SeasonLook }) {
  const { world } = stage
  const { season } = parts.season

  const roofs = ROOF ? [0.2, 0.75].map((t) => ROOF!.run[0] + (ROOF!.run[1] - ROOF!.run[0]) * t).map((w) => (ROOF!.ridge === "z" ? [ROOF!.middle, w] : [w, ROOF!.middle]) as [number, number]) : ROOFS.flatMap(({ seams, spec }) => (spec.slopes === 1 ? [] : seams.slice(0, 1).map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number])))
  const edges = FLATS.flatMap(({ over: [x0, x1, , z1] }) => [0.25, 0.7].map((t) => [x0 + (x1 - x0) * t, z1 - 4] as [number, number]))
  const PERCHES = ([
    ...(roofs.length + edges.length ? [...edges, ...roofs] : [[BOUNDS[0] + 9, BOUNDS[3] - 9] as [number, number]]).map(([x, z]) => [wx(x), wy(roofAt(x, z) + 3), wz(z)] as const),
    [-3.3, 0.06, 4.7], [4.6, 0.12, 2.7], [2.1, 0.12, 5.7], [0.4, 0.12, 4.7],
  ] as (readonly [number, number, number])[]).map(([x, y, z]) => new THREE.Vector3(x, y, z))

  const birds: Bird[] = season !== "spring" ? [] : ([[0x3f4a5a, 0xd9773a], [0x5b4636, 0xe7d8c0], [0x2b3340, 0x7c8796], [0x4a6b8a, 0xf2c14e], [0x5b4636, 0xe7d8c0]] as const).map(([back, chest], i) => {
    const body = new THREE.Group()
    world.add(body)
    const feathers = mat(back, { roughness: 0.8 })
    mesh(new THREE.SphereGeometry(0.055, 16, 12), feathers, body, 0, 0.075, 0).scale.set(0.8, 0.85, 1.35)
    mesh(new THREE.SphereGeometry(0.045, 14, 10), mat(chest, { roughness: 0.8 }), body, 0, 0.065, 0.028).scale.set(0.85, 0.85, 1.05)
    mesh(box(0.035, 0.008, 0.09), feathers, body, 0, 0.085, -0.105).rotation.x = 0.2
    for (const side of [-1, 1]) mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 5), mat(0xc58a3a), body, side * 0.018, 0.02, 0.005)
    const head = new THREE.Group()
    head.position.set(0, 0.115, 0.06)
    body.add(head)
    mesh(new THREE.SphereGeometry(0.034, 14, 12), feathers, head)
    mesh(new THREE.ConeGeometry(0.01, 0.034, 8), mat(0xe8a33d, { roughness: 0.5 }), head, 0, -0.004, 0.044).rotation.x = Math.PI / 2
    for (const side of [-1, 1]) mesh(new THREE.SphereGeometry(0.0055, 8, 6), mat(0x0b0f14, { roughness: 0.2 }), head, side * 0.026, 0.008, 0.017)
    const wings = [-1, 1].map((side) => {
      const wing = new THREE.Group()
      wing.position.set(side * 0.03, 0.095, 0)
      body.add(wing)
      mesh(new THREE.SphereGeometry(0.075, 14, 8), feathers, wing, side * 0.07, 0, -0.01).scale.set(1, 0.09, 0.55)
      return wing
    })
    return { body, head, wings, at: i * 2, to: i * 2, clock: 0, rest: 2 + i * 2.5, flight: 1 }
  })
  function flyBirds(time: number, dt: number, calm: boolean) {
    birds.forEach((bird, i) => {
      const spot = (index: number) => PERCHES[index] ?? AWAY
      bird.clock += dt
      if (bird.at === bird.to && bird.clock > bird.rest) {
        const free = PERCHES.map((_, k) => k).filter((k) => birds.every((one) => one.to !== k))
        if (calm) bird.to = free[Math.floor(Math.random() * free.length)]!
        else if (bird.at !== -1) bird.to = -1
        bird.clock = 0
        bird.flight = 1.1 + spot(bird.at).distanceTo(spot(bird.to)) / 3.4
      }
      const flying = bird.at !== bird.to
      const t = flying ? Math.min(bird.clock / bird.flight, 1) : 1
      const [from, to] = [spot(bird.at), spot(bird.to)]
      const { smoothstep, lerp } = THREE.MathUtils
      bird.body.visible = flying || bird.at !== -1
      const eased = smoothstep(t, 0, 1)
      bird.body.position.lerpVectors(from, to, eased)
      if (flying) {
        const top = Math.max(from.y, to.y, from.distanceTo(to) > 3 ? 5 : 0) + 0.5
        const arc = Math.sin(eased * Math.PI) ** 0.7
        bird.body.position.y = lerp(bird.body.position.y, top, arc)
        const [dx, dz] = [to.x - from.x, to.z - from.z]
        bird.body.rotation.set(lerp(-0.35, 0.25, eased), Math.atan2(dx, dz), 0)
      } else {
        bird.body.rotation.x = 0
        const hop = Math.max(0, Math.sin(time * 1.3 + i * 2) - 0.93) / 0.07
        bird.body.position.y += hop * 0.03
        bird.body.rotation.y += hop * dt * 1.6
      }
      const pecking = !flying && to.y < 0.5 ? smoothstep(Math.sin(time * 0.9 + i * 1.7), 0.4, 0.6) : 0
      if (pecking) bird.body.rotation.x = pecking * (0.35 + Math.max(0, Math.sin(time * 13)) * 0.3)
      bird.head.rotation.y = flying ? 0 : Math.round(Math.sin(time * 0.8 + i * 3) * 1.5) * 0.45
      const beat = Math.sin(time * 26 + i) * 0.85
      bird.wings.forEach((wing, w) => {
        const side = w ? 1 : -1
        wing.rotation.set(0, flying ? 0 : side * 1.35, side * (flying ? beat : -0.25))
        wing.scale.setScalar(flying ? 1.15 : 0.85)
      })
      if (flying && t >= 1) {
        bird.at = bird.to
        bird.clock = 0
        bird.rest = bird.at === -1 ? 3 + i * 2 : 4 + Math.random() * 9
      }
    })
  }

  return { birds, flyBirds }
}

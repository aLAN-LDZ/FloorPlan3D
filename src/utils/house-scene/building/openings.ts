import * as THREE from "three"
import { box, mat, mesh } from "../stage"
import { BACK_DOORS, CM, depthOf, ENTRY, ENTRY_LEAF, GLAZED, H, leafOf, swingAt, OPENINGS, PASSAGE, PITCH, ROOF, SKYLIGHTS, floorOf, roomOf, under, wx, wy, wz, type Opening } from "./plan"
import { capOf, type Leaf } from "./doors"
import { fuse } from "../fuse"
import { hangOf, panesOf, wingsOf } from "../house/leaf"
import { createGarageDoor } from "./garage-door"
import type { Interior } from "./interior"
import { CUT, type Solids } from "./solids"
import type { Windows } from "./windows"

const PROFILE = 7

export function createOpenings(home: THREE.Object3D, slopes: readonly { group: THREE.Group; along: (w: number) => number }[], solids: Solids, { glassPane, panes }: Windows, surface: Interior["surface"]) {
  const { block } = solids
  const frame = { material: mat(0x23282f, { metalness: 0.4, roughness: 0.45 }), cap: 0x23282f }
  const pane = (geometry: THREE.BufferGeometry, parent: THREE.Object3D = home) => {
    const one = mesh(geometry, glassPane(), parent)
    one.castShadow = false
    panes.push(one)
    return one
  }
  const sashes: Leaf[] = []
  function glazing(from: number, to: number, at: number, low: number, high: number, { count = 1, own, rails = [], side = false, sash, wings, bare = [false, false] }: { count?: number; own?: number[]; rails?: number[]; side?: boolean; bare?: [boolean, boolean]; sash?: { id: string; index: number; by: number; inward: 1 | -1 }; wings?: { id: string; ends: readonly ("start" | "end")[]; toward: 1 | -1 } } = {}) {
    const turning: { hinge: THREE.Group; turn: number }[] = []
    const posts = own ?? Array.from({ length: count - 1 }, (_, i) => from + ((i + 1) * (to - from)) / count)
    const bar = (a: number, b: number, h0: number, h1: number) => block(side ? [at - 4, at + 4, a, b] : [a, b, at - 4, at + 4], h0, h1, frame)
    bar(from, to, low, low + PROFILE)
    bar(from, to, high - PROFILE, high)
    const edges = [from, ...posts.flatMap((post) => [post - PROFILE / 2, post + PROFILE / 2]), to]
    const ends = bare.map((one) => (one ? 4 : PROFILE)) as [number, number]
    if (!bare[0]) bar(from, from + PROFILE, low + PROFILE, high - PROFILE)
    if (!bare[1]) bar(to - PROFILE, to, low + PROFILE, high - PROFILE)
    for (const post of posts) bar(post - PROFILE / 2, post + PROFILE / 2, low + PROFILE, high - PROFILE)
    for (const rail of rails) block(side ? [at - 2.5, at + 2.5, from, to] : [from, to, at - 2.5, at + 2.5], rail - 2, rail + 2, frame)
    for (let i = 0; i < edges.length; i += 2) {
      const [a, b] = [i ? edges[i]! : from + ends[0], i + 2 < edges.length ? edges[i + 1]! : to - ends[1]]
      const [w, h, middle] = [(b - a) * CM, (high - low - PROFILE * 2) * CM, (a + b) / 2]
      const geometry = side ? new THREE.BoxGeometry(2 * CM, h, w) : new THREE.BoxGeometry(w, h, 2 * CM)
      const wing = wings?.ends.find((end) => (end === "start" ? i === 0 : i + 2 === edges.length))
      if (sash?.index !== i / 2 && !wing) {
        pane(geometry).position.set(wx(side ? at : middle), wy((low + high) / 2), wz(side ? middle : at))
        continue
      }
      const group = new THREE.Group()
      home.add(group)
      const inward = wings?.toward ?? sash!.inward
      const deep = at + inward * 7
      group.position.set(wx(side ? deep : middle), 0, wz(side ? middle : deep))
      const bars = new THREE.Group()
      group.add(bars)
      const wide = b - a + 6
      const piece = (long: number, tall: number, along: number, h: number) =>
        mesh(side ? new THREE.BoxGeometry(5 * CM, tall * CM, long * CM) : new THREE.BoxGeometry(long * CM, tall * CM, 5 * CM), frame.material, bars, side ? 0 : along * CM, wy(h), side ? along * CM : 0)
      for (const end of [-1, 1]) piece(6, high - low - 8, end * (wide / 2 - 3), (low + high) / 2)
      for (const h of [low + 7, high - 7]) piece(wide, 6, 0, h)
      piece(2, 24, (wing ? (wing === "start" ? 1 : -1) : -Math.sign(sash!.by)) * (wide / 2 - 3), low + 104).position[side ? "x" : "z"] += inward * 4 * CM
      fuse(bars)
      for (const end of [-1, 1]) capOf(group, (side ? 5 : 6) * CM, (side ? 6 : 5) * CM, side ? 0 : end * (wide / 2 - 3) * CM, side ? end * (wide / 2 - 3) * CM : 0, CUT[low < H.upper ? "ground" : "upper"], frame.cap)
      pane(geometry, group).position.y = wy((low + high) / 2)
      if (wing) {
        const hinge = new THREE.Group()
        const edge = wing === "start" ? a - 3 : b + 3
        hinge.position.set(wx(side ? deep : edge), 0, wz(side ? edge : deep))
        group.position.sub(hinge.position)
        hinge.add(group)
        turning.push({ hinge, turn: wings!.toward * (wing === "start" ? 1 : -1) * (side ? 1 : -1) * 1.5 })
        continue
      }
      if (!sash) continue
      const start = group.position.clone()
      sashes.push({ id: sash.id, group, move: (t) => { group.position[side ? "z" : "x"] = start[side ? "z" : "x"] + sash.by * t * CM } })
    }
    if (!wings || !turning.length) return
    const group = new THREE.Group()
    home.add(group)
    group.add(...turning.map(({ hinge }) => hinge))
    sashes.push({ id: wings.id, group, move: (t) => { for (const { hinge, turn } of turning) hinge.rotation.y = turn * t } })
  }

  function gable({ from, to, bottom, panes: wanted, posts }: Opening, at: number) {
    const count = wanted ?? Math.max(1, Math.round((to - from) / 110))
    const top = (x: number) => under(x, at) - 4
    const bar = (x0: number, x1: number, low: (x: number) => number, high: (x: number) => number) => solids.prismX([[x0, low(x0)], [x1, low(x1)], [x1, high(x1)], [x0, high(x0)]], [at - 4, at + 4], frame)
    const level = (h: number) => () => h
    const splits = posts ? [from, ...posts.map((one) => from + one), to] : Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count)
    if (!posts && ROOF && ROOF.middle > from + 1 && ROOF.middle < to - 1) splits.push(ROOF.middle)
    splits.sort((a, b) => a - b)
    bar(from, to, level(bottom), level(bottom + PROFILE))
    for (let i = 1; i < splits.length; i++) {
      const [a, b] = [splits[i - 1]!, splits[i]!]
      bar(a, b, (x) => top(x) - PROFILE, top)
      const [l, r] = [a + (i === 1 ? PROFILE : PROFILE / 2), b - (i === splits.length - 1 ? PROFILE : PROFILE / 2)]
      bar(a, l, level(bottom + PROFILE), (x) => top(x) - PROFILE)
      bar(r, b, level(bottom + PROFILE), (x) => top(x) - PROFILE)
      const outline = [[l, bottom + PROFILE], [r, bottom + PROFILE], [r, top(r) - PROFILE], [l, top(l) - PROFILE]].map(([x, h]) => new THREE.Vector2(wx(x!), wy(h!)))
      const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: 2 * CM, bevelEnabled: false }).translate(0, 0, wz(at - 1))
      geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox!
      const [position, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")]
      for (let k = 0; k < position.count; k++) uv.setXY(k, (position.getX(k) - min.x) / (max.x - min.x), (position.getY(k) - min.y) / (max.y - min.y))
      pane(geometry)
    }
  }

  for (const one of OPENINGS) {
    const { id, kind, from, to, bottom, top, axis, outward, width } = one
    if (!GLAZED.includes(kind)) continue
    if (one.gable && axis === "x" && ROOF?.ridge === "z") {
      gable(one, depthOf(one))
      continue
    }
    const slides = Math.max(one.sash ?? 0, 0)
    const own = one.posts?.map((post) => from + post)
    const count = panesOf(one).length - 1
    const { corners } = one
    if (axis === "x") for (const other of [corners.from, corners.to]) {
      if (!other) continue
      const [x, z] = [depthOf(other), depthOf(one)]
      block([x - 4, x + 4, z - 4, z + 4], Math.min(bottom, other.bottom), Math.max(top, other.top), frame)
    }
    glazing(corners.from ? depthOf(corners.from) : from, corners.to ? depthOf(corners.to) : to, depthOf(one), bottom, top, {
      bare: [!!corners.from, !!corners.to],
      count, own, rails: one.rails?.map((rail) => floorOf(one.level) + rail), side: axis === "z",
      wings: kind === "sliding" && one.swing ? { id, ends: wingsOf(one, [!!corners.from, !!corners.to]), toward: swingAt(one).side } : undefined,
      sash: kind === "sliding" && !one.swing && count > 1 ? { id, index: slides, by: (one.slide ?? width / count - 8) * (slides ? -1 : 1), inward: outward > 0 ? -1 : 1 } : undefined,
    })
  }

  if (ROOF) for (const rect of SKYLIGHTS) {
    const [u0, u1, w0, w1] = ROOF.ridge === "x" ? [rect[2], rect[3], rect[0], rect[1]] : rect
    const { group, along } = slopes[u0 < ROOF.middle ? 0 : 1]!
    const [near, far] = [u0, u1].map((u) => Math.abs(u - ROOF!.middle) / Math.cos(PITCH)).sort((a, b) => a - b) as [number, number]
    const [w, d] = [(far - near) * CM, (w1 - w0) * CM]
    const [mx, mz] = [(near + far) / 2 * CM, along((w0 + w1) / 2)]
    for (const side of [-1, 1]) {
      mesh(box(w, 0.07, 0.045), frame.material, group, mx, 0.01, mz + side * (d / 2 - 0.022))
      mesh(box(0.045, 0.07, d), frame.material, group, mx + side * (w / 2 - 0.022), 0.01, mz)
    }
    pane(new THREE.BoxGeometry(w - 0.09, 0.012, d - 0.09), group).position.set(mx, 0.02, mz)
  }

  const hung = (group: THREE.Group, [x, z]: readonly [number, number], flip: readonly [boolean, boolean], turn = 0) => {
    const post = new THREE.Group()
    post.rotation.y = turn
    post.position.set(wx(x), wy(0), wz(z))
    post.scale.set(flip[0] ? -1 : 1, 1, flip[1] ? -1 : 1)
    post.add(group)
    home.add(post)
  }
  const door = new THREE.Group()
  if (ENTRY) {
    const at = depthOf(ENTRY)
    const [leafWidth, h] = [ENTRY_LEAF, (ENTRY.top - ENTRY.bottom) * CM]
    const w = leafWidth * CM
    const swing = swingAt(ENTRY)
    const last = swing.hinge === "end"
    const post = last ? ENTRY.to : ENTRY.from
    const sideways = ENTRY.axis === "z"
    const hang = hangOf(ENTRY.axis, swing, post, at)
    hung(door, hang.at, hang.flip, hang.turn)
    const [a, b] = last ? [post, post + 3] : [post - 3, post]
    block(sideways ? [at - 4, at + 4, a, b] : [a, b, at - 4, at + 4], 0, ENTRY.top, frame)
    if (ENTRY.width > leafWidth) glazing(last ? ENTRY.from : ENTRY.from + leafWidth, last ? ENTRY.to - leafWidth : ENTRY.to, at, 0, ENTRY.top, { side: sideways })
    mesh(box(w, h, 0.045), mat(0x20262e, { roughness: 0.35, metalness: 0.3, clearcoat: 0.6 }), door, w / 2, h / 2, 0)
    mesh(box(0.02, 0.75, 0.03), mat(0x0d1014, { metalness: 0.6, roughness: 0.3 }), door, w - 0.07, h * 0.48, 0.045)
  }

  for (const one of BACK_DOORS) {
    const [leaf, at] = [leafOf(one), depthOf(one)]
    if (one.width <= leaf) continue
    const [from, to] = one.hinge === "end" ? [one.from, one.to - leaf] : [one.from + leaf, one.to]
    glazing(from, to, at, one.bottom, one.top, { side: one.axis === "z" })
  }

  const passage = new THREE.Group()
  if (PASSAGE) {
    const garageBefore = roomOf(PASSAGE.between[0])?.kind === "garage"
    const holder = new THREE.Group()
    const [w, h] = [PASSAGE.width * CM, (H.door - 3) * CM]
    const side = PASSAGE.axis === "z"
    const usual = garageBefore === side ? "end" : "start"
    const own = swingAt(PASSAGE)
    const [turned, back] = [own.hinge !== usual, own.side !== (garageBefore ? -1 : 1)]
    const at = own.hinge === "end" ? PASSAGE.to : PASSAGE.from
    hung(passage, side ? [PASSAGE.middle, at] : [at, PASSAGE.middle], side ? [back, turned] : [turned, back])
    holder.rotation.y = side ? (garageBefore ? 0 : Math.PI) : garageBefore ? -Math.PI / 2 : Math.PI / 2
    passage.add(holder)
    mesh(box(0.03, h, w), mat(0x20262e, { roughness: 0.5 }), holder, 0, h / 2, -w / 2)
    mesh(new THREE.SphereGeometry(0.018, 10, 8), mat(0xcbd5e1, { metalness: 0.8, roughness: 0.3 }), holder, -0.03, h / 2, -w + 0.05)
  }

  return { door, passage, sashes, ...createGarageDoor(home, solids, surface) }
}

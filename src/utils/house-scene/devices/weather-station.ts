import * as THREE from "three"
import { facing } from "../compass"
import { STATION } from "../constants"
import { fuse } from "../fuse"
import { box, mat, mesh, type Stage } from "../stage"
import type { createWind } from "../sky/wind"
import type { SeasonLook } from "../world/season"

export type WeatherStation = ReturnType<typeof createWeatherStation>
export function createWeatherStation(stage: Stage, parts: { season: SeasonLook }) {
  const { cellMap } = stage
  const { snowCap } = parts.season

  const station = new THREE.Group()
  station.position.set(STATION[0], 0.05, STATION[1])
  stage.spread.patchAt(...STATION).add(station)
  const white = mat(0xf1f5f9, { roughness: 0.45, clearcoat: 0.3 })
  const steel = mat(0x9ca3af, { roughness: 0.35, metalness: 0.7 })
  const dark = mat(0x1f2937, { roughness: 0.6 })
  const rod = (radius: number, length: number) => new THREE.CylinderGeometry(radius, radius, length, 12)

  mesh(rod(0.03, 1.4), steel, station, 0, 0.7, 0)
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Group()
    leg.rotation.y = (i / 3) * Math.PI * 2 + 0.5
    station.add(leg)
    mesh(rod(0.016, 0.52), steel, leg, 0.15, 0.2, 0).rotation.z = 0.72
  }
  mesh(rod(0.018, 0.76), steel, station, 0, 1.38, 0).rotation.z = Math.PI / 2

  for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(0.115, 0.15, 0.03, 28), white, station, 0, 0.86 + i * 0.05, 0)
  mesh(box(0.24, 0.2, 0.12), white, station, 0, 0.64, 0.06)
  mesh(box(0.26, 0.018, 0.2), dark, station, 0, 0.78, 0.13).rotation.x = 0.55
  mesh(box(0.23, 0.006, 0.17), mat(0xffffff, { map: cellMap, roughness: 0.2, clearcoat: 1 }), station, 0, 0.79, 0.137).rotation.x = 0.55
  mesh(rod(0.012, 0.26), steel, station, -0.14, 0.52, 0).rotation.z = Math.PI / 2
  mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.2, 24, 1, true), mat(0xf1f5f9, { roughness: 0.45, side: THREE.DoubleSide }), station, -0.3, 0.56, 0)
  snowCap(station, 0.2, 0.035, 0.2, 0, 1.14, 0)

  const cups = new THREE.Group()
  cups.position.set(-0.36, 1.5, 0)
  station.add(cups)
  mesh(rod(0.02, 0.1), dark, cups, 0, -0.04, 0)
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group()
    arm.rotation.y = (i / 3) * Math.PI * 2
    cups.add(arm)
    mesh(rod(0.008, 0.17), dark, arm, 0.085, 0, 0).rotation.z = Math.PI / 2
    mesh(new THREE.SphereGeometry(0.052, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xef4444, { roughness: 0.5, side: THREE.DoubleSide }), arm, 0.18, 0, 0).rotation.x = -Math.PI / 2
  }

  const vane = new THREE.Group()
  vane.position.set(0.36, 1.5, 0)
  station.add(vane)
  mesh(rod(0.016, 0.12), dark, vane, 0, -0.04, 0)
  mesh(rod(0.01, 0.34), dark, vane, 0, 0.02, 0).rotation.z = Math.PI / 2
  mesh(new THREE.ConeGeometry(0.03, 0.08, 12), mat(0xef4444, { roughness: 0.5 }), vane, -0.2, 0.02, 0).rotation.z = Math.PI / 2
  mesh(box(0.13, 0.11, 0.01), mat(0xef4444, { roughness: 0.5 }), vane, 0.15, 0.02, 0)

  fuse(cups)
  fuse(vane)
  fuse(station, [cups, vane])

  function blowStation({ speed, from, clock }: ReturnType<typeof createWind>["wind"], dt: number) {
    cups.rotation.y += dt * Math.min(speed, 25)
    vane.rotation.y = facing(from) + (Math.sin(clock * 0.9) + Math.sin(clock * 2.3) * 0.4) * Math.min(speed, 10) * 0.02
  }

  return { station, blowStation }
}

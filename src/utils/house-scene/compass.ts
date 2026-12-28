const RAD = Math.PI / 180

const HOUSE_TURN = 0

export const towards = (azimuth: number) => {
  const angle = (azimuth + HOUSE_TURN) * RAD
  return { x: -Math.sin(angle), z: Math.cos(angle) }
}
export const facing = (azimuth: number) => Math.PI / 2 - (azimuth + HOUSE_TURN) * RAD
export const turnBetween = (from: number, to: number) => ((to - from) % 360 + 540) % 360 - 180

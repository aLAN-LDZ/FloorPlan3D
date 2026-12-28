export const HEAT_RAMP: readonly (readonly [number, number, number])[] = [[37, 99, 235], [6, 182, 212], [34, 197, 94], [250, 204, 21], [249, 115, 22], [239, 28, 28]]
export function heatColor(share: number): [number, number, number] {
  const at = Math.min(Math.max(share, 0), 1) * (HEAT_RAMP.length - 1)
  const i = Math.min(Math.floor(at), HEAT_RAMP.length - 2)
  return [0, 1, 2].map((k) => HEAT_RAMP[i]![k]! + (HEAT_RAMP[i + 1]![k]! - HEAT_RAMP[i]![k]!) * (at - i)) as [number, number, number]
}

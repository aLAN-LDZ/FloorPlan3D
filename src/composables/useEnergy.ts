import { computed, shallowRef } from "vue"
import { ask } from "../../app/shims"

export interface EnergyDay {
  hasData: boolean
  stale: boolean
  generationToday: number
  gridInToday: number
  useToday: number
  gridOutToday: number
  batteryChargeToday: number | null
  batteryDischargeToday: number | null
  batterySoc: number
  currentPvPower: number
  currentLoadPower: number
  currentGridPower: number
  currentBatteryPower: number
  minuteData: { times: string[]; pvPower: number[]; loadPower: number[]; gridPower: number[]; batteryPower: number[]; batterySoc: number[] }
}

const EVERY_MS = 60_000
const NO_MINUTES: EnergyDay["minuteData"] = { times: [], pvPower: [], loadPower: [], gridPower: [], batteryPower: [], batterySoc: [] }

const data = shallowRef<EnergyDay | null>(null)
async function refresh() {
  try { data.value = await ask<EnergyDay>("energy") } catch {}
}
let timer: ReturnType<typeof setInterval> | undefined
function start() {
  refresh()
  timer ??= setInterval(refresh, EVERY_MS)
}
function stop() {
  clearInterval(timer)
  timer = undefined
}

const hasData = computed(() => data.value?.hasData === true)
const stale = computed(() => data.value?.stale !== false)
const number = (key: Exclude<keyof EnergyDay, "hasData" | "stale" | "minuteData">) => computed(() => data.value?.[key] ?? 0)
const energy = {
  data, refresh, start, stop, hasData, stale, connected: computed(() => hasData.value && !stale.value),
  generationToday: number("generationToday"), gridInToday: number("gridInToday"), useToday: number("useToday"), gridOutToday: number("gridOutToday"),
  batterySoc: number("batterySoc"), currentPvPower: number("currentPvPower"), currentLoadPower: number("currentLoadPower"),
  currentGridPower: number("currentGridPower"), currentBatteryPower: number("currentBatteryPower"),
  minuteData: computed(() => data.value?.minuteData ?? NO_MINUTES),
}
export const useEnergy = () => energy

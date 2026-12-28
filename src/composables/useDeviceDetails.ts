import type { DayRow, SceneLabel, SceneState } from "~/utils/house-scene"
import type { DataKind } from "../../card/types"
import type { WaterDay, WaterNow } from "../../card/water"
import { energyByHour, lastByHour, lastHour, type Hours } from "~/utils/day-hours"

export interface Series { name: string; values: Hours; bar: string }
export interface DayChart {
  title: string
  up: Series
  down?: Series
  ghost?: Series
  format: (value: number) => string
  max?: number
  settled?: boolean
}
export interface Forecast {
  hours: { name: string; icon: string; temperature: string; rain: string }[]
  days: { name: string; icon: string; min: string; max: string; from: number; to: number; rain: string }[]
}
export interface DeviceDetails {
  title: string
  icon: string
  tint: string
  headline: string
  now: string
  level?: number
  levelTone?: string
  charts: DayChart[]
  forecast?: Forecast
  facts: [name: string, value: string][]
  empty?: string
  bars: (DayRow | null)[] | null
}
export interface DevicePower {
  known: boolean
  pv: number
  load: number
  grid: number
  battery: number
  soc: number
  car: { power: number | null; plugged: boolean } | null
  heatPump: { power: number | null; defrost?: number | null } | null
  water: WaterNow | null
  septic: { level: number | null } | null
  panelSnow: boolean
}

interface DeviceDay { hours: Hours; energy: number; peak: number }

interface WeatherNow { temp: number; feels_like: number; humidity: number; pressure: number; clouds: number; wind_speed: number; wind_deg?: number; description?: string; icon?: string; sunrise: number; sunset: number }
interface WeatherDay {
  connected: boolean
  current: WeatherNow | null
  forecast: { dt: number; temp: number; icon: string; pop: number }[] | null
  historical?: { dt: number; temp: number | null }[] | null
  daily?: { date: string; tempMin: number | null; tempMax: number | null; icon: string | null; pop: number | null }[]
}

const number = (value: number, digits: number) =>
  value.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits })
export const watts = (w: number) => Math.abs(w) >= 1000 ? `${number(Math.abs(w) / 1000, 1)} kW` : `${Math.round(Math.abs(w))} W`
const kwh = (value: number) => `${number(value, 1)} kWh`
export const litres = (value: number) => (value >= 1000 ? `${number(value / 1000, 2)} m³` : `${Math.round(value)} l`)
const percent = (value: number) => `${Math.round(value)}%`
const degrees = (value: number) => `${number(value, 1)}°C`
const total = (hours: Hours) => hours.reduce<number>((sum, one) => sum + (one ?? 0), 0)
const IDLE_W = 50

const fact = (name: string, value: number | null | undefined, format: (value: number) => string): [string, string][] =>
  value == null ? [] : [[name, format(value)]]
const barsOf = (values: Hours, colors: number | number[], full = Math.max(...values.map(Number), 0.1)): DayRow => ({
  values: values.map((one) => (one === null ? null : Math.min(Math.max(one / full, 0), 1))),
  colors: Array.isArray(colors) ? colors : Array.from({ length: 24 }, () => colors),
})
export const SEPTIC_FULL = 85
export const septicTone = (level: number | null) =>
  level === null ? "bg-gray-400" : level >= SEPTIC_FULL ? "bg-red-500" : level >= 70 ? "bg-amber-400" : "bg-emerald-500"
const LOOK: Record<SceneLabel, { title: string; icon: string; tint: string }> = {
  pv: { title: "Panele", icon: "i-lucide-sun", tint: "text-amber-400" },
  home: { title: "Dom", icon: "i-lucide-house", tint: "text-blue-400" },
  battery: { title: "Bateria", icon: "i-lucide-battery-charging", tint: "text-emerald-400" },
  grid: { title: "Sieć", icon: "i-lucide-utility-pole", tint: "text-red-400" },
  car: { title: "Auto", icon: "i-lucide-car", tint: "text-violet-400" },
  heatPump: { title: "Pompa ciepła", icon: "i-lucide-fan", tint: "text-orange-400" },
  inverter: { title: "Falownik", icon: "i-lucide-cpu", tint: "text-amber-400" },
  weather: { title: "Pogoda", icon: "i-lucide-cloud-sun", tint: "text-sky-400" },
  water: { title: "Woda", icon: "i-lucide-droplet", tint: "text-cyan-400" },
  septic: { title: "Szambo", icon: "i-lucide-cylinder", tint: "text-lime-400" },
}
const WEATHER_ICONS: Record<string, string> = {
  "01d": "i-lucide-sun", "01n": "i-lucide-moon", "02d": "i-lucide-cloud-sun", "02n": "i-lucide-cloud-moon",
  "03": "i-lucide-cloud", "04": "i-lucide-cloudy", "09": "i-lucide-cloud-drizzle", "10": "i-lucide-cloud-rain",
  "11": "i-lucide-cloud-lightning", "13": "i-lucide-cloud-snow", "50": "i-lucide-cloud-fog",
}
const weatherIcon = (code: string | null | undefined) => WEATHER_ICONS[code ?? ""] ?? WEATHER_ICONS[(code ?? "").slice(0, 2)] ?? "i-lucide-cloud"
const WINDS = ["północy", "północnego wschodu", "wschodu", "południowego wschodu", "południa", "południowego zachodu", "zachodu", "północnego zachodu"]
const round = (value: number) => `${Math.round(value) || 0}°`
const clockOf = (unix: number) => new Date(unix * 1000).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })
const localDay = (date: Date) => date.toLocaleDateString("sv-SE")
const rainChance = (pop: number | null) => (pop && pop >= 0.2 ? percent(pop * 100) : "")
export const deviceLook = (device: SceneLabel) => LOOK[device]

export function useDeviceDetails(opened: Ref<SceneLabel | null>, power: Ref<DevicePower>) {
  const energy = useEnergy()

  const carDay = ref<DeviceDay | null>(null)
  const heatPumpDay = ref<DeviceDay | null>(null)
  const waterDay = ref<WaterDay | null>(null)
  const weatherDay = ref<WeatherDay | null>(null)
  const loading = ref(false)
  async function load<T>(target: Ref<T | null>, what: DataKind) {
    loading.value = !target.value
    try { target.value = await ask<T>(what) } catch {}
    loading.value = false
  }
  const REFRESH_MS = 5 * 60_000
  let refresh: ReturnType<typeof setInterval> | undefined
  watch(opened, (device) => {
    clearInterval(refresh)
    const fetchIt = device && {
      car: () => load(carDay, "car"), heatPump: () => load(heatPumpDay, "heat_pump"),
      weather: () => load(weatherDay, "weather"), water: () => load(waterDay, "water"),
      pv: null, grid: null, home: null, battery: null, inverter: null, septic: null,
    }[device]
    loading.value = false
    if (!fetchIt) return
    fetchIt()
    refresh = setInterval(fetchIt, REFRESH_MS)
  })
  onScopeDispose(() => clearInterval(refresh))

  const times = computed(() => energy.minuteData.value.times)
  const hour = computed(() => lastHour(times.value))
  const measured = (w: number) => (power.value.known ? watts(w) : "–")
  const today = (value: number | null | undefined) => (energy.hasData.value ? value : null)

  type Part = Omit<DeviceDetails, "title" | "icon" | "tint">
  const describe: Record<SceneLabel, () => Part> = {
    pv() {
      const { plus } = energyByHour(times.value, energy.minuteData.value.pvPower)
      return {
        headline: measured(power.value.pv),
        now: power.value.panelSnow ? "Panele są teraz pod śniegiem."
          : power.value.pv > IDLE_W ? "Tyle prądu dają teraz panele." : "Panele teraz nie produkują.",
        charts: [{
          title: "Produkcja dziś", format: kwh,
          up: { name: "Produkcja", values: plus, bar: "bg-amber-500" },
        }],
        facts: fact("Wyprodukowane dziś", today(energy.generationToday.value), kwh),
        bars: [barsOf(plus, 0xf59e0b)],
      }
    },
    home() {
      const { plus } = energyByHour(times.value, energy.minuteData.value.loadPower)
      return {
        headline: measured(power.value.load),
        now: "Tyle prądu bierze teraz cały dom.",
        charts: [{ title: "Zużycie dziś", format: kwh, up: { name: "Zużycie", values: plus, bar: "bg-blue-500" } }],
        facts: fact("Zużyte dziś", today(energy.useToday.value), kwh),
        bars: [barsOf(plus, 0x3b82f6)],
      }
    },
    water() {
      const { today: used = null, flowing = false } = power.value.water ?? {}
      const day = waterDay.value
      return {
        headline: used === null ? "–" : litres(used),
        now: used === null ? "Licznik nie odpowiada." : flowing ? "Tyle zużyliśmy dziś, a woda właśnie leci." : "Tyle wody zużyliśmy dziś.",
        charts: day ? [{
          title: "Zużycie dziś", format: litres, up: { name: "Dziś", values: day.today, bar: "bg-cyan-500" },
          ghost: { name: "Wczoraj", values: day.yesterday, bar: "border-cyan-300" }, settled: true,
        }] : [],
        facts: day ? [
          ["Wczoraj do tej pory", litres(day.yesterdaySoFar)], ["Wczoraj cały dzień", litres(total(day.yesterday))],
          ...fact("Ostatni pobór", day.last, (at) => clockOf(at / 1000)),
        ] : [],
        empty: "Nie udało się wczytać historii licznika.", bars: null,
      }
    },
    septic() {
      const level = power.value.septic?.level ?? null
      return {
        headline: level === null ? "–" : percent(level),
        now: level === null ? "Czujnik nie odpowiada." : level >= SEPTIC_FULL ? "Pora zamówić wywóz." : "Tyle szamba jest zapełnione.",
        level: level ?? undefined, levelTone: septicTone(level),
        charts: [], facts: fact("Wolne", level === null ? null : 100 - level, percent), bars: null,
      }
    },
    inverter() {
      const { plus } = energyByHour(times.value, energy.minuteData.value.pvPower)
      const { pv, load, grid, battery, known } = power.value
      const out = pv - battery
      const side = (w: number, up: string, down: string) => (w > IDLE_W ? `${watts(w)}, ${up}` : w < -IDLE_W ? `${watts(w)}, ${down}` : watts(w))
      return {
        headline: measured(out),
        now: !known ? "Czekamy na pierwszy odczyt." : out > IDLE_W ? "Tyle prądu oddaje teraz do domu i sieci."
          : out < -IDLE_W ? "Tyle prądu bierze teraz z sieci do baterii." : "Prawie nic teraz przez niego nie płynie.",
        charts: [{ title: "Produkcja dziś", format: kwh, up: { name: "Produkcja", values: plus, bar: "bg-amber-500" } }],
        facts: known ? [["Panele", watts(pv)], ["Bateria", side(battery, "ładuje się", "oddaje")], ["Dom", watts(load)], ["Sieć", side(grid, "pobór", "sprzedaż")]] : [],
        bars: null,
      }
    },
    battery() {
      const soc = lastByHour(times.value, energy.minuteData.value.batterySoc)
      const { plus, minus } = energyByHour(times.value, energy.minuteData.value.batteryPower)
      const { battery, known } = power.value
      const d = energy.data.value
      return {
        headline: known ? percent(power.value.soc) : "–",
        now: !known ? "Czekamy na pierwszy odczyt." : battery > IDLE_W ? `Ładuje się mocą ${watts(battery)}.`
          : battery < -IDLE_W ? `Oddaje ${watts(battery)}.` : "Odpoczywa: ani się nie ładuje, ani nie oddaje prądu.",
        level: known ? power.value.soc : 0,
        charts: [
          { title: "Naładowanie dziś", format: percent, max: 100, up: { name: "Poziom", values: soc, bar: "bg-emerald-500" } },
          {
            title: "Praca baterii dziś", format: kwh,
            up: { name: "Przyjęła", values: minus, bar: "bg-emerald-500" }, down: { name: "Oddała", values: plus, bar: "bg-orange-500" },
          },
        ],
        facts: [
          ...fact("Przyjęła dziś", today(d?.batteryChargeToday), kwh),
          ...fact("Oddała dziś", today(d?.batteryDischargeToday), kwh),
        ],
        bars: [barsOf(soc, 0x10b981, 100)],
      }
    },
    grid() {
      const { plus, minus } = energyByHour(times.value, energy.minuteData.value.gridPower)
      const { grid } = power.value
      const topEnergy = Math.max(...plus.map(Number), ...minus.map(Number), 0.1)
      return {
        headline: measured(grid),
        now: grid > IDLE_W ? "Dom kupuje teraz prąd z sieci." : grid < -IDLE_W ? "Nadwyżka idzie teraz do sieci." : "Teraz bez wymiany z siecią.",
        charts: [{
          title: "Wymiana z siecią dziś", format: kwh,
          up: { name: "Kupione", values: plus, bar: "bg-red-500" }, down: { name: "Sprzedane", values: minus, bar: "bg-emerald-500" },
        }],
        facts: [
          ...fact("Kupione dziś", today(energy.gridInToday.value), kwh),
          ...fact("Sprzedane dziś", today(energy.gridOutToday.value), kwh),
        ],
        bars: [
          barsOf(plus, 0xef4444, top),
          barsOf(minus, 0x10b981, top),
        ],
      }
    },
    car() {
      const car = power.value.car
      const day = carDay.value
      const charged = !!day && total(day.hours) > 0.05
      return {
        headline: car?.power == null ? "–" : watts(car.power),
        now: car?.power && car.power > IDLE_W ? "Auto się ładuje." : car?.plugged ? "Podłączone, teraz się nie ładuje." : "Auto nie jest podłączone.",
        charts: charged ? [{ title: "Ładowanie dziś", format: kwh, settled: true, up: { name: "Naładowane", values: day.hours, bar: "bg-violet-500" } }] : [],
        facts: charged ? [
          ["Naładowane dziś", kwh(day.energy)], ["Najwyższa moc", watts(day.peak)],
        ] : [],
        empty: "Dziś nie ma jeszcze pełnej godziny z ładowaniem. Wykres pojawi się po pierwszej.",
        bars: charged ? [barsOf(day.hours, 0x8b5cf6)] : null,
      }
    },
    heatPump() {
      const w = power.value.heatPump?.power
      const day = heatPumpDay.value
      const has = !!day && total(day.hours) > 0
      return {
        headline: w == null ? "–" : watts(w),
        now: power.value.heatPump?.defrost ? "Pompa się odszrania: topi lód, a potem pracuje dalej." : w == null ? "Brak świeżego odczytu z pompy." : w > IDLE_W ? "Tyle prądu bierze teraz pompa." : "Pompa teraz odpoczywa.",
        charts: has ? [{ title: "Zużycie pompy dziś", format: kwh, settled: true, up: { name: "Prąd", values: day.hours, bar: "bg-orange-500" } }] : [],
        facts: has ? [
          ["Zużyte dziś", kwh(day.energy)], ["Najwyższa moc", watts(day.peak)],
        ] : [],
        empty: "Dziś nie ma jeszcze pełnej godziny z pomiarem pompy. Wykres pojawi się po pierwszej.",
        bars: has ? [barsOf(day.hours, 0xf97316)] : null,
      }
    },
    weather() {
      const now = weatherDay.value?.connected ? weatherDay.value.current : null
      if (!now) return { headline: "–", now: "", charts: [], facts: [], bars: null, empty: "Pogoda jest chwilowo niedostępna." }
      const { forecast, historical, daily } = weatherDay.value!
      const hours = forecast ?? []
      const today = localDay(new Date())
      const past = [now.temp, ...(historical ?? []).filter((one) => localDay(new Date(one.dt * 1000)) === today).map((one) => one.temp)].filter((one) => one != null)
      const days = (daily ?? []).flatMap(({ date, tempMin, tempMax, icon, pop }) => {
        if (tempMin == null || tempMax == null) return []
        const known = date === today ? past : []
        return [{ date, icon, pop, min: Math.min(tempMin, ...known), max: Math.max(tempMax, ...known) }]
      })
      const low = Math.min(...days.map((one) => one.min))
      const span = Math.max(Math.max(...days.map((one) => one.max)) - low, 1)
      const wet = hours.slice(0, 4).find((one) => one.pop >= 0.5)
      const said = now.description ? now.description.charAt(0).toUpperCase() + now.description.slice(1) : "Teraz"
      const from = now.wind_deg == null ? "" : ` z ${WINDS[Math.round(now.wind_deg / 45) % 8]}`
      return {
        headline: degrees(now.temp),
        now: `${said}, odczuwalna ${degrees(now.feels_like)}.${wet ? ` Około ${clockOf(wet.dt)} możliwe opady (${percent(wet.pop * 100)}).` : ""}`,
        charts: [],
        forecast: {
          hours: [
            { name: "Teraz", icon: weatherIcon(now.icon), temperature: round(now.temp), rain: "" },
            ...hours.map((one) => ({ name: clockOf(one.dt), icon: weatherIcon(one.icon), temperature: round(one.temp), rain: rainChance(one.pop) })),
          ],
          days: days.map((one) => ({
            name: one.date === today ? "Dziś" : new Date(`${one.date}T12:00:00`).toLocaleDateString("pl-PL", { weekday: "short" }),
            icon: weatherIcon(one.icon), min: round(one.min), max: round(one.max), rain: rainChance(one.pop),
            from: (one.min - low) / span * 100, to: (one.max - low) / span * 100,
          })),
        },
        facts: [
          [`Wiatr${from}`, `${number(now.wind_speed, 1)} m/s`], ["Wilgotność", percent(now.humidity)],
          ["Zachmurzenie", percent(now.clouds)], ["Ciśnienie", `${Math.round(now.pressure)} hPa`],
          ["Wschód słońca", clockOf(now.sunrise)], ["Zachód słońca", clockOf(now.sunset)],
        ],
        bars: null,
      }
    },
  }

  const details = computed<DeviceDetails | null>(() => {
    const device = opened.value
    if (!device) return null
    const part = describe[device]()
    const waiting = hour.value === null && ["pv", "home", "battery", "grid", "inverter"].includes(device)
    return { ...LOOK[device], ...part, ...(waiting && { charts: [], bars: null, empty: "Dziś nie ma jeszcze odczytów prądu. Wykres pojawi się po pierwszym." }) }
  })

  const picked = ref<number | null>(null)
  watch(opened, () => { picked.value = null })
  const dayBars = computed<SceneState["dayBars"]>(() => opened.value && details.value?.bars
    ? { at: opened.value, rows: details.value.bars, picked: picked.value ?? hour.value }
    : null)

  return { details, loading, hour, picked, dayBars }
}

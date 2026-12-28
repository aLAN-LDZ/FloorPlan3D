import type { Chore, Household, SceneLive, SceneState, SceneWeather, SceneWind } from "~/utils/house-scene"
import { HOUSE } from "~/utils/house-scene/building/plan"
import { peopleOf, rolesOf } from "~/utils/house-scene/house/people"
import { momentOf, skyAt, sunAt, type Moment, type Place } from "~/utils/daytime"
import { nearestNewYear, type NewYearShow } from "~/utils/new-year"
import { WASTE_KINDS, type WasteKind } from "~/utils/waste"
import type { Season } from "~/utils/year-season"

const PEOPLE = peopleOf(HOUSE)
const { adults: ADULTS } = rolesOf(PEOPLE)
const who = (home: (i: number) => boolean, sedan: boolean, suv: boolean): Household => ({ people: Object.fromEntries(ADULTS.map(({ id }, i) => [id, home(i)])), sedan, suv })
type Options<T> = Record<string, { label: string; value: T }>
const options = <T>(all: Options<T>) => all

export const SCENE_CONDITIONS = {
  season: { label: "Pora roku", options: options<Season>({
    wiosna: { label: "Wiosna", value: "spring" },
    lato: { label: "Lato", value: "summer" },
    jesien: { label: "Jesień", value: "autumn" },
    zima: { label: "Zima", value: "winter" },
  }) },
  weather: { label: "Pogoda", options: options<SceneWeather>({
    slonce: { label: "Słońce", value: { clouds: 0, rain: 0, snow: 0, fog: 0, wind: 2 } },
    chmury: { label: "Chmury", value: { clouds: 1, rain: 0, snow: 0, fog: 0, wind: 4 } },
    deszcz: { label: "Deszcz", value: { clouds: 1, rain: 0.8, snow: 0, fog: 0, wind: 7 } },
    mgla: { label: "Mgła", value: { clouds: 0.9, rain: 0, snow: 0, fog: 0.8, wind: 1 } },
    burza: { label: "Burza", value: { clouds: 1, rain: 1, snow: 0, fog: 0, wind: 9, thunder: true } },
    tecza: { label: "Tęcza", value: { clouds: 0.4, rain: 0, snow: 0, fog: 0, wind: 3, rainbow: true } },
    snieg: { label: "Śnieg", value: { clouds: 0.9, rain: 0, snow: 0.8, fog: 0, wind: 3 } },
  }) },
  wind: { label: "Wiatr z kierunku", options: options<SceneWind>({
    polnoc: { label: "Północ", value: { from: 0, speed: 6 } },
    wschod: { label: "Wschód", value: { from: 90, speed: 6 } },
    poludnie: { label: "Południe", value: { from: 180, speed: 6 } },
    zachod: { label: "Zachód", value: { from: 270, speed: 6 } },
    wichura: { label: "Wichura", value: { from: 270, speed: 20 } },
    cisza: { label: "Cisza", value: { from: 270, speed: 0 } },
  }) },
  sun: { label: "Pora dnia", options: options<Moment>({
    wschod: { label: "Wschód", value: "wschod" },
    dzien: { label: "Południe", value: "dzien" },
    zachod: { label: "Zachód", value: "zachod" },
    noc: { label: "Noc", value: "noc" },
  }) },
  moon: { label: "Księżyc", options: options<number>({
    now: { label: "Nów", value: 0.02 },
    rosnie: { label: "Przybywa", value: 0.2 },
    pelnia: { label: "Pełnia", value: 0.5 },
    maleje: { label: "Ubywa", value: 0.8 },
  }) },
  live: { label: "Prąd", options: options<SceneLive>({
    sprzedaz: { label: "Sprzedaż", value: { pv: 7200, load: 900, grid: -4300, battery: 2000, soc: 72, car: 0, heatPump: 0 } },
    bateria: { label: "Z baterii", value: { pv: 0, load: 1400, grid: 0, battery: -1400, soc: 45 } },
    siec: { label: "Z sieci i auto", value: { pv: 0, load: 9200, grid: 14200, battery: 5000, soc: 28, car: 7000, heatPump: 1300 } },
  }) },
  household: { label: "Domownicy", options: options<Household>({
    wszyscy: { label: "Wszyscy", value: who(() => true, true, true) },
    pierwszy: { label: "Tylko 1. osoba", value: who((i) => !i, true, false) },
    drugi: { label: "Tylko 2. osoba", value: who((i) => i === 1, false, true) },
    nikt: { label: "Nikogo", value: who(() => false, false, false) },
  }) },
  waste: { label: "Śmieci przy furtce", options: options<readonly WasteKind[]>({
    zmieszane: { label: "Bio i zmieszane", value: ["bio", "zmieszane"] },
    segregowane: { label: "Segregowane", value: ["papier", "plastik", "szklo"] },
    wszystkie: { label: "Wszystkie", value: WASTE_KINDS },
    nic: { label: "Nic", value: [] },
  }) },
  water: { label: "Woda", options: options<{ today: number; flowing: boolean; minutes: number }>({
    leci: { label: "Leci", value: { today: 184, flowing: true, minutes: 5 } },
    nie: { label: "Nie leci", value: { today: 184, flowing: false, minutes: 0 } },
    wyciek: { label: "Wyciek", value: { today: 1240, flowing: true, minutes: 195 } },
  }) },
  septic: { label: "Szambo", options: options<number>({
    puste: { label: "Puste", value: 8 },
    prawie: { label: "Prawie pełne", value: 76 },
    pelne: { label: "Pełne", value: 92 },
  }) },
  panelSnow: { label: "Śnieg na panelach", options: options<boolean>({
    tak: { label: "Jest", value: true },
    nie: { label: "Nie ma", value: false },
  }) },
  festive: { label: "Światełka", options: options<boolean>({
    tak: { label: "Włączone", value: true },
    nie: { label: "Wyłączone", value: false },
  }) },
  fireworks: { label: "Fajerwerki (nocą)", options: options<NewYearShow | null>({
    wieczor: { label: "Wieczór", value: { strength: 0.3 } },
    polnoc: { label: "Północ", value: { strength: 1, year: nearestNewYear(new Date()) } },
    nie: { label: "Nie ma", value: null },
  }) },
}

export type SceneCondition = keyof typeof SCENE_CONDITIONS
export type SceneChoice = Partial<Record<SceneCondition | "temperature", string>>

export const SCENE_CHORES: Record<Chore, { label: string; needs: SceneChoice; seasons?: Season[]; snow?: boolean }> = {
  shovel: { label: "Odśnieżanie ścieżki", needs: { sun: "dzien" }, seasons: ["winter"], snow: true },
  plow: { label: "Odśnieżanie podjazdu", needs: { sun: "dzien" }, seasons: ["winter"], snow: true },
  snowman: { label: "Lepienie bałwana", needs: { sun: "dzien" }, seasons: ["winter"], snow: true },
  rake: { label: "Grabienie liści", needs: { sun: "dzien" }, seasons: ["autumn"] },
  mow: { label: "Koszenie trawnika", needs: { sun: "dzien" }, seasons: ["summer"] },
  rain: { label: "Spacer w deszczu", needs: { sun: "dzien", weather: "deszcz" }, seasons: ["summer", "spring", "autumn"] },
  plug: { label: "Podłączanie auta", needs: { live: "siec" } },
  play: { label: "Zabawa z dzieckiem", needs: { sun: "dzien" } },
  water: { label: "Podlewanie", needs: { sun: "dzien" }, seasons: ["summer", "spring", "autumn"] },
  fire: { label: "Ognisko", needs: { sun: "noc" }, seasons: ["summer", "winter"] },
  sparkler: { label: "Zimne ognie", needs: { sun: "noc", fireworks: "polnoc" }, seasons: ["winter"] },
}

export function currentChoice(state: SceneState, season: Season): SceneChoice {
  const { rain, snow, fog, clouds, thunder, rainbow } = state.weather ?? SCENE_CONDITIONS.weather.options.slonce!.value
  const blowing = state.wind?.speed ?? state.weather?.wind
  const { grid, battery } = state.live ?? { grid: 0, battery: 0 }
  const bySame = (options: Options<unknown>, value: unknown) => Object.keys(options).find((key) => options[key]!.value === value)
  const [first = true, second = true] = ADULTS.map(({ id }) => state.household?.people[id] ?? true)
  return {
    household: first ? (second ? "wszyscy" : "pierwszy") : second ? "drugi" : "nikt",
    season: bySame(SCENE_CONDITIONS.season.options, season),
    weather: thunder ? "burza" : rainbow ? "tecza" : snow > 0.05 ? "snieg" : rain > 0.05 ? "deszcz" : fog > 0.3 ? "mgla" : clouds > 0.5 ? "chmury" : "slonce",
    wind: state.wind?.from === undefined ? undefined : (blowing ?? 3) < 0.5 ? "cisza" : (blowing ?? 3) > 14 ? "wichura" : ["polnoc", "wschod", "poludnie", "zachod"][Math.round(state.wind.from / 90) % 4],
    sun: !state.sun ? "noc" : (state.sky?.sun.altitude ?? 90) > 5 ? "dzien" : state.sky!.sun.azimuth < 180 ? "wschod" : "zachod",
    moon: ["now", "rosnie", "pelnia", "maleje"][Math.floor(((state.moonPhase ?? 0.5) + 0.125) % 1 * 4)],
    live: grid < -50 ? "sprzedaz" : grid > 50 ? "siec" : battery < -50 ? "bateria" : undefined,
    waste: Object.entries(SCENE_CONDITIONS.waste.options).find(([, { value }]) => value.join() === (state.waste ?? []).join())?.[0],
    panelSnow: state.panelSnow ? "tak" : "nie",
    festive: state.festive ? "tak" : "nie",
    fireworks: !state.fireworks ? "nie" : state.fireworks.strength > 0.5 ? "polnoc" : "wieczor",
  }
}

export function sceneOverrides(choice: SceneChoice) {
  const pick = <K extends SceneCondition>(key: K) => {
    const all: Record<string, { value: unknown }> = SCENE_CONDITIONS[key].options
    return all[choice[key] ?? ""]?.value as (typeof SCENE_CONDITIONS)[K]["options"][string]["value"] | undefined
  }
  return {
    temperature: choice.temperature ? Number(choice.temperature) : undefined,
    season: pick("season"), weather: pick("weather"), wind: pick("wind"), moonPhase: pick("moon"),
    live: pick("live"), festive: pick("festive"), fireworks: pick("fireworks"), panelSnow: pick("panelSnow"), household: pick("household"), waste: pick("waste"), septic: pick("septic"), water: pick("water"),
  }
}

const SEASON_MONTH: Record<Season, number> = { spring: 3, summer: 5, autumn: 9, winter: 11 }

export function previewSky(choice: SceneChoice, now: Date, place?: Place) {
  const { season, moonPhase } = sceneOverrides(choice)
  let at = new Date(now)
  if (season) at.setMonth(SEASON_MONTH[season], 21)
  const { sun } = choice
  if (sun && /^\d+$/.test(sun)) at.setHours(0, Number(sun), 0, 0)
  else if (sun) at = momentOf(sun as Moment, at, place)
  const sky = skyAt(at, place)
  if (moonPhase !== undefined) Object.assign(sky, { phase: moonPhase, moon: sunAt(new Date(at.getTime() - moonPhase * 86_400_000), place) })
  return { at, ...sky }
}

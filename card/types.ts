import type { Button } from "../src/utils/house-scene/building/plan"
import type { OldSettings } from "../src/utils/house-scene/house/adopt"
import type { House, HouseEntities, PersonSpec, PlacedItem, Triple, VacuumSpec } from "../src/utils/house-scene/house/format"
import type { ItemIcon } from "../src/utils/house-scene/house/item"
import type { Segment } from "../src/utils/house-scene/house/vacuum"
import type { Household, Presence, RoomDevice, SceneCamera, VacuumPose } from "../src/utils/house-scene/types"
import type { CalendarNews } from "./calendar"
import type { Past } from "./past"

export interface HassState { state: string; attributes: Record<string, any>; last_updated: string; last_changed?: string }
export interface Hass {
  states: Record<string, HassState>
  config: { latitude: number; longitude: number }
  callWS: <T>(message: Record<string, unknown>) => Promise<T>
  callService: (domain: string, service: string, data: Record<string, unknown>) => Promise<unknown>
  services?: Record<string, Record<string, unknown> | undefined>
  /** Stany są wymyślone: to nie jest prawdziwy Home Assistant. */
  samples?: boolean
}
/** Ustawienia karty: tylko to, co zależy od ekranu, na którym wisi. */
export interface ScreenConfig {
  type?: string
  /** Bateria tabletu na ścianie: poziom w procentach i czy się ładuje. */
  tablet_battery?: string
  tablet_charging?: string
  /** Tablet z Fully Kiosk: po ilu minutach bez dotykania ściemnić (0 = nigdy) i do ilu procent. */
  dim_after?: number
  dim_brightness?: number
  /** Głośność dzwonka 0–100 i godziny ciszy; bez nich dzwoni zawsze. */
  doorbell_volume?: number
  doorbell_quiet_from?: string
  doorbell_quiet_to?: string
  /** Dowolna wysokość CSS; bez niej karta wypełnia ekran pod paskiem Home Assistanta. */
  height?: string
}
/** Ustawienia ekranu razem z tym, co kreator zapisał w domu. */
export interface CardConfig extends ScreenConfig, HouseEntities {
  /** Światła według pokoi i miejsc na zewnątrz, wzięte z lamp w domu. */
  lights?: Record<string, string[] | string>
  buttons?: Button[]
  items?: PlacedItem[]
  people?: PersonSpec[]
  vacuum?: VacuumSpec
}
/** Polecenie z domku; `value` = jasność 0–1 albo temperatura. `gate` = brama wjazdowa: otwórz, zamknij albo zatrzymaj w ruchu. `wicket` = otwórz furtkę. `clean`, `pause`, `dock` = odkurzacz: sprzątaj, wstrzymaj, wróć do stacji. */
export interface RoomCommand { ids: string[]; do: "on" | "off" | "brightness" | "open" | "close" | "stop" | "temperature" | "run" | "gate" | "wicket" | "clean" | "pause" | "dock" | "mode"; value?: number; mode?: string; segments?: number[] }
/** `battery`: telefon, w procentach; null = nieznana. */
export interface FamilyMember { who: string; person: PersonSpec; name: string; battery: number | null }
/** Bateria tabletu: procenty i czy się ładuje. */
export interface TabletBattery { level: number; charging: boolean }
/** `operable`: brak = nie ma czym otworzyć, false = zamek nie odpowiada. */
export interface WicketView { open: boolean; operable?: boolean }
/** `battery` w procentach; null = nieznana. `pose`: gdzie robot i stacja stoją na planie. */
export interface VacuumView { id: string; name: string; text: string; available: boolean; battery: number | null; pose: VacuumPose; modes?: VacuumModes; rooms?: VacuumRooms }
/** Tryby sprzątania. `by`: co teraz decyduje o trybie zamiast nas; wybór trybu to wyłącza. */
export interface VacuumModes { now: string | null; all: string[]; ready: boolean; by?: "genius" | "rooms" }
/** Pokoje z mapy, na której robot teraz stoi. `queue`: co sprząta, po kolei, a `now`: gdzie jest. */
export interface VacuumRooms { level: "ground" | "upper" | null; all: Segment[]; ready: boolean; queue: number[]; now: number | null }
/** Jedno sprzątanie na liście: `at` to początek, a `null` oznacza trasę z mapy na żywo. */
export interface TrailRun { id: string; at: number | null; busy?: boolean }
/** Trasa robota w centymetrach planu. */
export interface TrailView { level: "ground" | "upper"; tracks: { kind: "vacuum" | "mop" | "both"; points: (readonly [number, number])[] }[]; area: number | null }
/** `picture`: adres bieżącego zdjęcia. */
export interface CameraView { id: string; name: string; available: boolean; picture?: string }
/** Scena albo skrypt na pasku; `at` = kiedy ostatnio ją uruchomiono (ms), 0 = nie wiadomo. */
export interface SceneView { id: string; name: string; at: number }
/** Miejsce obrazu w ramce domku, w pikselach. */
export interface PictureBox { left: number; top: number; width: number; height: number; radius: number }
/** O co domek pyta kartę. */
export type DataKind = "energy" | "scene" | "devices" | "car" | "heat_pump" | "water" | "weather"
/** Przycisk ustawiony w kreatorze; `camera` = nazwa obrazu do otwarcia. */
export interface ButtonView { id: string; view: "outside" | "ground" | "upper"; room?: string; camera?: string; does?: "gate" | "wicket" | "doorbell"; icon?: ItemIcon; zone?: string; device: RoomDevice }
/** Karta w kreatorze: gdzie ma się otworzyć i komu powiedzieć, co się w niej dzieje. */
export interface Place { view: "outside" | "ground" | "upper"; room: string | null; plan?: boolean; look?: { turn: number; tilt: 0 | 1 | 2 }; camera?: SceneCamera }
export interface Draft {
  /** Bez wpisu karta zaczyna od logo, a z wpisem od razu od tego miejsca. */
  start?: Place
  /** Gdzie teraz patrzy podgląd, który ta karta zaraz zastąpi. */
  latest: () => Place | undefined
  built: (now: () => Place) => void
  /** Przycisk przeciągnięty w podglądzie: [x, wysokość nad podłogą, z]. */
  place: (id: string, at: Triple) => void
  player?: { stop: () => void; show: (entity: string | undefined, box: PictureBox | null) => void; update: () => void }
}
export interface HouseHost {
  draft?: Draft
  /** Dom z pliku `house.json`: domek w ramce sam niczego nie pobiera. */
  house: House
  config: { festive?: boolean; testing?: boolean; fps?: boolean; rooms3d?: boolean; demo?: boolean; /** Mapy pokazują przykładowe dane: nie ma tu Home Assistanta. */ samples?: boolean; bell?: { volume?: number; from?: string; to?: string } }
  get: (what: DataKind) => Promise<unknown>
  /** Ustawia domek: karta woła to, gdy zmieni się któraś z encji. */
  changed?: () => void
  /** Nowa pogoda albo wiatr. */
  skyChanged?: () => void
  rooms: () => Record<string, RoomDevice[]>
  /** Menu pokoi ułożone w kreatorze; pozostałe karta układa sama. */
  menus: () => Record<string, RoomDevice[]>
  buttons: () => ButtonView[]
  /** Drzwi z czujnikiem: czy są otwarte. Gdy czujnik nie odpowiada, też są otwarte. */
  doors: () => Record<string, boolean>
  drivewayGate: () => RoomDevice | undefined
  /** Pozostałe bramy i garaże wolnostojące, według przycisków, które nimi ruszają. */
  gates: () => Record<string, RoomDevice>
  presence: () => Record<string, Presence>
  /** Sceny na pasek, w kolejności z kreatora. */
  scenes?: () => SceneView[]
  /** `family`: osoby z imieniem albo podpiętą encją; te widać na karcie. */
  household: () => Household & { family: FamilyMember[] }
  cameras: () => CameraView[]
  wicket: () => WicketView | undefined
  vacuum: () => VacuumView | undefined
  /** Sprzątania, których trasę da się pokazać, od najnowszego. */
  trails: () => TrailRun[]
  trail: (id: string) => Promise<TrailView>
  /** Ustawia domek: odkurzacz ruszył się albo zmienił stan. */
  vacuumChanged?: () => void
  /** Historia ostatniej doby. */
  travel: () => Promise<Past>
  /** Ile razy wykryto kogoś w pokojach od tej chwili (ms). */
  traffic: (from: number) => Promise<Record<string, number>>
  /** Historia czujników obecności od `from`, z której liczy się ruch w dowolnym oknie. Bez niej mapa zna tylko `traffic`. */
  visits?: (from: number) => Promise<(from: number, until: number) => Record<string, number>>
  /** Przykładowe temperatury pokoi; z prawdziwym Home Assistantem ich nie ma, są w `rooms`. */
  temperatures?: () => Record<string, number>
  /** Wydarzenia i wywozy śmieci na najbliższe dni. */
  calendar: () => Promise<CalendarNews>
  /** Ustawia domek: zmienił się kalendarz albo termin wywozu. */
  calendarChanged?: () => void
  /** Dzwonek przez Fully Kiosk; funkcje oddają `false`, gdy karta w nim nie działa. */
  bell: { begin: (volume: number) => boolean; strike: () => boolean; end: () => void }
  /** Ustawia domek: ktoś zadzwonił domofonem. */
  ring?: () => void
  /** Kładzie obraz na żywo w tym miejscu; `null` go wyłącza. */
  showCamera: (id: string | null, box: PictureBox | null) => void
  /** null = niepodpięta albo czujnik nie odpowiada. */
  tablet: () => TabletBattery | null
  /** Ustawia domek: zmieniła się bateria tabletu. */
  tabletChanged?: () => void
  /** Okno osoby z Home Assistanta, razem z mapą. */
  showPerson: (who: FamilyMember["who"]) => void
  /** Okno encji z Home Assistanta: termostat albo wykres termometru. */
  showMore: (id: string) => void
  /** Ktoś dotyka domku. */
  active?: () => void
  /** Ustawia domek: ekran się ściemnił albo rozjaśnił. */
  dimmed?: (on: boolean) => void
  act: (command: RoomCommand) => Promise<unknown>
  /** Ustawia domek: zmiana w pokojach dochodzi od razu, bez czekania na resztę. */
  roomsChanged?: () => void
}

/** To, czego z Home Assistanta potrzebuje panel z kreatorem. */
export interface PanelHass extends Hass { language?: string; panels?: Record<string, { config?: { _panel_custom?: { module_url?: string } } | null } | undefined>; fetchWithAuth: (path: string, init?: object) => Promise<Response> }
/** Co strona Home Assistanta daje kreatorowi w ramce. */
export interface CreatorHost {
  language: string
  fetch: (path: string, init?: object) => Promise<Response>
  /** Encje, które można podpiąć do przedmiotu. */
  entities: () => { id: string; name: string }[]
  hass: () => Hass
  /** Ustawia kreator: zmienił się stan którejś z encji. */
  changed?: () => void
  /** Ustawienia karty z dashboardu; puste, gdy karty jeszcze nigdzie nie ma. */
  config: () => Promise<ScreenConfig & OldSettings>
  /** Okno encji z Home Assistanta. */
  more: (id: string) => void
  showCamera: (entity: string | undefined, box: PictureBox | null) => void
  /** Otwiera menu boczne: na telefonie inaczej nie da się wyjść z kreatora. */
  menu: () => void
  /** Zmiana czekająca na zapis; null = wszystko zapisane. */
  draft: (body: string | null) => void
}

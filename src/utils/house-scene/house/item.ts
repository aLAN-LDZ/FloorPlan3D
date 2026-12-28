/**
 * Zapis przedmiotu: `library/<nazwa>/item.json`. Przedmiot to opis brył, nigdy program, więc można go bezpiecznie wziąć od kogoś obcego.
 *
 * Centymetry. Przód patrzy w stronę +z, `at` = środek bryły [x w prawo, h w górę, z do przodu].
 * `mount: wall` = zero leży w środku tylnej krawędzi (przy ścianie), `floor` = w środku przedmiotu.
 */
export type Triple = readonly [number, number, number]
export type Pair = readonly [number, number]
/** Fakturę wybiera się z listy w `finishes.ts`. */
export type Texture = "chevron" | "veneer" | "planks" | "bricks" | "bricksBump" | "slab" | "quartz" | "weave" | "knobbly" | "uprights" | "uprightsBump" | "birds" | "lemons" | "desktop" | "editor" | "poster1" | "poster2" | "poster3"

/** Przeciętny kolor faktury: na przekroju ściany i na rzucie w kreatorze, gdzie samej faktury nie widać. */
export const TONES: Partial<Record<Texture, string>> = {
  chevron: "#b08f66", veneer: "#877158", planks: "#a97c4b", bricks: "#3f4a35", slab: "#b9ae9d", quartz: "#c9c2b7", uprights: "#2f4a38", birds: "#d3cabe", lemons: "#efece6",
}
export const toneOf = ({ map, color }: LookSpec) => (map && color.toLowerCase() === "#ffffff" ? TONES[map] : undefined) ?? color

export interface LookSpec {
  color: string
  /** Rysunek na powierzchni i wypukłości; `tile` = ile centymetrów ma jedno powtórzenie. */
  map?: Texture
  bump?: Texture
  relief?: number
  tile?: number
  /** 0–1: chropowatość, metal, połysk lakieru. */
  rough?: number
  metal?: number
  gloss?: number
  /** Cienka powierzchnia widoczna z obu stron: liść, tkanina. */
  thin?: boolean
  /** Świeci razem z lampą w pokoju: kinkiet, podświetlenie lustra. Kolor i faktura nie mają wtedy znaczenia. */
  light?: boolean
}
interface Base {
  look: string
  at: Triple
  /** Obrót w stopniach wokół x, h, z. */
  turn?: Triple
  scale?: Triple
  /** Drobiazg: rysowany tylko od środka, bez cienia. */
  detail?: boolean
  /** Należy do ściany: okładzina, ościeże, coś, co na niej wisi. Na rzucie z góry ścina się razem z nią, a reszta przedmiotu stoi w całości. */
  built?: boolean
}
export type PartSpec = Base & (
  | { shape: "box"; size: Triple }
  /** Miękka bryła: `round` = zaokrąglenie, `puff` = wybrzuszenie góry, `pinch` = ściągnięte rogi. */
  | { shape: "soft"; size: Triple; round?: number; puff?: number; pinch?: number; fine?: number }
  | { shape: "cylinder"; radius: number; foot?: number; height: number; sides?: number; axis?: "x" | "z" }
  | { shape: "sphere"; radius: number }
  | { shape: "ring"; radius: number; thick: number }
  /** Bryła obrotowa: profil [promień, wysokość] od dołu; `at` = środek podstawy. */
  | { shape: "lathe"; profile: readonly Pair[]; sides?: number; /** 0–1: nieregularna, jak wykuta z kamienia. */ wobble?: number }
  /** Płyta o dowolnym obrysie [x, z]; `at` = zero obrysu na spodzie, `edge` = sfazowana krawędź, `taper` 0–1 = o ile zwęża się ku dołowi, licząc od zera. */
  | { shape: "plate"; outline: readonly Pair[]; height: number; edge?: number; taper?: number }
  /** Rurka przez kolejne punkty, liczone od `at`. */
  | { shape: "pipe"; points: readonly Triple[]; radius: number; sides?: number; steps?: number; closed?: boolean; tight?: boolean }
  /** Płaski obrazek z całą fakturą, patrzy w +z. `bend` = o ile centymetrów boki wychodzą do przodu, jak w wygiętym monitorze. */
  | { shape: "picture"; size: Pair; bend?: number }
  /** Zasłona w fałdach: szerokość i wysokość; `at` = środek dołu. */
  | { shape: "drape"; size: Pair; seed: number }
  /** Roślina; `at` = skąd wyrasta, `stem` = kolor łodyg. */
  | { shape: "plant"; kind: "fronds" | "bush"; stem: string; tall: number; spread: number; count: number; long: number; wide: number; droop?: number; bare?: number; seed: number }
)
/** Części, które coś robią: szyba, prawdziwe lustro (grubość 0, patrzy w +z) i ogień, gdy z komina leci dym. */
export type LiveSpec = { shape: "glass"; at: Triple; size: Triple } | { shape: "mirror"; at: Triple; size: Triple; round?: boolean } | { shape: "fire"; at: Triple; size: Triple }
  /** Ekran, który świeci, gdy telewizor w pokoju jest włączony. */
  | { shape: "screen"; at: Triple; size: Triple }

/** Obrazek w panelu i w menu pokoju. */
export type ItemIcon = "box" | "wind" | "fan" | "power" | "plug" | "lightbulb" | "tv" | "flame" | "droplet" | "thermometer" | "washer" | "printer" | "speaker" | "camera" | "car"

export type DeviceGroup = "cameras" | "gates" | "sensors" | "cars" | "heating" | "utilities" | "home"

export interface Item {
  name: { pl: string; en: string }
  category: "living" | "dining" | "kitchen" | "bathroom" | "bedroom" | "office" | "utility" | "garage" | "storage" | "decor" | "pets"
  /** Urządzenie: w kreatorze jest pod „Urządzenia”, w tym typie, a nie pod „Meble”. */
  device?: DeviceGroup
  mount: "wall" | "floor"
  /** Szerokość, głębokość, wysokość. */
  size: Triple
  author: string
  license: string
  icon?: ItemIcon
  looks: Record<string, LookSpec>
  parts: (PartSpec | LiveSpec)[]
}

/** Rodzaje encji, które można podpiąć do przedmiotu. */
export const ITEM_DOMAINS = ["light", "switch", "input_boolean", "fan", "media_player", "cover", "climate", "scene", "script", "button", "input_button", "sensor", "binary_sensor"]
/** Rodzaje encji dla przycisku. Czujnik pokazuje swoją wartość. */
export const BUTTON_DOMAINS = ["light", "switch", "input_boolean", "fan", "media_player", "cover", "scene", "script", "button", "input_button", "camera", "climate", "sensor", "binary_sensor"]

import { SIGHTS, SPACES } from "../src/utils/house-scene/building/plan"
import type { House } from "../src/utils/house-scene/house/format"
import type { TrailRun, TrailView } from "./types"

const HOUR_MS = 3_600_000
const [EDGE, STEP] = [18, 20]
const SKIPPED = ["garage", "stairs"]
const MEASURED = SPACES.map((rooms) => (rooms.find(({ kind }) => kind === "living") ?? rooms[0]!).id)

export function createSamples(house: () => House) {
  const started = Date.now()
  const runs = [{ level: "ground", ago: 3 }, { level: "upper", ago: 27 }] as const
  const roomsOn = (level: string) => house().levels.find((one) => one.id === level)?.rooms.filter(({ kind }) => !SKIPPED.includes(kind)) ?? []
  const found = () => runs.filter(({ level }) => roomsOn(level).length)
  const trails = (): TrailRun[] => found().map(({ level, ago }) => ({ id: level, at: started - ago * HOUR_MS }))
  async function trail(id: string): Promise<TrailView> {
    const { level } = found().find((one) => one.level === id)!
    const tracks = roomsOn(level).flatMap(({ kind, inside }) => inside.flatMap(([x0, x1, z0, z1]): TrailView["tracks"] => {
      const points: [number, number][] = []
      for (let x = x0 + EDGE, turn = 0; x <= x1 - EDGE; x += STEP, turn++) points.push(...([[x, z0 + EDGE], [x, z1 - EDGE]] as [number, number][])[turn % 2 ? "reverse" : "slice"]())
      return points.length && z1 - z0 > 2 * EDGE ? [{ kind: kind === "bedroom" || kind === "living" ? "vacuum" : "both", points }] : []
    }))
    return { level, tracks, area: null }
  }
  const traffic = async (): Promise<Record<string, number>> => Object.fromEntries([...house().levels.flatMap(({ rooms }) => rooms.map(({ id }, i) => [id, 3 + ((i * 7) % 15)])), ...(house().outside.zones ?? []).map(({ id }, i) => [id, 2 + ((i * 5) % 9)]), ...SIGHTS.filter(({ sensors }) => sensors).map(({ id }, i) => [id, 2 + ((i * 7) % 9)])])
  const temperatures = (): Record<string, number> => Object.fromEntries(house().levels.flatMap(({ rooms }) => rooms.flatMap(({ id, kind }, i) => (MEASURED.includes(id) ? [[id, kind === "garage" ? 15.5 : kind === "bathroom" ? 24.5 : 19 + ((i * 5) % 9) / 2]] : []))))
  return { trails, trail, traffic, temperatures }
}

import { toneOf, type Item } from "../src/utils/house-scene/house/item"

const cache = new WeakMap<Item, string>()
const n = (value: number) => Math.round(value * 10) / 10
export function topView(item: Item): string {
  const ready = cache.get(item)
  if (ready !== undefined) return ready
  const drawn: { top: number; svg: string }[] = []
  for (const part of item.parts) {
    if (["glass", "mirror", "fire", "screen", "picture"].includes(part.shape) || !("look" in part)) continue
    const look = item.looks[part.look]
    const color = look && toneOf(look)
    if (!color || !/^#[0-9a-f]{6}$/i.test(color)) continue
    const [x, h, z] = part.at.map(Number) as [number, number, number]
    const [sx, , sz] = (part.scale ?? [1, 1, 1]).map(Number) as [number, number, number]
    const style = `fill="${color}" stroke="#000" stroke-opacity=".35" stroke-width=".6" transform="translate(${n(x)} ${n(z)}) rotate(${n(-(Number(part.turn?.[1]) || 0))})"`
    const box = (w: number, d: number, round = 0) => `<rect x="${n(-w / 2)}" y="${n(-d / 2)}" width="${n(w)}" height="${n(d)}" rx="${round}" ${style}/>`
    const oval = (r: number) => `<ellipse rx="${n(r * sx)}" ry="${n(r * sz)}" ${style}/>`
    let [top, svg] = [h, ""]
    if (part.shape === "box" || part.shape === "soft") [top, svg] = [h + part.size[1] / 2, box(part.size[0] * sx, part.size[2] * sz, part.shape === "soft" ? Math.min(5, part.size[0] / 4, part.size[2] / 4) : 0)]
    else if (part.shape === "cylinder") [top, svg] = part.axis ? [h + part.radius, part.axis === "x" ? box(part.height, part.radius * 2) : box(part.radius * 2, part.height)] : [h + part.height / 2, oval(Math.max(part.radius, part.foot ?? 0))]
    else if (part.shape === "sphere") [top, svg] = [h + part.radius, oval(part.radius)]
    else if (part.shape === "lathe") [top, svg] = [h + Math.max(...part.profile.map((one) => one[1])), oval(Math.max(...part.profile.map((one) => one[0])))]
    else if (part.shape === "plate") [top, svg] = [h + part.height, `<path d="M${part.outline.map(([px, pz]) => `${n(Number(px))} ${n(Number(pz))}`).join("L")}Z" ${style}/>`]
    else if (part.shape === "drape") [top, svg] = [h + part.size[1], box(part.size[0], 8, 3)]
    else if (part.shape === "plant") [top, svg] = [h + part.tall, `<circle r="${n(part.spread * 0.85)}" ${style} fill-opacity=".8"/>`]
    if (svg) drawn.push({ top, svg })
  }
  const all = drawn.sort((a, b) => a.top - b.top).map(({ svg }) => svg).join("")
  cache.set(item, all)
  return all
}
export const frameOf = ({ size: [w, d], mount }: Item) => [-w / 2, mount === "wall" ? 0 : -d / 2, w, d] as const
export const lowFirst = <T extends { item: string }>(all: readonly T[], library: Record<string, Item>) => { const low = ({ item }: T) => (library[item]?.size[2] ?? 99) <= 5; return [...all.filter(low), ...all.filter((one) => !low(one))] }

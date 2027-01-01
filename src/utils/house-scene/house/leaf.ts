import type { OpeningSpec, RoomKind } from "./format"

export const OUTSIDE = "outside"
type Beside = { id: string; kind: RoomKind } | undefined
export interface Swing { hinge: "start" | "end"; side: -1 | 1 }
export function swingOf(one: Pick<OpeningSpec, "kind" | "hinge" | "into">, axis: "x" | "z", [a, b]: readonly [Beside, Beside], main: boolean): Swing {
  const garage = a?.kind === "garage"
  const usual: Swing = one.kind === "passage" ? { hinge: garage === (axis === "z") ? "end" : "start", side: garage ? -1 : 1 }
    : one.kind === "entry" || one.kind === "sliding" ? { hinge: "start", side: main ? 1 : a ? -1 : 1 } : { hinge: "start", side: 1 }
  const side = one.into === OUTSIDE ? (a ? 1 : -1) : one.into && one.into === a?.id ? -1 : one.into && one.into === b?.id ? 1 : usual.side
  return { hinge: one.hinge ?? usual.hinge, side }
}
export const hangOf = (axis: "x" | "z", { hinge, side }: Swing, along: number, deep: number) => axis === "x"
  ? { at: [along, deep] as const, flip: [hinge === "end", side < 0] as const, turn: 0 }
  : { at: [deep, along] as const, flip: [hinge === "end", side > 0] as const, turn: -Math.PI / 2 }
export const leafOf = ({ kind, width, leaf = 100 }: Pick<OpeningSpec, "kind" | "width" | "leaf">) => (kind === "entry" && width > leaf + 15 ? leaf : width)
export function panesOf({ kind, width, posts, panes = kind === "sliding" ? 2 : 1 }: Pick<OpeningSpec, "kind" | "width" | "posts" | "panes">): number[] {
  return posts ? [0, ...posts, width] : Array.from({ length: panes + 1 }, (_, i) => (i * width) / panes)
}
export function wingsOf(one: Pick<OpeningSpec, "kind" | "width" | "posts" | "panes" | "swing" | "wings" | "hinge">, corner: readonly [boolean, boolean] = [false, false]): Swing["hinge"][] {
  if (one.kind !== "sliding" || !one.swing) return []
  const free = (["start", "end"] as const).filter((_, i) => !corner[i])
  const single = one.wings === 1 || panesOf(one).length < 3
  return single ? (free.includes(one.hinge ?? "start") ? [one.hinge ?? "start"] : free.slice(0, 1)) : free
}

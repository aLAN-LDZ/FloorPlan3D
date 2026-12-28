import { shallowRef, type Ref } from "vue"
import type { DataKind, HouseHost } from "../card/types"

export const host = (window.frameElement as { houseHost?: HouseHost } | null)?.houseHost
export const config = host?.config ?? {}

export const ask = <T>(what: DataKind) =>
  (host ? host.get(what) : Promise.reject(new Error("Domek działa tylko wewnątrz karty"))) as Promise<T>

const states = new Map<string, Ref<unknown>>()
export function useState<T>(key: string, init: () => T) {
  if (!states.has(key)) states.set(key, shallowRef(init()) as Ref<unknown>)
  return states.get(key) as Ref<T>
}

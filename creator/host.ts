import type { CreatorHost } from "../card/types"

export const host = (window.frameElement as { creatorHost?: CreatorHost } | null)?.creatorHost
const HEADERS = { "x-floorplan3d": "1" }
export const ask = (path: string, init: { method?: string; headers?: Record<string, string>; body?: BodyInit } = {}) =>
  (host ? host.fetch(path, init) : fetch(`/api/${path}`, { ...init, headers: { ...HEADERS, ...init.headers } }))

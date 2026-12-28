import { ref, watchEffect } from "vue"
import en from "../locales/en.json"
import pl from "../locales/pl.json"
import { host } from "./host"

export const LANGUAGES = { pl: "Polski", en: "English" } as const
export type Language = keyof typeof LANGUAGES
type Tree = { [key: string]: string | Tree }
const ALL: Record<Language, Tree> = { pl, en }
const KEY = "floorplan3d.language"
const stored = localStorage.getItem(KEY) ?? (host?.language ?? navigator.language).slice(0, 2)
export const language = ref<Language>(stored in ALL ? (stored as Language) : "en")
watchEffect(() => {
  localStorage.setItem(KEY, language.value)
  document.documentElement.lang = language.value
})
const find = (tree: Tree, key: string) => key.split(".").reduce<string | Tree | undefined>((at, part) => (typeof at === "object" ? at[part] : undefined), tree)
export function t(key: string, values: Record<string, string | number> = {}) {
  const text = [ALL[language.value], ALL.en].map((tree) => find(tree, key)).find((one) => typeof one === "string") as string | undefined
  return (text ?? key).replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""))
}

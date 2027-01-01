/** Co wykryła kamera: typ zdarzenia z Home Assistanta na nazwę i ikonę. */
const KNOWN: [match: RegExp, id: string, name: string, icon: string][] = [
  [/plate/, "plate", "Tablica", "i-lucide-rectangle-ellipsis"],
  [/face/, "face", "Twarz", "i-lucide-scan-face"],
  [/person|human/, "person", "Osoba", "i-lucide-person-standing"],
  [/vehicle|car$/, "vehicle", "Auto", "i-lucide-car"],
  [/animal|pet|dog|cat/, "animal", "Zwierzę", "i-lucide-paw-print"],
  [/package/, "package", "Paczka", "i-lucide-package"],
  [/ring/, "ring", "Dzwonek", "i-lucide-bell-ring"],
  [/motion/, "motion", "Ruch", "i-lucide-activity"],
]
export function detectionOf(kind: string) {
  const [, id, name, icon] = KNOWN.find(([match]) => match.test(kind.toLowerCase())) ?? [null, null, kind.replaceAll("_", " "), "i-lucide-radar"]
  return { id, name, icon }
}

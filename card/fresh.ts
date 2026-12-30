const KEY = "floorplan3d.reloaded"
const folderOf = (path: string) => new URL("./", new URL(path, location.origin)).pathname

export const isOutdated = (installed: string | undefined, running: string) => !!installed && folderOf(installed) !== folderOf(running)
export function reloadOnce(installed: string) {
  const wanted = folderOf(installed)
  try {
    if (sessionStorage.getItem(KEY) === wanted) return false
    sessionStorage.setItem(KEY, wanted)
  } catch { return false }
  location.reload()
  return true
}

import { host } from "../../app/shims"
import type { PastMoment } from "../../card/past"
import type { ButtonView, CameraView, FamilyMember, RoomCommand, SceneView, VacuumView, WicketView } from "../../card/types"
import type { Household, Presence, RoomDevice } from "~/utils/house-scene"

const CONFIRM_MS = 4000

export function useRooms(past: () => PastMoment | null) {
  const real = shallowRef<Record<string, RoomDevice[]>>({})
  const guesses = shallowRef<Record<string, Partial<RoomDevice>>>({})
  const failed = ref("")
  const presence = shallowRef<Record<string, Presence>>({})
  const doors = shallowRef<Record<string, boolean>>({})
  const drivewayGate = shallowRef<RoomDevice>()
  const gates = shallowRef<Record<string, RoomDevice>>({})
  const household = shallowRef<Household & { family: FamilyMember[] }>()
  const wicket = shallowRef<WicketView>()
  const vacuum = shallowRef<VacuumView>()
  const menusNow = shallowRef<Record<string, RoomDevice[]>>({})
  const buttonsNow = shallowRef<ButtonView[]>([])
  const cameras = shallowRef<CameraView[]>([])
  const scenes = shallowRef<SceneView[]>([])
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  let failure: ReturnType<typeof setTimeout> | undefined
  /** Encja `event` nie zgłasza końca wykrycia, więc widok sam pyta jeszcze raz, gdy ono wygaśnie. */
  let expiry: ReturnType<typeof setTimeout> | undefined

  const guessed = (one: RoomDevice): RoomDevice => ({ ...one, ...guesses.value[one.id], ...(one.members ? { members: one.members.map(guessed) } : {}) })
  const rooms = computed(() => Object.fromEntries(Object.entries(real.value).map(([room, all]) => [room, all.map(guessed)])))

  const menus = computed(() => Object.fromEntries(Object.entries(menusNow.value).map(([room, all]) => [room, all.map(guessed)])))
  const buttons = computed(() => buttonsNow.value.map((one) => ({ ...one, device: guessed(one.device) })))

  function forget(id: string) {
    clearTimeout(timers.get(id))
    timers.delete(id)
    const { [id]: _, ...rest } = guesses.value
    guesses.value = rest
  }
  const look = () => { vacuum.value = host?.vacuum() }
  function refresh() {
    if (!host) return
    look()
    real.value = host.rooms()
    menusNow.value = host.menus()
    buttonsNow.value = host.buttons()
    doors.value = host.doors()
    presence.value = host.presence()
    clearTimeout(expiry)
    const until = Math.min(...Object.values(presence.value).map((one) => one.until ?? Infinity))
    if (until < Infinity) expiry = setTimeout(refresh, Math.max(until - Date.now(), 0) + 100)
    drivewayGate.value = host.drivewayGate()
    gates.value = host.gates()
    household.value = host.household()
    cameras.value = host.cameras()
    scenes.value = host.scenes?.() ?? []
    wicket.value = host.wicket()
    for (const one of [...Object.values(real.value).flat(), ...Object.values(menusNow.value).flat(), ...buttonsNow.value.map(({ device }) => device)].flatMap((device) => [device, ...device.members ?? []])) {
      const guess = guesses.value[one.id]
      if (guess && (guess.on === undefined || guess.on === one.on) && (guess.level === undefined || Math.abs(guess.level - (one.level ?? 0)) < 0.02) && (guess.target === undefined || guess.target === one.target)) forget(one.id)
    }
  }
  async function act(command: RoomCommand, guess?: Partial<RoomDevice>) {
    if (!host || past()) return
    if (guess) {
      guesses.value = { ...guesses.value, ...Object.fromEntries(command.ids.map((id) => [id, { ...guesses.value[id], ...guess }])) }
      for (const id of command.ids) {
        clearTimeout(timers.get(id))
        timers.set(id, setTimeout(() => forget(id), CONFIRM_MS))
      }
    }
    try {
      await host.act(command)
      failed.value = ""
    } catch {
      command.ids.forEach(forget)
      failed.value = "Home Assistant nie wykonał polecenia"
      clearTimeout(failure)
      failure = setTimeout(() => { failed.value = "" }, 5000)
    }
  }
  function toggle(devices: RoomDevice[]) {
    const ready = devices.filter((one) => one.available)
    if (!ready.length) return
    const on = !ready.some((one) => one.on)
    act({ ids: ready.map(({ id }) => id), do: on ? "on" : "off" }, { on })
  }

  onMounted(() => {
    refresh()
    if (host) Object.assign(host, { roomsChanged: refresh, vacuumChanged: look })
  })
  onBeforeUnmount(() => {
    if (host) host.roomsChanged = host.vacuumChanged = undefined
    timers.forEach(clearTimeout)
    clearTimeout(failure)
    clearTimeout(expiry)
  })
  const then = <K extends "rooms" | "doors" | "drivewayGate" | "gates" | "presence" | "household">(key: K, now: { value: PastMoment[K] | undefined }) => computed(() => (past() ? past()![key] : now.value))
  return {
    rooms: computed(() => past()?.rooms ?? rooms.value), doors: then("doors", doors), drivewayGate: then("drivewayGate", drivewayGate), gates: then("gates", gates),
    presence: then("presence", presence), household: then("household", household), cameras, scenes, wicket, vacuum, menus, buttons, act, toggle, failed,
  }
}

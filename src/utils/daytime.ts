export interface Place { lat: number; lon: number }
export interface SkySpot { altitude: number; azimuth: number }
export interface Sky { sun: SkySpot; moon: SkySpot; phase: number }

const POLAND: Place = { lat: 52, lon: 19 }
const RAD = Math.PI / 180
const TILT = 23.439 * RAD
const sin = (degrees: number) => Math.sin(degrees * RAD)
const cos = (degrees: number) => Math.cos(degrees * RAD)
const daysOf = (date: Date) => date.getTime() / 86_400_000 - 10_957.5

function above(days: number, { lat, lon }: Place, longitude: number, latitude = 0): SkySpot {
  const declination = Math.asin(sin(latitude) * Math.cos(TILT) + cos(latitude) * Math.sin(TILT) * sin(longitude))
  const ascension = Math.atan2(sin(longitude) * Math.cos(TILT) - Math.tan(latitude * RAD) * Math.sin(TILT), cos(longitude))
  const hour = (280.46062 + 360.98564737 * days + lon) * RAD - ascension
  return {
    altitude: Math.asin(sin(lat) * Math.sin(declination) + cos(lat) * Math.cos(declination) * Math.cos(hour)) / RAD,
    azimuth: (Math.atan2(Math.sin(hour), Math.cos(hour) * sin(lat) - Math.tan(declination) * cos(lat)) / RAD + 180) % 360,
  }
}

const sunLongitude = (days: number) => {
  const mean = 357.529 + 0.98560028 * days
  return 280.459 + 0.98564736 * days + 1.915 * sin(mean) + 0.02 * sin(2 * mean)
}
export const sunAt = (date: Date, place = POLAND): SkySpot => above(daysOf(date), place, sunLongitude(daysOf(date)))

export function skyAt(date: Date, place = POLAND): Sky {
  const days = daysOf(date)
  const sunny = sunLongitude(days)
  const anomaly = 134.963 + 13.064993 * days
  const apart = 297.85 + 12.190749 * days
  const node = 93.272 + 13.22935 * days
  const longitude = 218.316 + 13.176396 * days + 6.289 * sin(anomaly) + 1.274 * sin(2 * apart - anomaly) + 0.658 * sin(2 * apart)
    + 0.214 * sin(2 * anomaly) - 0.186 * sin(357.529 + 0.98560028 * days) - 0.114 * sin(2 * node)
  const moon = above(days, place, longitude, 5.128 * sin(node) + 0.281 * sin(anomaly + node) + 0.278 * sin(anomaly - node))
  moon.altitude -= 0.95 * cos(moon.altitude)
  return { sun: above(days, place, sunny), moon, phase: (((longitude - sunny) % 360 + 360) % 360) / 360 }
}

export const isDaytime = ({ altitude }: SkySpot): boolean => altitude > -0.833

export type Moment = "wschod" | "dzien" | "zachod" | "noc"
export function momentOf(moment: Moment, date: Date, place = POLAND): Date {
  const day = Array.from({ length: 288 }, (_, i) => {
    const at = new Date(date)
    at.setHours(0, i * 5, 0, 0)
    return { at, altitude: sunAt(at, place).altitude }
  })
  const [low, high] = [day.reduce((a, b) => (b.altitude < a.altitude ? b : a)), day.reduce((a, b) => (b.altitude > a.altitude ? b : a))]
  const lowSun = day.filter(({ altitude }) => altitude > 1.5)
  return { noc: low, dzien: high, wschod: lowSun[0] ?? high, zachod: lowSun.at(-1) ?? high }[moment].at
}

import type { Stage } from "../stage"
import { seeded } from "./shapes"

type Draw = CanvasRenderingContext2D

function wrapped(g: Draw, s: number, x: number, y: number, reach: number, draw: () => void) {
  for (const dx of [-s, 0, s]) {
    for (const dy of [-s, 0, s]) {
      if (x + dx < -reach || x + dx > s + reach || y + dy < -reach || y + dy > s + reach) continue
      g.save()
      g.translate(x + dx, y + dy)
      draw()
      g.restore()
    }
  }
}
function leaf(g: Draw, long: number, wide: number) {
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(long / 2, -wide, long, 0)
  g.quadraticCurveTo(long / 2, wide, 0, 0)
}
function grain(g: Draw, x: number, y: number, w: number, h: number, count: number, ink: string) {
  g.strokeStyle = ink
  for (let i = 0; i < count; i++) {
    const at = x + Math.random() * w
    const sway = (Math.random() - 0.5) * 8
    g.beginPath()
    g.moveTo(at, y)
    g.bezierCurveTo(at + sway, y + h * 0.3, at - sway, y + h * 0.7, at, y + h)
    g.stroke()
  }
}

function once<T>(make: () => T) {
  let made: T | undefined
  return () => (made ??= make())
}

export function createFinishes({ texture }: Stage) {
  const random = seeded(7)
  const herringbone = (relief: boolean) => texture(1024, [1, 1], (g, s) => {
    const [columns, planks] = [4, 10]
    const [w, h] = [s / columns, s / planks]
    for (let c = 0; c < columns; c++) {
      const tones = Array.from({ length: planks }, () => `hsl(${31 + Math.random() * 4} ${21 + Math.random() * 5}% ${53 + Math.random() * 5}%)`)
      const rise = c % 2 ? w * 0.8 : -w * 0.8
      g.save()
      g.beginPath()
      g.rect(c * w, 0, w, s)
      g.clip()
      for (let i = -6; i < planks + 6; i++) {
        g.beginPath()
        g.moveTo(c * w, i * h)
        g.lineTo((c + 1) * w, i * h + rise)
        g.lineTo((c + 1) * w, (i + 1) * h + rise)
        g.lineTo(c * w, (i + 1) * h)
        g.closePath()
        g.fillStyle = relief ? `hsl(0 0% ${74 + ((i + planks) % planks) * 2}%)` : tones[(i + planks) % planks]!
        g.fill()
        g.strokeStyle = relief ? "#000" : "rgba(80,58,36,0.32)"
        g.lineWidth = relief ? 2.5 : 1.5
        g.stroke()
        for (let k = 0; k < 16; k++) {
          const at = (i + random()) * h
          g.strokeStyle = relief ? `rgba(0,0,0,${0.05 + random() * 0.1})` : `rgba(${random() < 0.3 ? "255,235,205" : "105,70,35"},${0.05 + random() * 0.1})`
          g.lineWidth = 0.6 + random() * 1.6
          g.beginPath()
          g.moveTo(c * w, at)
          g.bezierCurveTo((c + 0.3) * w, at + rise * 0.3 + random() * 6 - 3, (c + 0.7) * w, at + rise * 0.7 + random() * 6 - 3, (c + 1) * w, at + rise)
          g.stroke()
        }
      }
      g.restore()
      g.fillStyle = relief ? "#000" : "rgba(80,58,36,0.32)"
      g.fillRect(c * w - 1, 0, 2, s)
    }
  }, !relief)
  const chevron = once(() => herringbone(false))
  const chevronBump = once(() => herringbone(true))
  const veneer = once(() => texture(1024, [1, 1], (g, s) => {
    g.fillStyle = "#877158"
    g.fillRect(0, 0, s, s)
    grain(g, 0, 0, s, s, 260, "rgba(90,55,22,0.1)")
    grain(g, 0, 0, s, s, 120, "rgba(255,228,190,0.09)")
    for (const [middle, wide] of [[0.27, 0.13], [0.76, 0.1]] as const) {
      for (let i = 0; i < 11; i++) {
        const [half, top] = [wide * s * (0.12 + i * 0.09), s * (0.62 - i * 0.055)]
        g.strokeStyle = `rgba(88,52,20,${0.2 - i * 0.011})`
        g.lineWidth = 2.6 - i * 0.12
        g.beginPath()
        g.moveTo(middle * s - half, s)
        g.bezierCurveTo(middle * s - half * 0.9, top + s * 0.18, middle * s - half * 0.35, top, middle * s, top)
        g.bezierCurveTo(middle * s + half * 0.35, top, middle * s + half * 0.9, top + s * 0.18, middle * s + half, s)
        g.stroke()
      }
    }
    g.fillStyle = "rgba(70,40,15,0.22)"
    for (let i = 0; i < 2600; i++) g.fillRect(random() * s, random() * s, 1, 4 + random() * 12)
  }))
  const planks = once(() => texture(1024, [1, 1], (g, s) => {
    const columns = 8
    const w = s / columns
    for (let c = 0; c < columns; c++) {
      const [joint, slope] = [((c * 0.37) % 1) * s, c % 2 ? w : -w]
      const tones = [0, 1].map(() => `hsl(${33 + Math.random() * 3} ${28 + Math.random() * 5}% ${46 + Math.random() * 8}%)`)
      g.save()
      g.beginPath()
      g.rect(c * w, 0, w, s)
      g.clip()
      for (let i = -3; i < 5; i++) {
        const y = joint + (i * s) / 2
        g.beginPath()
        g.moveTo(c * w, y)
        g.lineTo((c + 1) * w, y + slope)
        g.lineTo((c + 1) * w, y + slope + s / 2)
        g.lineTo(c * w, y + s / 2)
        g.closePath()
        g.fillStyle = tones[(i + 4) % 2]!
        g.fill()
      }
      grain(g, c * w, 0, w, s, 12, "rgba(95,58,22,0.18)")
      g.restore()
      g.fillStyle = "rgba(80,50,20,0.3)"
      g.fillRect(c * w - 1, 0, 1.5, s)
    }
  }))
  const glazed = (columns: number, rows: number, shift: boolean, hue: number, depth: number, light: number, relief = false) => texture(1024, [1, 1], (g, s) => {
    const [w, h] = [s / columns, s / rows]
    g.fillStyle = relief ? "#000" : "#56604f"
    g.fillRect(0, 0, s, s)
    for (let row = 0; row < rows; row++) {
      for (let c = 0; c < columns; c++) {
        const x = c * w + (shift && row % 2 ? w / 2 : 0)
        g.fillStyle = `hsl(${hue + Math.random() * 14} ${depth + Math.random() * 6}% ${light + Math.random() * 6}%)`
        if (relief) g.fillStyle = "#b8b8b8"
        const spots = Array.from({ length: 7 }, () => [random(), random(), random(), random()] as const)
        for (const at of [x, x - s]) {
          g.save()
          g.beginPath()
          g.roundRect(at + 2.5, row * h + 2.5, w - 5, h - 5, 4)
          g.clip()
          g.fillRect(at, row * h, w, h)
          for (const [a, b, c1, d] of spots) {
            const [px, py, pr] = [at + a * w, row * h + b * h, (0.25 + c1 * 0.5) * Math.max(w, h) * 0.5]
            const cloud = g.createRadialGradient(px, py, 0, px, py, pr)
            const ink = d < 0.5 ? "0,0,0" : "200,220,170"
            cloud.addColorStop(0, `rgba(${ink},${relief ? 0.16 : d < 0.5 ? 0.2 : 0.1})`)
            cloud.addColorStop(1, `rgba(${ink},0)`)
            g.fillStyle = cloud
            g.fillRect(at, row * h, w, h)
          }
          if (!relief) {
            g.strokeStyle = "rgba(0,0,0,0.28)"
            g.lineWidth = 5
            g.strokeRect(at + 2.5, row * h + 2.5, w - 5, h - 5)
          }
          g.restore()
        }
      }
    }
  }, !relief)
  const bricks = once(() => glazed(2, 8, true, 95, 9, 19))
  const bricksBump = once(() => glazed(2, 8, true, 95, 9, 19, true))
  const uprights = once(() => glazed(8, 2, false, 138, 21, 17))
  const uprightsBump = once(() => glazed(8, 2, false, 138, 21, 17, true))
  const quartz = once(() => texture(1024, [1, 1], (g, s) => {
    g.fillStyle = "#bdb6aa"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [random() * s, random() * s, 30 + random() * 130]
      const cloud = g.createRadialGradient(x, y, 0, x, y, r)
      cloud.addColorStop(0, `rgba(${i % 2 ? "236,230,220" : "160,150,136"},0.16)`)
      cloud.addColorStop(1, "rgba(200,190,180,0)")
      g.fillStyle = cloud
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 26; i++) {
      const [x, y, turn] = [random() * s, random() * s, random() * 6.3]
      wrapped(g, s, x, y, 220, () => {
        g.rotate(turn)
        g.strokeStyle = `rgba(${i % 3 ? "245,240,232" : "128,116,100"},0.28)`
        g.lineWidth = 0.8 + (i % 4) * 0.5
        g.beginPath()
        g.moveTo(-190, 0)
        g.bezierCurveTo(-90, 45, -20, -50, 60, 8)
        g.bezierCurveTo(100, 30, 150, -20, 200, 4)
        g.stroke()
      })
    }
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = `rgba(${random() < 0.5 ? "90,80,68" : "255,252,245"},${0.1 + random() * 0.2})`
      g.fillRect(random() * s, random() * s, 1.6, 1.6)
    }
  }))
  const weave = once(() => texture(256, [1, 1], (g, s) => {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, s, s)
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const tone = ((x + y) / 4) % 2 ? 150 + random() * 60 : 60 + random() * 50
        g.fillStyle = `rgb(${tone},${tone},${tone})`
        g.fillRect(x, y, 4, 4)
      }
    }
  }, false))
  const knobbly = once(() => texture(256, [1, 1], (g, s) => {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 1500; i++) {
      const tone = 70 + random() * 120
      g.fillStyle = `rgba(${tone},${tone},${tone},0.35)`
      wrapped(g, s, random() * s, random() * s, 8, () => g.fillRect(-3, -3, 2 + (i % 5), 2 + (i % 4)))
    }
  }, false))
  const desktop = once(() => texture(512, [1, 1], (g, s) => {
    const sky = g.createLinearGradient(0, 0, s, s)
    for (const [at, tone] of [[0, "#e9b44c"], [0.4, "#7aa05a"], [0.75, "#3f6fa8"], [1, "#27406e"]] as const) sky.addColorStop(at, tone)
    g.fillStyle = sky
    g.fillRect(0, 0, s, s)
    const pane = (x: number, y: number, w: number, h: number, back: string, ink: string) => {
      g.fillStyle = back
      g.fillRect(x * s, y * s, w * s, h * s)
      g.fillStyle = ink
      for (let i = 0; i < h * 34; i++) g.fillRect((x + 0.02) * s, (y + 0.05) * s + i * s * 0.026, (0.25 + random() * 0.65) * (w - 0.04) * s, s * 0.009)
    }
    pane(0.05, 0.12, 0.44, 0.74, "#f4f5f8", "#8b93a7")
    pane(0.53, 0.08, 0.42, 0.6, "#1c2340", "#7f95d8")
    g.fillStyle = "rgba(255,255,255,0.55)"
    g.fillRect(s * 0.25, s * 0.93, s * 0.5, s * 0.05)
  }))
  const editor = once(() => texture(512, [1, 1], (g, s) => {
    g.fillStyle = "#14181f"
    g.fillRect(0, 0, s, s)
    g.fillStyle = "#1d232d"
    g.fillRect(0, 0, s * 0.17, s)
    g.fillRect(0, 0, s, s * 0.06)
    const inks = ["#7aa2f7", "#9ece6a", "#e0af68", "#bb9af7", "#a9b1d6"]
    for (let i = 0; i < 30; i++) {
      let x = s * (0.2 + (i % 5 === 0 ? 0 : 0.03 + (i % 3) * 0.02))
      for (let k = 0; k < 2 + random() * 4; k++) {
        const w = s * (0.03 + random() * 0.11)
        g.fillStyle = inks[Math.floor(random() * inks.length)]!
        g.fillRect(x, s * (0.1 + i * 0.029), w, s * 0.011)
        x += w + s * 0.012
      }
    }
  }))
  const poster = (back: string, tones: readonly string[]) => texture(128, [1, 1], (g, s) => {
    g.fillStyle = back
    g.fillRect(0, 0, s, s)
    tones.forEach((tone, i) => {
      g.fillStyle = tone
      g.beginPath()
      g.ellipse(s * (0.3 + random() * 0.4), s * (0.25 + i * 0.16), s * (0.36 - i * 0.05), s * 0.13, random() - 0.5, 0, Math.PI * 2)
      g.fill()
    })
  })
  const poster1 = once(() => poster("#c7a77c", ["#6d4a2d", "#8f6a42", "#4a3320"]))
  const poster2 = once(() => poster("#5c1f2a", ["#d8b7a0", "#24161a", "#a43d4a"]))
  const poster3 = once(() => poster("#d9c8ae", ["#3b3a40", "#8d5a44", "#5b6c74"]))
  const slab = once(() => texture(512, [1, 1], (g, s) => {
    g.fillStyle = "#a7a298"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(${i % 2 ? "225,214,196" : "120,108,92"},0.05)`
      g.beginPath()
      g.ellipse(Math.random() * s, Math.random() * s, 20 + Math.random() * 90, 8 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2)
      g.fill()
    }
    g.strokeStyle = "rgba(95,85,70,0.45)"
    g.lineWidth = 1.5
    g.strokeRect(0, 0, s, s)
  }))
  const birds = once(() => texture(1024, [1, 1], (g, s) => {
    g.fillStyle = "#d3cabe"
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 46; i++) {
      const [x, y, turn] = [Math.random() * s, Math.random() * s, Math.random() * Math.PI * 2]
      const leaves = Array.from({ length: 11 }, (_, k) => ({
        at: k * 17, side: k % 2 ? 1 : -1, lean: 0.5 + Math.random() * 0.7, long: 48 + Math.random() * 34, tone: `hsl(${95 + Math.random() * 60} ${10 + Math.random() * 12}% ${34 + Math.random() * 22}%)`,
      }))
      wrapped(g, s, x, y, 260, () => {
        g.rotate(turn)
        g.strokeStyle = "#7d6a55"
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(0, 0)
        g.quadraticCurveTo(95, 18, 190, 0)
        g.stroke()
        for (const { at, side, lean, long, tone } of leaves) {
          g.save()
          g.translate(at, 6)
          g.rotate(side * lean)
          g.fillStyle = tone
          leaf(g, long, 13)
          g.fill()
          g.restore()
        }
        g.fillStyle = "#3b4a5a"
        for (const [a, b] of [[60, 34], [84, 38]] as const) {
          g.beginPath()
          g.ellipse(a, b, 9, 13, 0, 0, Math.PI * 2)
          g.fill()
        }
      })
    }
    for (const [x, y, flip] of [[0.16, 0.2, 1], [0.62, 0.1, -1], [0.4, 0.46, 1], [0.86, 0.42, -1], [0.14, 0.72, -1], [0.62, 0.78, 1]] as const) {
      wrapped(g, s, x * s, y * s, 120, () => {
        g.scale(flip, 1)
        g.rotate(-0.5)
        g.fillStyle = "#6d4a3e"
        g.fillRect(-105, -8, 60, 14)
        g.fillStyle = "#b07a68"
        g.beginPath()
        g.ellipse(0, 0, 52, 27, 0, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = "#c98570"
        g.beginPath()
        g.arc(50, -16, 21, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = "#5f443b"
        leaf(g, -80, 20)
        g.fill()
        g.fillStyle = "#33271f"
        g.beginPath()
        g.moveTo(69, -20)
        g.lineTo(86, -13)
        g.lineTo(69, -9)
        g.fill()
        g.beginPath()
        g.arc(56, -20, 3.5, 0, Math.PI * 2)
        g.fill()
      })
    }
  }))
  const lemons = once(() => texture(1024, [1, 1], (g, s) => {
    const spot = () => Math.random() * s
    g.fillStyle = "#efece6"
    g.fillRect(0, 0, s, s)
    g.strokeStyle = "rgba(70,70,72,0.75)"
    g.lineWidth = 2
    for (let i = 0; i < 330; i++) {
      const [turn, long] = [Math.random() * Math.PI * 2, 85 + Math.random() * 60]
      wrapped(g, s, spot(), spot(), 160, () => {
        g.rotate(turn)
        g.fillStyle = "#efece6"
        leaf(g, long, 34)
        g.fill()
        g.stroke()
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(long, 0)
        for (let k = 1; k < 6; k++) {
          g.moveTo((k * long) / 7, 0)
          g.lineTo(((k + 1) * long) / 7, k % 2 ? 8 : -8)
        }
        g.stroke()
      })
    }
    for (let i = 0; i < 22; i++) {
      const turn = Math.random() * Math.PI
      wrapped(g, s, spot(), spot(), 70, () => {
        g.rotate(turn)
        g.fillStyle = "#e3e0da"
        g.beginPath()
        g.ellipse(0, 0, 54, 42, 0, 0, Math.PI * 2)
        g.fill()
        g.stroke()
        for (let k = 0; k < 14; k++) g.strokeRect(Math.random() * 44 - 22, 4 + Math.random() * 18, 3, 1)
      })
    }
  }))
  return {
    get chevron() { return chevron() },
    get chevronBump() { return chevronBump() },
    get veneer() { return veneer() },
    get planks() { return planks() },
    get bricks() { return bricks() },
    get bricksBump() { return bricksBump() },
    get uprights() { return uprights() },
    get uprightsBump() { return uprightsBump() },
    get slab() { return slab() },
    get birds() { return birds() },
    get lemons() { return lemons() },
    get quartz() { return quartz() },
    get weave() { return weave() },
    get knobbly() { return knobbly() },
    get desktop() { return desktop() },
    get editor() { return editor() },
    get poster1() { return poster1() },
    get poster2() { return poster2() },
    get poster3() { return poster3() },
  }
}

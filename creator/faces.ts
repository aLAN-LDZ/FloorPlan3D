import type { PersonSpec } from "../src/utils/house-scene/house/format"
import { pictureOf } from "../src/utils/drawn-face"

const SIDE = 224
const HEAVIEST = 1_000_000
const LONGEST_SVG = 200_000
export type FaceFault = "heavy" | "unread"

export const facePrompt = ({ age, figure, beard }: PersonSpec, wish: string) => `Turn the person in the photo I attached into a friendly 3D cartoon avatar, like the animated face emoji on a phone. It will be a small picture of this person on my home dashboard.
Keep the likeness: face shape, hairstyle and hair color, skin tone, eye color, eyebrows, glasses${beard ? ", beard" : ""}. Soft studio light, smooth shapes, big expressive eyes. Age: about ${Math.round(age)}. ${age >= 16 ? `Build: ${figure === "slim" ? "slim" : "broad"}. ` : ""}Only the head with hair, facing the camera, no neck, no body.${wish.trim() ? `\nAlso: ${wish.trim()}` : ""}

IF YOU CAN GENERATE IMAGES
Make one square image divided into a 2 by 2 grid of equal cells. The same head in every cell, same size, same place in the middle of its cell, whole head visible with a margin around it. Only the expression changes:
- top left: looking at the camera, gentle smile
- top right: the same, both eyes closed
- bottom left: the same, only the eyes look to the side
- bottom right: a big happy smile
Background: one flat pure green #00ff00 in all cells. No lines between cells, no text, no shadow on the background, no green on the person.

IF YOU CANNOT GENERATE IMAGES
Draw it as one SVG in a single code block and nothing after it: viewBox="0 0 224 224", transparent background, gradients for a 3D look, at most 60 KB. Animate it with SMIL only (<animate>, <animateTransform>): blinking every few seconds, eyes looking to the side now and then, a slight head tilt. No scripts, no CSS files, no links, no embedded images.`

export function svgFrom(text: string): string | null {
  const from = text.search(/<svg[\s>]/)
  const to = text.lastIndexOf("</svg>")
  if (from < 0 || to < from || to - from > LONGEST_SVG) return null
  const svg = text.slice(from, to + 6)
  if (/<script|<foreignObject|<!ENTITY|\son\w+\s*=/i.test(svg)) return null
  return pictureOf(/^<svg[^>]*\sxmlns=/.test(svg) ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'))
}
export function filmOf([open, shut, aside, smile]: string[]): string {
  const steps: [string, number][] = [[open!, 2.6], [shut!, 0.14], [open!, 1.6], [aside!, 1.3], [open!, 0.9], [shut!, 0.14], [open!, 0.7], [smile!, 2], [open!, 0.62]]
  const whole = steps.reduce((sum, [, seconds]) => sum + seconds, 0)
  const layers = [open!, shut!, aside!, smile!].map((frame) => {
    let at = 0
    const times: string[] = []
    const shown: number[] = []
    for (const [one, seconds] of steps) {
      times.push((at / whole).toFixed(4))
      shown.push(one === frame ? 1 : 0)
      at += seconds
    }
    return `<image href="${frame}" width="${SIDE}" height="${SIDE}" opacity="${frame === open ? 1 : 0}"><animate attributeName="opacity" calcMode="discrete" values="${shown.join(";")}" keyTimes="${times.join(";")}" dur="${whole.toFixed(2)}s" repeatCount="indefinite"/></image>`
  })
  return pictureOf(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIDE} ${SIDE}" width="${SIDE}" height="${SIDE}">${layers.join("")}</svg>`)
}
export function isMoving(bytes: Uint8Array): boolean {
  const has = (word: string, within = 4096) => {
    const codes = [...word].map((one) => one.charCodeAt(0))
    for (let i = 0; i < Math.min(bytes.length, within) - codes.length; i++) if (codes.every((code, k) => bytes[i + k] === code)) return true
    return false
  }
  return (has("GIF8", 8)) || (has("RIFF", 8) && has("ANIM")) || (has("PNG", 8) && has("acTL"))
}

type Pixels = { data: Uint8ClampedArray; width: number; height: number }
export function clearBackground({ data, width, height }: Pixels): boolean {
  const corner = (x: number, y: number) => (y * width + x) * 4
  const inset = Math.max(1, Math.round(width * 0.03))
  const corners = [corner(inset, inset), corner(width - 1 - inset, inset), corner(inset, height - 1 - inset), corner(width - 1 - inset, height - 1 - inset)]
  if (corners.some((at) => data[at + 3]! < 200)) return true
  const color = [0, 1, 2].map((k) => corners.reduce((sum, at) => sum + data[at + k]!, 0) / 4) as [number, number, number]
  const far = (at: number) => Math.hypot(data[at]! - color[0], data[at + 1]! - color[1], data[at + 2]! - color[2])
  if (corners.some((at) => far(at) > 40)) return false
  const green = color[1] > 150 && color[1] - Math.max(color[0], color[2]) > 70
  const near = green ? 110 : 34
  const seen = new Uint8Array(width * height)
  const queue: number[] = []
  const reach = (x: number, y: number) => {
    const i = y * width + x
    if (x < 0 || y < 0 || x >= width || y >= height || seen[i] || far(i * 4) > near) return
    seen[i] = 1
    queue.push(i)
  }
  for (let x = 0; x < width; x++) { reach(x, 0); reach(x, height - 1) }
  for (let y = 0; y < height; y++) { reach(0, y); reach(width - 1, y) }
  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const [x, y] = [i % width, Math.floor(i / width)]
    reach(x - 1, y); reach(x + 1, y); reach(x, y - 1); reach(x, y + 1)
  }
  for (let i = 0; i < seen.length; i++) {
    const at = i * 4
    if (seen[i] || (green && far(at) < 80)) { data[at + 3] = 0; continue }
    if (!green) continue
    const over = data[at + 1]! - Math.max(data[at]!, data[at + 2]!)
    if (over <= 0) continue
    data[at + 1] = data[at + 1]! - over
    if (over > 40) data[at + 3] = Math.max(0, 255 - (over - 40) * 2)
  }
  return true
}
function boxOf({ data, width, height }: Pixels): [number, number, number, number] {
  let [x0, y0, x1, y1] = [width, height, 0, 0]
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]! > 60) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1)
  }
  return x1 > x0 ? [x0, y0, x1, y1] : [0, 0, width, height]
}
const paper = (side: number) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: side, height: side })
  return { canvas, ink: canvas.getContext("2d", { willReadFrequently: true })! }
}
function cut(picture: ImageBitmap, x: number, y: number, size: number): string {
  const side = Math.min(512, Math.round(size))
  const { canvas, ink } = paper(side)
  ink.drawImage(picture, x, y, size, size, 0, 0, side, side)
  const pixels = ink.getImageData(0, 0, side, side)
  const clear = clearBackground(pixels)
  const { canvas: last, ink: pen } = paper(SIDE)
  if (clear) {
    ink.putImageData(pixels, 0, 0)
    const [x0, y0, x1, y1] = boxOf(pixels)
    const scale = (SIDE - 4) / Math.max(x1 - x0, y1 - y0)
    const [w, h] = [(x1 - x0) * scale, (y1 - y0) * scale]
    pen.drawImage(canvas, x0, y0, x1 - x0, y1 - y0, (SIDE - w) / 2, (SIDE - h) / 2, w, h)
  } else {
    pen.arc(SIDE / 2, SIDE / 2, SIDE / 2, 0, 7)
    pen.clip()
    pen.drawImage(canvas, 0, 0, SIDE, SIDE)
  }
  return last.toDataURL("image/webp", 0.86)
}
const dataUrl = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result as string)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(file)
})
export async function faceFromFile(file: File, grid: boolean): Promise<{ face: string } | { fault: FaceFault }> {
  if (file.type === "image/svg+xml") {
    const face = svgFrom(await file.text())
    return face ? { face } : { fault: "unread" }
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (isMoving(bytes)) return file.size > HEAVIEST ? { fault: "heavy" } : { face: await dataUrl(file) }
  const picture = await createImageBitmap(file).catch(() => null)
  if (!picture) return { fault: "unread" }
  if (!grid) {
    const size = Math.min(picture.width, picture.height)
    return { face: cut(picture, (picture.width - size) / 2, (picture.height - size) / 2, size) }
  }
  const [half, high] = [picture.width / 2, picture.height / 2]
  const size = Math.min(half, high)
  return { face: filmOf([[0, 0], [half, 0], [0, high], [half, high]].map(([x, y]) => cut(picture, x! + (half - size) / 2, y! + (high - size) / 2, size))) }
}

import type { PersonSpec } from "./house-scene/house/format"

const channels = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))
function mix(color: string, other: string, by: number) {
  const [a, b] = [channels(color), channels(other)]
  return `#${a.map((one, i) => Math.round(one + (b[i]! - one) * by).toString(16).padStart(2, "0")).join("")}`
}
const plain = (color: string, instead: string) => (/^#[0-9a-f]{6}$/i.test(color) ? color : instead)
const SPLINE = "0.4 0 0.2 1"

export function drawnFace({ id, age, figure, skin: tone, hair: strands, style, beard }: PersonSpec): string {
  const [skin, hair] = [plain(tone, "#d8a582"), plain(strands, "#4a2a1a")]
  const [shade, light] = [mix(skin, "#7a2f1a", 0.28), mix(skin, "#ffffff", 0.28)]
  const [dark, shine] = [mix(hair, "#000000", 0.35), mix(hair, "#ffffff", 0.22)]
  const young = Math.min(Math.max((16 - age) / 12, 0), 1)
  const slim = figure === "slim" ? 1 : 0
  const jaw = 62 - 5 * slim + 3 * young
  const chin = 194 - 8 * young
  const eye = 14 + 3.5 * young + slim
  const eyes = 118 + 7 * young
  const wait = [...id].reduce((sum, one) => sum + one.charCodeAt(0), 0) % 7 / 2
  const head = `M112 34C${112 + jaw * 0.85} 34 ${112 + jaw + 6} 70 ${112 + jaw + 4} 112C${112 + jaw + 2} 150 ${112 + jaw * 0.62} ${chin} 112 ${chin}C${112 - jaw * 0.62} ${chin} ${112 - jaw - 2} 150 ${112 - jaw - 4} 112C${112 - jaw - 6} 70 ${112 - jaw * 0.85} 34 112 34Z`
  const look = (values: string) => `<animateTransform attributeName="transform" type="translate" values="${values}" keyTimes="0;.42;.46;.6;.64;.8;.84;1" calcMode="spline" keySplines="${Array(7).fill(SPLINE).join(";")}" dur="7s" begin="-${wait}s" repeatCount="indefinite"/>`
  const pair = (draw: (side: number, x: number) => string) => [-1, 1].map((side) => draw(side, 112 + side * 27)).join("")
  const blink = `<animate attributeName="height" values="0;0;${eye * 2.4};0;0" keyTimes="0;.955;.975;.995;1" dur="3.7s" begin="-${wait}s" repeatCount="indefinite"/>`
  const back = style === "long" ? `<path d="M112 14C176 14 194 62 192 118C191 160 200 190 188 214C168 222 142 218 132 204L92 204C82 218 56 222 36 214C24 190 33 160 32 118C30 62 48 14 112 14Z" fill="url(#hair)"/>` : ""
  const front = style === "bald" ? ""
    : style === "long" ? `<path d="M112 20C166 20 184 58 180 116C172 96 160 78 128 56C104 82 66 88 46 118C40 58 58 20 112 20Z" fill="url(#hair)"/><path d="M126 58C108 80 72 86 50 110" fill="none" stroke="${dark}" stroke-width="2.5" opacity=".5"/>`
      : `<path d="M44 108C34 58 54 18 108 14C160 6 190 48 180 108C176 104 174 92 172 80C158 74 150 66 144 58C120 72 82 74 56 72C52 84 50 98 44 108Z" fill="url(#hair)"/><path d="M62 60C86 40 122 34 152 46M78 66C98 54 122 50 142 54" fill="none" stroke="${shine}" stroke-width="3" stroke-linecap="round" opacity=".45"/>`
  const bearded = beard && age >= 14 ? `<path d="M${112 - jaw - 3} 118C${112 - jaw + 2} 142 78 156 88 151C98 145 126 145 136 151C146 156 ${112 + jaw - 2} 142 ${112 + jaw + 3} 118C${112 + jaw + 2} 158 ${112 + jaw * 0.62} ${chin + 6} 112 ${chin + 6}C${112 - jaw * 0.62} ${chin + 6} ${112 - jaw - 2} 158 ${112 - jaw - 3} 118Z" fill="url(#hair)"/>` : ""
  const mouth = 161 - 3 * young
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 224 224" width="224" height="224"><defs>
<radialGradient id="skin" cx=".42" cy=".34" r=".75"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${skin}"/><stop offset="1" stop-color="${shade}"/></radialGradient>
<linearGradient id="hair" x1=".3" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${shine}"/><stop offset=".4" stop-color="${hair}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
<radialGradient id="iris" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#8a5a34"/><stop offset="1" stop-color="#3a2214"/></radialGradient>
${pair((side, x) => `<clipPath id="eye${side}"><ellipse cx="${x}" cy="${eyes}" rx="${eye}" ry="${eye * 0.92}"/></clipPath>`)}</defs>
<g><animateTransform attributeName="transform" type="rotate" values="-2 112 190;2 112 190;-2 112 190" keyTimes="0;.5;1" calcMode="spline" keySplines="${SPLINE};${SPLINE}" dur="6s" begin="-${wait}s" repeatCount="indefinite"/>
${back}${pair((side) => `<ellipse cx="${112 + side * (jaw + 4)}" cy="122" rx="11" ry="17" fill="${skin}"/><ellipse cx="${112 + side * (jaw + 5)}" cy="123" rx="5" ry="10" fill="${shade}" opacity=".7"/>`)}
<path d="${head}" fill="url(#skin)"/>
${pair((side) => `<ellipse cx="${112 + side * 40}" cy="${eyes + 28}" rx="13" ry="8" fill="#e0604f" opacity="${0.1 + 0.14 * young + 0.06 * slim}"/>`)}
${bearded}
${age >= 60 ? `<path d="M88 86C102 81 122 81 136 86M${112 - 52} ${eyes + 4}l-7 -4M${112 - 52} ${eyes + 9}l-8 2M${112 + 52} ${eyes + 4}l7 -4M${112 + 52} ${eyes + 9}l8 2M88 144C84 150 83 155 84 160M136 144C140 150 141 155 140 160" fill="none" stroke="${shade}" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>` : ""}
${pair((side, x) => `<g clip-path="url(#eye${side})"><rect x="${x - 20}" y="${eyes - 20}" width="40" height="40" fill="#fbfaf7"/><g>${look("0 0;0 0;6 -1;6 -1;-6 0;-6 0;0 0;0 0")}<circle cx="${x}" cy="${eyes + 1}" r="${eye * 0.66}" fill="url(#iris)"/><circle cx="${x}" cy="${eyes + 1}" r="${eye * 0.33}" fill="#120b07"/><circle cx="${x + 3.5}" cy="${eyes - 4}" r="${eye * 0.2}" fill="#fff"/></g><rect x="${x - 20}" y="${eyes - eye * 1.1}" width="40" height="0" fill="${mix(skin, "#7a2f1a", 0.1)}">${blink}</rect></g>
<path d="M${x - eye - 1} ${eyes - 3}Q${x} ${eyes - eye * 1.35} ${x + eye + 1} ${eyes - 3}" fill="none" stroke="${slim ? "#20130d" : dark}" stroke-width="${2.4 + 1.8 * slim}" stroke-linecap="round"/>
<path d="M${x - side * 14} ${eyes - eye - 9}Q${x + side * 3} ${eyes - eye - 17} ${x + side * 18} ${eyes - eye - 7}" fill="none" stroke="${mix(hair, "#000000", 0.2)}" stroke-width="${beard ? 7.5 : 5 - slim * 0.8}" stroke-linecap="round"/>`)}
<path d="M103 ${eyes + 22}Q112 ${eyes + 32} 121 ${eyes + 22}" fill="none" stroke="${shade}" stroke-width="4" stroke-linecap="round"/><ellipse cx="110" cy="${eyes + 15}" rx="5" ry="6" fill="${light}" opacity=".35"/>
<path d="M92 ${mouth}Q112 ${mouth + 15} 132 ${mouth}" fill="none" stroke="${mix(skin, "#8c2f2c", 0.65)}" stroke-width="${5 + slim}" stroke-linecap="round"><animate attributeName="d" values="M92 ${mouth}Q112 ${mouth + 15} 132 ${mouth};M92 ${mouth}Q112 ${mouth + 15} 132 ${mouth};M88 ${mouth - 2}Q112 ${mouth + 24} 136 ${mouth - 2};M88 ${mouth - 2}Q112 ${mouth + 24} 136 ${mouth - 2};M92 ${mouth}Q112 ${mouth + 15} 132 ${mouth}" keyTimes="0;.6;.68;.9;1" dur="9s" begin="-${wait}s" repeatCount="indefinite"/></path>
${front}</g></svg>`
}
export const pictureOf = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

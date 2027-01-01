import * as THREE from "three"
import type { Stage } from "../stage"
import { CM, BOUNDS, DOORWAYS, H, ROOMS, SPACES, STAIRS, TREE_ID, lampAt, wx, wy, wz, type Level, type Rect } from "./plan"
import { bakeRooms, createLampShadows, gather, lampSpread, shadeGlsl, type Pane } from "./room-shade"

const CELL = 5
const GROW = 5
const [LEFT, BACK] = [Math.floor(BOUNDS[0] / CELL) * CELL - 25, Math.floor(BOUNDS[2] / CELL) * CELL - 25]
const [WIDTH, DEPTH] = [[LEFT, BOUNDS[1]], [BACK, BOUNDS[3]]].map(([from, to]) => Math.ceil(((to! - from!) / CELL + 5) / 4) * 4) as [number, number]

const code = (id: string) => ROOMS.findIndex((room) => room.id === id) + 1
const COUNT = Math.max(DOORWAYS.length, 1)
const SPILL = 170 * CM
const lampGlsl = (() => {
  const n = (value: number) => value.toFixed(4)
  return `
  float beyond(int door, vec3 at) {
    vec4 gap = uDoorway[door];
    vec2 off = at.xz - gap.xy;
    float deep = abs(gap.w > 0.5 ? off.x : off.y);
    float aside = abs(gap.w > 0.5 ? off.y : off.x) - gap.z - deep * 0.35;
    float base = uDoorRooms[door].z;
    return 0.5 * uDoorOpen[door] * (1.0 - smoothstep(0.0, ${n(SPILL)}, deep)) * (1.0 - smoothstep(0.0, 0.03 + deep * 0.6, aside))
      * (1.0 - smoothstep(base, base + ${n(30 * CM)}, at.y));
  }
  vec3 lampLight(int room, vec3 at, vec3 facing, float open) {
    vec3 glow = uGlow[room];
    if (glow.r + glow.g + glow.b <= 0.004) return vec3(0.0);
    vec3 toLamp = uLamp[room].xyz - at;
    float far = length(toLamp);
    float direct = max(dot(facing, toLamp / far), 0.0) / (0.7 + far * far * 0.3);
    if (direct > 0.0) direct *= lampShade(room - 1, uLamp[room], at + facing * 0.018);
    return glow * (0.26 * open + 0.95 * direct * mix(1.0, open, 0.4));
  }`
})()

function planMap() {
  const layer = (level: Level) => {
    let cells = new Uint8Array(WIDTH * DEPTH)
    const paint = ([x0, x1, z0, z1]: Rect, code: number) => {
      for (let j = Math.round((z0 - BACK) / CELL); j < Math.round((z1 - BACK) / CELL); j++) cells.fill(code, j * WIDTH + Math.round((x0 - LEFT) / CELL), j * WIDTH + Math.round((x1 - LEFT) / CELL))
    }
    ROOMS.forEach((room, i) => { if (room.level === level) room.inside.forEach((rect) => paint(rect, i + 1)) })
    if (level === "upper" && STAIRS) paint(STAIRS.void, code(STAIRS.room))
    for (let step = 0; step < GROW; step++) {
      const next = cells.slice()
      for (let i = WIDTH; i < cells.length - WIDTH; i++) next[i] ||= cells[i - 1]! || cells[i + 1]! || cells[i - WIDTH]! || cells[i + WIDTH]!
      cells = next
    }
    return cells
  }
  const [ground, upper] = [layer("ground"), layer("upper")]
  const data = new Uint8Array(WIDTH * DEPTH * 4)
  for (let i = 0; i < ground.length; i++) data.set([ground[i]!, upper[i]!], i * 4)
  const nearest = new Float32Array(WIDTH * DEPTH * 2).fill(SPILL / CM)
  DOORWAYS.forEach(({ gap: [x0, x1, z0, z1], along, between }, index) => {
    const floor = ROOMS.find(({ id }) => id === between[0])!.level === "ground" ? 0 : 1
    const mine = between.map(code)
    const [cx, cz, half] = [(x0 + x1) / 2, (z0 + z1) / 2, (along === "x" ? z1 - z0 : x1 - x0) / 2]
    for (let j = 0; j < DEPTH; j++) for (let i = 0; i < WIDTH; i++) {
      const cell = j * WIDTH + i
      if (!mine.includes(data[cell * 4 + floor]!)) continue
      const [dx, dz] = [Math.abs(LEFT + (i + 0.5) * CELL - cx), Math.abs(BACK + (j + 0.5) * CELL - cz)]
      const [deep, aside] = along === "x" ? [dx, dz] : [dz, dx]
      const away = Math.hypot(deep, Math.max(aside - half, 0))
      if (away >= nearest[cell * 2 + floor]!) continue
      nearest[cell * 2 + floor] = away
      data[cell * 4 + 2 + floor] = index + 1
    }
  })
  const map = new THREE.DataTexture(data, WIDTH, DEPTH)
  map.needsUpdate = true
  return map
}

export type RoomLight = ReturnType<typeof createRoomLight>
export function createRoomLight({ world, textures, renderer, canvas, shared }: Stage) {
  const lampShadows = createLampShadows(matchMedia("(pointer: coarse)").matches)
  const lit = new Set<THREE.Material>()
  const map = planMap()
  textures.push(map)
  const count = ROOMS.length + 1
  const NONE: typeof DOORWAYS = DOORWAYS.length ? [] : [{ gap: [0, 0, 0, 0], along: "x", between: ["", ""], top: 0 }]
  const uniforms = {
    uRooms: { value: map },
    uToIsland: { value: new THREE.Matrix4() },
    uLamp: { value: Array.from({ length: count }, (_, i) => {
      const room = ROOMS[i - 1]
      if (!room) return new THREE.Vector4()
      const [x, z] = lampAt(room)
      return new THREE.Vector4(wx(x), wy(room.level === "ground" ? 225 : H.upper + 205), wz(z), lampSpread(i - 1, wx(x), wz(z)))
    }) },
    uGlow: { value: Array.from({ length: count }, () => new THREE.Color(0)) },
    uTree: { value: new THREE.Vector3() },
    uTreeGlow: { value: new THREE.Color(0) },
    uTreeRooms: { value: Array.from({ length: count }, (_, i) => Number(!!i && SPACES.some((all) => all.includes(ROOMS[i - 1]!) && all.some(({ id }) => id === TREE_ID)))) },
    uDoorway: { value: [...DOORWAYS, ...NONE].map(({ gap: [x0, x1, z0, z1], along }) => new THREE.Vector4(wx((x0 + x1) / 2), wz((z0 + z1) / 2), (along === "x" ? z1 - z0 : x1 - x0) / 2 * CM, along === "x" ? 1 : 0)) },
    uDoorRooms: { value: [...DOORWAYS, ...NONE].map(({ between, top }) => new THREE.Vector3(...between.map(code) as [number, number], wy(top))) },
    uDoorOpen: { value: [...DOORWAYS, ...NONE].map(() => 1) },
    uLampDepth: { value: lampShadows.depth },
    uCorners: { value: null as THREE.Data3DTexture | null },
    uSky: { value: null as THREE.DataTexture | null },
    uInside: { value: 0 },
  }

  const shade = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = `uniform mat4 uToIsland;\nvarying vec3 vIsland;\n${shader.vertexShader}`
      .replace("#include <project_vertex>", "#include <project_vertex>\nvIsland = (uToIsland * modelMatrix * vec4(transformed, 1.0)).xyz;")
    shader.fragmentShader = `uniform sampler2D uRooms;\nuniform mat4 uToIsland;\nuniform vec4 uLamp[${count}];\nuniform vec3 uGlow[${count}];\nuniform vec3 uTree;\nuniform vec3 uTreeGlow;\nuniform float uTreeRooms[${count}];\nuniform vec4 uDoorway[${COUNT}];\nuniform vec3 uDoorRooms[${COUNT}];\nuniform float uDoorOpen[${COUNT}];\nvarying vec3 vIsland;\n${lampShadows.glsl}\n${shadeGlsl}\n${lampGlsl}\n${shader.fragmentShader}`
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance *= vColor.rgb;
        #endif
        float roomShade = 1.0;
        {
          vec3 facing = normalize(mat3(uToIsland) * inverseTransformDirection(normal, viewMatrix));
          vec3 at = vIsland + facing * 0.05;
          vec2 cell = (at.xz - vec2(${wx(LEFT).toFixed(4)}, ${wz(BACK).toFixed(4)})) / vec2(${(WIDTH * CELL * CM).toFixed(4)}, ${(DEPTH * CELL * CM).toFixed(4)});
          vec4 codes = texture2D(uRooms, cell);
          int room = int((at.y > ${wy(H.upper - 12).toFixed(4)} ? codes.g : codes.r) * 255.0 + 0.5);
          if (room > 0) {
            float open = corner(vIsland, facing);
            roomShade = open * mix(1.0, daylight(vIsland, facing), uInside);
            totalEmissiveRadiance *= roomShade;
            vec3 lamps = lampLight(room, vIsland, facing, open);
            int door = int((at.y > ${wy(H.upper - 12).toFixed(4)} ? codes.a : codes.b) * 255.0 + 0.5) - 1;
            if (door >= 0) {
              float through = beyond(door, vIsland);
              vec2 sides = uDoorRooms[door].xy;
              if (through > 0.002) lamps = mix(lamps, lampLight(int((int(sides.x + 0.5) == room ? sides.y : sides.x) + 0.5), vIsland, facing, open), through);
            }
            if (uTreeGlow.r * uTreeRooms[room] > 0.004) {
              vec3 toTree = uTree - vIsland;
              float far = length(toTree);
              lamps += uTreeGlow * (0.1 * open + max(dot(facing, toTree / far), 0.0)) * mix(1.0, open, 0.5) / (0.35 + far * far * 0.55);
            }
            totalEmissiveRadiance += diffuseColor.rgb * lamps;
          }
        }`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= roomShade;
        reflectedLight.indirectSpecular *= roomShade;
        float overWindows = vIsland.y < ${wy(H.ceiling + 4).toFixed(4)} ? smoothstep(${wy(H.window - 5).toFixed(4)}, ${wy(H.window + 20).toFixed(4)}, vIsland.y) : 0.0;
        reflectedLight.directDiffuse *= 1.0 - uInside * overWindows;
        reflectedLight.directSpecular *= 1.0 - uInside * overWindows;`)
  }
  return {
    light(material: THREE.Material) {
      material.onBeforeCompile = shade
      lit.add(material)
    },
    bake(home: THREE.Object3D, panes: readonly Pane[]) {
      const solid = gather(home, world, (material) => lit.has(material) && !material.transparent)
      const { corners, sky } = bakeRooms(solid, panes)
      textures.push(corners, sky)
      uniforms.uCorners.value = corners
      uniforms.uSky.value = sky
      const paint = () => lampShadows.paint(renderer, solid, uniforms.uLamp.value.slice(1))
      paint()
      canvas.addEventListener("webglcontextrestored", paint)
    },
    dispose: lampShadows.dispose,
    glow: ROOMS.map((_, i) => uniforms.uGlow.value[i + 1]!),
    tree: { at: uniforms.uTree.value, glow: uniforms.uTreeGlow.value },
    openDoors(open: (door: string) => number) {
      DOORWAYS.forEach(({ door }, i) => { if (door) uniforms.uDoorOpen.value[i] = open(door) })
    },
    follow() {
      uniforms.uInside.value = shared.indoors
      uniforms.uToIsland.value.copy(world.matrixWorld).invert()
    },
  }
}

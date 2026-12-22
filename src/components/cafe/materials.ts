import {
  Color, DoubleSide, FrontSide, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, ShaderChunk, SRGBColorSpace,
  Vector2, type Material, type Texture,
} from 'three'
import { asphalt, bicycle } from './block'
import { noise, type Layer, type Light, type Lightmaps } from './light'
import type { Outside } from './outdoors'
import type { Prints } from './prints'

export type Atlas = 'room' | 'props' | 'street' | 'block' | ''
/** `street` is the café's own front; `block` is everyone else's. */
export type Zone = 'room' | 'street' | 'block' | 'far'

interface Surface {
  /** Finished colour, or the colour a photographed texture is graded towards. */
  color?: string
  rough?: number
  /** Roughness range read from the texture's alpha. */
  roughness?: [number, number]
  metal?: number
  texture?: string
  repeat?: number
  bump?: number
  print?: keyof Prints
  coat?: number
  /** Reflection strength. */
  shine?: number
  glow?: string
  glowPower?: number
  opacity?: number
  /** Extra GLSL run once colour, roughness and normal are known. */
  detail?: string
  /** GLSL functions that `detail` calls. */
  helpers?: string
  double?: boolean
  sheen?: string
}

// Average colour of each photographed texture, so it can be graded to a target.
const average: Record<string, string> = {
  floor: '#93704d', oak: '#a17e57', walnut: '#a98971', brick: '#a97452', pavement: '#7f7466',
}

const tilt = /* glsl */`
void lean(inout vec3 n, vec2 slope) {
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
  vec2 s0 = dFdx(vDetailUv), s1 = dFdy(vDetailUv);
  vec3 p0 = cross(q1, n), p1 = cross(n, q0);
  vec3 T = p0 * s0.x + p1 * s1.x, B = p0 * s0.y + p1 * s1.y;
  float size = max(dot(T, T), dot(B, B));
  n = normalize(n - (T * slope.x + B * slope.y) * inversesqrt(max(size, 1e-12)));
}
`

// Hand-pressed glazed tile, stacked upright. UVs are metres.
const zellige = /* glsl */`
  vec2 size = vec2(.066, .154);
  vec2 cell = floor(vDetailUv / size), local = fract(vDetailUv / size);
  float pick = hash12(cell), pick2 = hash12(cell + 71.3);
  vec2 rim = min(local, 1. - local) * size;
  float wobble = (vnoise(vDetailUv * 90.) - .5) * .0011;
  float edge = min(rim.x, rim.y) + wobble;
  float px = fwidth(vDetailUv.x) + fwidth(vDetailUv.y);
  float grout = 1. - smoothstep(.0012 - px * .4, .0026 + px * .6, edge);
  float glaze = fbm(vDetailUv * 21. + pick * 40.);
  diffuseColor.rgb *= mix(.62, 1.5, pick) * mix(.78, 1.2, glaze);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.12, .7), pick2 * .35);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50, .47, .40), grout * .85);
  roughnessFactor = mix(roughnessFactor + glaze * .10, .9, grout);
  float bevel = smoothstep(.0075, .0015, edge);
  vec2 away = vec2(rim.x < rim.y ? sign(local.x - .5) : 0., rim.x < rim.y ? 0. : sign(local.y - .5));
  vec2 press = (vec2(vnoise(vDetailUv * 34. + 5.), vnoise(vDetailUv * 34. + 19.)) - .5) * .11;
  lean(normal, press + (vec2(pick, pick2) - .5) * .085 - away * bevel * .30 * (1. - grout));
`

const plaster = /* glsl */`
  float trowel = fbm(vDetailUv * 1.9), fine = fbm(vDetailUv * 17.);
  diffuseColor.rgb *= .93 + trowel * .11 + (fine - .5) * .045;
  lean(normal, (vec2(fbm(vDetailUv * 13. + 3.), fbm(vDetailUv * 13. + 9.)) - .47) * .13);
`

const marble = /* glsl */`
  vec2 m = vDetailUv * 5.;
  float warp = fbm(m * 1.3);
  float vein = 1. - abs(2. * fbm(m * .9 + warp * 1.7) - 1.);
  float vein2 = 1. - abs(2. * fbm(m * 2.3 + 7. + warp) - 1.);
  diffuseColor.rgb *= 1. - .34 * smoothstep(.86, 1., vein) - .10 * smoothstep(.88, 1., vein2) - .05 * warp;
`

const clay = /* glsl */`
  float bloom = fbm(vWorld.xz * 34. + vWorld.y * 21.);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .40, .27), smoothstep(.42, .75, bloom) * .42);
`

const kraft = /* glsl */`
  float crease = fbm(vDetailUv * 26.);
  diffuseColor.rgb *= .88 + crease * .24;
  lean(normal, (vec2(fbm(vDetailUv * 15. + 1.), fbm(vDetailUv * 15. + 8.)) - .47) * .55);
`

const cloth = /* glsl */`
  vec2 weave = vDetailUv * vec2(330., 200.);
  float thread = sin(weave.x * 3.14159) * sin(weave.y * 3.14159);
  float seen = 1. - smoothstep(.25, 1.1, fwidth(weave.x));
  diffuseColor.rgb *= 1. + thread * .16 * seen;
`

const hide = /* glsl */`
  float grain = fbm(vDetailUv * 85.), wear = fbm(vDetailUv * 5.);
  diffuseColor.rgb *= .84 + wear * .34;
  roughnessFactor += (wear - .5) * .2;
  lean(normal, (vec2(grain, fbm(vDetailUv * 85. + 31.)) - .47) * .22);
`

const leaf = /* glsl */`
  float rib = smoothstep(.045, .0, abs(vDetailUv.x - .5) * (1.15 - vDetailUv.y));
  float side = abs(fract((vDetailUv.y - abs(vDetailUv.x - .5) * .9) * 6.5) - .5);
  float splash = fbm(vec2(vDetailUv.x * 4.2, vDetailUv.y * 1.7) + vTint.r * 37.);
  float variegation = smoothstep(.46, .70, splash + vTint.r * .14) * uVariegation;
  diffuseColor.rgb = mix(diffuseColor.rgb * mix(.70, 1.2, vTint.r), uLeafLight, variegation * .85);
  diffuseColor.rgb = mix(diffuseColor.rgb, uLeafLight, rib * .5);
  diffuseColor.rgb *= 1. - .16 * smoothstep(.40, .5, side);
  diffuseColor.rgb *= mix(.45, 1., vTint.g);
`

const brushed = /* glsl */`
  float line = fbm(vec2(vWorld.x * 9. + vWorld.z * 9., vWorld.y * 900.));
  roughnessFactor += (line - .5) * .12;
`

// Rain darkens the pavement and pools in it; snow settles on whatever faces up.
const outside = /* glsl */`
  float up = smoothstep(.55, .9, vUp);
  float puddle = smoothstep(.45, .62, fbm(vWorld.xz * .8));
  diffuseColor.rgb *= 1. - uWet * up * .45;
  roughnessFactor = mix(roughnessFactor, mix(.45, .06, puddle), uWet * up);
  float drift = smoothstep(.18, .62, up * (.45 + fbm(vWorld.xz * 2.6) * .9)) * uSnow * (1. - cleared);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .90, .96), drift);
  roughnessFactor = mix(roughnessFactor, .92, drift);
`

/** A street's worth of trim in one mesh, each piece carrying its own colour. */
const painted = 'diffuseColor.rgb = vTint * vTint;'

const surfaces: Record<string, Surface> = {
  floor: { texture: 'floor', color: '#a87a4b', roughness: [.22, .62], bump: 1.6, shine: .9 },
  ceiling: { color: '#f6ecd9', rough: .95, detail: plaster },
  plaster: { color: '#f4e4c8', rough: .92, detail: plaster, shine: .4 },
  brick: { texture: 'brick', color: '#a8644a', roughness: [.75, 1], bump: 1.4, shine: .3 },
  'brick-white': { texture: 'brick', color: '#eadcc6', roughness: [.6, .95], bump: 1.5, shine: .5, detail: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.83, .73, .58), .55);' },
  beam: { texture: 'oak', color: '#8a5a33', roughness: [.6, .95], shine: .5 },
  cream: { color: '#efe2c9', rough: .55 },
  oak: { texture: 'oak', color: '#bd8347', roughness: [.34, .66], shine: .8 },
  counter: { texture: 'oak', color: '#b9783c', roughness: [.16, .42], shine: 1.15 },
  'door-oak': { texture: 'oak', color: '#b0733a', roughness: [.3, .6] },
  tile: { color: '#1f5a45', rough: .12, detail: zellige, shine: 1.1 },
  dark: { color: '#1c1916', rough: .46 },
  marble: { color: '#f3eee4', rough: .16, detail: marble },
  iron: { color: '#211e1b', rough: .5 },
  bentwood: { color: '#3a2114', rough: .34, coat: .3 },
  walnut: { texture: 'walnut', color: '#7a4526', roughness: [.22, .44], repeat: 1, coat: .5, shine: .9 },
  'walnut-dull': { texture: 'walnut', color: '#6d3f25', roughness: [.4, .62] },
  leather: { color: '#a85f36', rough: .42, detail: hide },
  'leather-green': { color: '#1f4a3a', rough: .46, detail: hide },
  band: { color: '#1d6f69', rough: .7 },
  paper: { color: '#f3e8cf', rough: .95, shine: .3 },
  notes: { print: 'notes', rough: .95, shine: .3 },
  linen: { print: 'linen', rough: 1, detail: cloth, shine: .15 },
  runner: { print: 'runner', rough: 1, detail: cloth, shine: .15 },
  terracotta: { color: '#bb5f38', rough: .85, detail: clay, shine: .5 },
  soil: { color: '#2a1b12', rough: 1, shine: .1 },
  beans: { print: 'beans', rough: .38 },
  bean: { color: '#3c210f', rough: .34 },
  coffee: { color: '#1d0c05', rough: .06 },
  crema: { print: 'crema', rough: .28 },
  'ceramic-cream': { color: '#f3e5c9', rough: .13, coat: .4 },
  'ceramic-green': { color: '#3c7f69', rough: .13, coat: .4 },
  'ceramic-red': { color: '#cf2311', rough: .10, coat: .5 },
  'ceramic-mustard': { color: '#dd9c30', rough: .13, coat: .4 },
  'enamel-green': { color: '#164a38', rough: .17, coat: .4 },
  'enamel-white': { color: '#fdf6e6', rough: .35 },
  'bag-kraft': { color: '#c99f68', rough: .9, detail: kraft, shine: .4 },
  'bag-green': { color: '#2d5a48', rough: .62, detail: kraft },
  'bag-rust': { color: '#bd5126', rough: .62, detail: kraft },
  'bag-art': { print: 'bag', rough: .8, shine: .4 },
  'book-rust': { color: '#ad401d', rough: .7 }, 'book-green': { color: '#2c5a49', rough: .7 }, 'book-cream': { color: '#e8dab8', rough: .8 },
  'book-navy': { color: '#22344e', rough: .7 }, 'book-mustard': { color: '#cf942e', rough: .7 },
  'bike-paint': { color: '#d4470f', rough: .16, coat: 1 },
  tape: { color: '#7c4825', rough: .75 }, saddle: { color: '#5e331c', rough: .45, detail: hide },
  tire: { color: '#191817', rough: .85 }, tanwall: { color: '#bd8c56', rough: .85 },
  dough: { color: '#cf8b45', rough: .7 }, 'glaze-pink': { color: '#e8948d', rough: .2 }, 'glaze-coffee': { color: '#572c13', rough: .16 }, 'glaze-cream': { color: '#f5e4c4', rough: .2 },
  chalkboard: { print: 'board', rough: .92, shine: .25 },
  clock: { print: 'clock', rough: .6, shine: .4, detail: 'if (length(vMapUv - .5) > .497) discard;' },
  'print-painting': { print: 'painting', rough: .35 }, 'print-ride': { print: 'ride', rough: .35 },
  'print-poster': { print: 'poster', rough: .5 }, 'print-small': { print: 'bridge', rough: .5 },
  shopfront: { color: '#17473a', rough: .5, shine: .8 },
  stone: { color: '#b8ac98', rough: .85 },
  pavement: { texture: 'pavement', color: '#8f867b', roughness: [.7, 1], bump: 1.1, shine: .6 },
  planter: { color: '#4c3a2a', rough: .7 },
  'a-board': { print: 'aboard', rough: .9, shine: .25 },
  leaf: { color: '#5a8f22', rough: .38, detail: leaf, double: true, shine: .55 },
  'leaf-dark': { color: '#256025', rough: .30, detail: leaf, double: true, shine: .6 },
  spruce: { color: '#4f8a60', rough: .75, double: true, shine: .3, detail: 'diffuseColor.rgb *= mix(vec3(.85, .95, .98), vec3(1.7, 1.6, 1.2), vTint.r) * vTint.g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.5, 1.56, 1.66), uSnow * smoothstep(-.1, .6, vUp + (vnoise(vWorld.xz * 31.) - .5) * .9) * .85);' },
  dogwood: { color: '#a32a1a', rough: .45 },
  berry: { color: '#c61d12', rough: .16, coat: .5 },
  pumpkin: { color: '#d8641a', rough: .42, shine: .7 }, 'pumpkin-stem': { color: '#7c6c3a', rough: .85 },
  rug: { print: 'rug', rough: 1, detail: cloth, shine: .1 },
  petal: { color: '#f0a48e', rough: .7, double: true, shine: .2, detail: 'diffuseColor.rgb *= mix(vec3(1.), vec3(1.05, .72, .60), vTint.r);' },
  stem: { color: '#6f8c33', rough: .6 },
  chrome: { color: '#d6d3ce', rough: .045, metal: 1 },
  steel: { color: '#c2beb8', rough: .24, metal: 1, detail: brushed },
  brass: { color: '#d8a24a', rough: .22, metal: 1 },
  nameplate: { print: 'nameplate', rough: .38, metal: .55 },
  'dial-steam': { print: 'dialSteam', rough: .6, shine: .2 }, 'dial-pump': { print: 'dialPump', rough: .6, shine: .2 },
  needle: { color: '#15100c', rough: .5 },
  sign: { print: 'sign', rough: .5, metal: .25 },
  'brick-red': { texture: 'brick', color: '#a2543d', roughness: [.75, 1], bump: 1.5, shine: .3 },
  'brick-ox': { texture: 'brick', color: '#8a3d2d', roughness: [.75, 1], bump: 1.5, shine: .3 },
  'brick-buff': { texture: 'brick', color: '#d3b68c', roughness: [.75, 1], bump: 1.3, shine: .3 },
  'brick-brown': { texture: 'brick', color: '#80523e', roughness: [.75, 1], bump: 1.5, shine: .3 },
  'brick-dull': { texture: 'brick', color: '#8d6350', roughness: [.8, 1], bump: 1, shine: .2 },
  asphalt: { color: '#716e6b', rough: .93, detail: asphalt, helpers: bicycle, shine: .5 },
  kerbstone: { color: '#b1a899', rough: .9, detail: 'diffuseColor.rgb *= .82 + .3 * vnoise(vWorld.xz * 34.) + .10 * step(.012, abs(fract((vWorld.x + vWorld.z) / 1.8) - .5));' },
  paint: { color: '#ffffff', rough: .55, detail: painted, shine: .6 },
  'iron-paint': { color: '#ffffff', rough: .5, detail: painted, shine: .6 },
  canvas: { color: '#ffffff', rough: .95, detail: `${painted} diffuseColor.rgb *= 1.08;`, double: true, shine: .2 },
  'car-paint': { color: '#ffffff', rough: .34, coat: .9, detail: painted },
  'car-glass': { color: '#10161a', rough: .06, shine: 1.5 },
  'street-sign': { print: 'signs', rough: .6, shine: .4 },
  spire: { color: '#4f7d6e', rough: .7 },
}

function graded(target: string, texture?: string) {
  const color = new Color(target)
  if (!texture) return color
  const from = new Color(average[texture])
  return color.setRGB(color.r / from.r, color.g / from.g, color.b / from.b)
}

export interface Kit {
  light: Light
  maps: Lightmaps
  scale: Record<Layer, number>
  /** The block's light was measured on its own. */
  blockScale: Record<Layer, number>
  outside: Outside
  textures: Record<string, Texture>
  prints: Prints
  /** Leaf and flower colours for the time of year. */
  palette: { leaf: string, light: string, petal: string }
}

const dappledLights = (shade: string) => ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= ${shade};`,
)

/** Teaches a standard material about baked light, live dappled sun and
 *  reflections that line up with the walls of the room. */
function brew(material: MeshStandardMaterial, kit: Kit, options: { atlas: Atlas, zone: Zone, surface: Surface, baked: boolean, tint: boolean, sway: boolean }) {
  const { atlas, zone, surface, baked, tint, sway } = options
  const { light, maps, outside: air } = kit, block = zone === 'block', scale = block ? kit.blockScale : kit.scale
  // Mist lies over the street, and the café's own pavement has to meet it halfway.
  const misty = block || (zone === 'street' && surface.texture === 'pavement')
  material.customProgramCacheKey = () => JSON.stringify([atlas !== '', zone, misty, baked, tint, sway, surface.detail, surface.roughness, surface.shine])
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, light, block && { uSunShare: air.uSunShare }, misty && { uHorizon: air.uHorizon, uHaze: air.uHaze, uFlash: air.uFlash }, {
      uScale: { value: [scale.sky, scale.sun, scale.lamp] },
      uLeafLight: { value: new Color(kit.palette.light) },
      uVariegation: { value: material.name === 'leaf' ? 1 : .25 },
      ...(atlas && { bakeSky: { value: maps[atlas].sky }, bakeSun: { value: maps[atlas].sun }, bakeLamp: { value: maps[atlas].lamp } }),
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vWorld; varying vec2 vDetailUv; varying float vUp;
        ${atlas ? 'attribute vec2 bakeUv; varying vec2 vBakeUv;' : ''}
        ${baked ? 'attribute vec4 _sky, _sun, _lamp; varying vec4 vBakeSky; varying vec3 vBakeSun, vBakeLamp;' : ''}
        ${tint ? 'attribute vec4 tint; varying vec3 vTint;' : ''}
        ${sway ? 'uniform float uTime;' : ''}`)
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        ${sway ? /* glsl */`{
          vec3 at = (modelMatrix * vec4(position, 1.)).xyz;
          float gust = sin(uTime * .9 + at.x * 3.1 + at.y * 2.3) + .6 * sin(uTime * 2.1 + at.z * 5. + at.x * 4.);
          transformed += vec3(gust * .0032, sin(uTime * 1.7 + at.x * 9.) * .0014, cos(uTime * 1.1 + at.y * 4.) * .0026) * tint.b ${zone === 'street' ? '* 2.' : ''};
        }` : ''}`)
      .replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
        vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
        vUp = normalize(mat3(modelMatrix) * objectNormal).y;
        vDetailUv = ${surface.detail ? 'uv' : 'vec2(0.)'};
        ${atlas ? 'vBakeUv = bakeUv;' : ''}
        ${baked ? 'vBakeSky = _sky; vBakeSun = _sun.rgb; vBakeLamp = _lamp.rgb;' : ''}
        ${tint ? 'vTint = tint.rgb;' : ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        ${noise}
        varying vec3 vWorld; varying vec2 vDetailUv; varying float vUp;
        uniform vec3 uSkyIn, uSkyOut, uBounce, uLamp, uSunFrom, uProbe, uRoomLow, uRoomHigh, uLeafLight;
        uniform float uTime, uDapple, uSnow, uWet, uEvening, uVariegation, uBare;
        uniform float uScale[3];
        ${atlas ? 'uniform sampler2D bakeSky, bakeSun, bakeLamp; varying vec2 vBakeUv;' : ''}
        ${baked ? 'varying vec4 vBakeSky; varying vec3 vBakeSun, vBakeLamp;' : ''}
        ${tint ? 'varying vec3 vTint;' : ''}
        vec3 baked; float shelter, cleared = 0.;
        ${misty ? 'uniform float uHaze, uFlash; uniform vec3 uHorizon;' : ''}
        ${block ? 'uniform float uSunShare; float sunlit; float dapple();' : ''}
        void gather() {
          vec3 sky, sun, lamp;
          shelter = 1.;
          ${atlas
            ? 'sky = texture2D(bakeSky, vBakeUv).rgb; sun = texture2D(bakeSun, vBakeUv).rgb; lamp = texture2D(bakeLamp, vBakeUv).rgb;'
            : baked ? 'sky = vBakeSky.rgb; sun = vBakeSun; lamp = vBakeLamp; shelter = vBakeSky.a;' : 'sky = vec3(.4); sun = vec3(.1); lamp = vec3(.1);'}
          ${block ? /* glsl */`
          // Out here the bake holds the sun itself. Trees only break it up in places.
          sunlit = dot(sun * sun, vec3(.33)) * uScale[1];
          // Brighter with every step away, as a street looks from indoors, but level with
          // the café's own pavement where the two meet.
          float over = smoothstep(0., 7., max(vWorld.x - 4., vWorld.z - 4.4));
          sun *= sqrt(mix(1., dapple(), .6 * smoothstep(.40, .62, fbm(vWorld.xz * .16 + vWorld.y * .1 + 2.))));` : ''}
          baked = sky * sky * uScale[0] * ${zone === 'room' ? 'uSkyIn' : block ? 'uSkyOut * (1. + .5 * over)' : 'uSkyOut'}
            + sun * sun * uScale[1] * ${block ? 'uSunShare * (1.55 + 1.6 * over)' : 'uBounce'} + lamp * lamp * uScale[2] * uLamp${zone === 'room' ? '' : ' * 2.4'};
        }
        // Sunlight that has come through the trees outside.
        float dapple() {
          vec3 side = normalize(cross(uSunFrom, vec3(0., 1., 0.))), over = cross(side, uSunFrom);
          vec2 p = vec2(dot(vWorld, side), dot(vWorld, over));
          vec2 breeze = vec2(sin(uTime * .37) * .05 + sin(uTime * .91) * .018, cos(uTime * .29) * .035);
          float boughs = fbm(p * 1.55 + breeze + 4.), leaves = fbm(p * 6.2 + breeze * 3.4);
          float open = smoothstep(.27, .50, boughs * .62 + leaves * .40);
          // With the leaves gone, only the branches are left to cast anything.
          float limbs = smoothstep(.0, .055, abs(fbm(p * .9 + breeze + 2.) - .46)) * smoothstep(.0, .05, abs(fbm(p * 2.3 + breeze * 2. + 9.) - .47));
          open = mix(open, .30 + .70 * limbs, uBare);
          return mix(1., mix(.16, 1.12, open), uDapple);
        }
        ${tilt}
        ${surface.helpers ?? ''}`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
        ${surface.roughness ? `roughnessFactor = mix(${surface.roughness[0].toFixed(3)}, ${surface.roughness[1].toFixed(3)}, diffuseColor.a); diffuseColor.a = 1.;` : ''}`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        ${surface.detail ? `{ ${surface.detail} }` : ''}
        ${zone === 'street' || block ? `{ ${outside} }` : ''}
        gather();`)
      .replace('#include <lights_fragment_maps>', /* glsl */`
        {
          // Let relief catch the window light the bake can't see.
          vec3 toWindow = normalize((viewMatrix * vec4(.62, .45, -.35, 0.)).xyz);
          float relief = clamp(1. + 1.5 * (dot(normal, toWindow) - dot(nonPerturbedNormal, toWindow)), .35, 1.8);
          irradiance += PI * baked * relief;
        }
        #ifdef USE_ENVMAP
          float lum = dot(baked, vec3(.3, .55, .15));
          float reach = ${surface.metal ? 'mix(.30, 1., shelter)' : '(.25 + .75 * smoothstep(0., .12, lum)) * mix(.35, 1., shelter)'};
          radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * reach * ${(surface.shine ?? 1).toFixed(2)};
          #ifdef USE_CLEARCOAT
            clearcoatRadiance += getIBLRadiance(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness) * reach;
          #endif
        #endif`)
    // A polished edge can throw back more sun than a half-float can hold.
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(40.));\n'
      + (misty ? 'outgoingLight = mix(outgoingLight, uHorizon + uFlash * .5, clamp(1. - exp(-length(vViewPosition) * mix(.0006, .022, uHaze)), 0., .97));\n' : '')
      + '#include <opaque_fragment>')
    // Reflections meet the walls instead of floating at infinity.
    shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', /* glsl */`
      #ifdef USE_ENVMAP
      vec3 getIBLIrradiance(const in vec3 n) { return vec3(0.); }
      vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 n, const in float rough) {
        vec3 r = reflect(-viewDir, n);
        r = normalize(mix(r, n, pow4(rough)));
        r = transformDirectionByInverseViewMatrix(r, viewMatrix);
        ${zone === 'room' ? /* glsl */`
        vec3 a = (uRoomHigh - vWorld) / r, b = (uRoomLow - vWorld) / r;
        vec3 far = max(a, b);
        float t = min(min(far.x, far.y), far.z);
        r = vWorld + r * max(t, .0) - uProbe;` : ''}
        return textureLod(envMap, envMapRotation * r, roughnessToMip(rough)).rgb * envMapIntensity;
      }
      #endif`)
    // The block has no live shadows. Its sun is all in the bake, but for the glint.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', dappledLights(block ? 'smoothstep(.12, .34, sunlit)' : 'dapple()'))
    if (block) shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directDiffuse = vec3(0.);')
  }
}


export function createMaterial(name: string, kit: Kit, { atlas, zone, baked, tint }: { atlas: Atlas, zone: Zone, baked: boolean, tint: boolean }): Material {
  // Lamplight colour, and how hard it burns by night and by day.
  const glow: Record<string, [string, number, number]> = { bulb: ['#ffcf94', 9, 4.5], opal: ['#ffdcae', 2.4, 1.2], neon: ['#ff4a1e', 3.4, 1.5], fairy: ['#ffb866', 8, 3], 'lantern-glass': ['#ffd6a0', 6.5, 1.1] }
  if (name.startsWith('signal-')) return Object.assign(new MeshBasicMaterial(), { name })
  if (glow[name]) {
    const lit = new MeshBasicMaterial({ color: new Color(glow[name][0]) })
    lit.name = name
    lit.userData.glow = glow[name][1]
    lit.userData.glowByDay = glow[name][2]
    lit.userData.color = new Color(glow[name][0])
    return lit
  }
  if (name === 'window-letters' || name === 'door-letters') {
    return Object.assign(new MeshStandardMaterial({
      map: name === 'window-letters' ? kit.prints.window : kit.prints.door, transparent: true, depthWrite: false, side: DoubleSide,
      roughness: .35, metalness: .3, emissive: new Color('#ffffff'), emissiveIntensity: 0,
    }), { name })
  }
  if (['glass', 'window', 'gauge-glass', 'upper-pane'].includes(name)) {
    const pane = new MeshPhysicalMaterial({
      color: name === 'upper-pane' ? '#20303a' : name === 'window' ? '#dfeae6' : '#f4f6f2',
      roughness: name === 'window' ? .03 : .05, metalness: 0, transparent: name !== 'upper-pane',
      opacity: name === 'glass' ? .10 : name === 'window' ? .035 : name === 'gauge-glass' ? .05 : 1,
      side: name === 'glass' ? DoubleSide : FrontSide, depthWrite: name === 'upper-pane', ior: 1.5,
    })
    pane.name = name
    if (name === 'window') pane.side = DoubleSide
    glaze(pane, kit, zone, name === 'glass' ? 1.5 : 1)
    return pane
  }

  const surface = { ...surfaces[name] }
  if (!surfaces[name]) throw new Error(`No surface called ${name}`)
  if (name === 'leaf' && zone === 'street') surface.color = kit.palette.leaf
  if (name === 'petal') surface.color = kit.palette.petal
  const map = surface.print ? kit.prints[surface.print] : surface.texture ? kit.textures[surface.texture] : null
  const normalMap = surface.texture && surface.bump ? kit.textures[`${surface.texture}-n`] : null
  const material = new (surface.coat ? MeshPhysicalMaterial : MeshStandardMaterial)({
    color: surface.print ? '#ffffff' : graded(surface.color ?? '#ffffff', surface.texture),
    map, normalMap, normalScale: new Vector2(surface.bump ?? 1, surface.bump ?? 1),
    roughness: surface.rough ?? 1, metalness: surface.metal ?? 0, side: surface.double ? DoubleSide : FrontSide,
    ...(surface.coat && { clearcoat: surface.coat, clearcoatRoughness: .06 }),
  })
  material.name = name
  brew(material, kit, { atlas, zone, surface, baked, tint, sway: tint && (name.startsWith('leaf') || name === 'petal' || name === 'spruce') })
  return material
}

/** Clear glass: mostly its reflection, stronger at a glance than head-on. */
function glaze(material: MeshPhysicalMaterial, { light }: Kit, zone: Zone, strength: number) {
  const pane = material.name === 'window'
  material.customProgramCacheKey = () => `glaze-${zone}-${strength}-${pane}`
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, light)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec2 vPane;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz; vPane = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
${noise}
${wetGlass}
varying vec3 vWorld; varying vec2 vPane; uniform vec3 uProbe, uRoomLow, uRoomHigh, uSkyOut;`)
      .replace('#include <envmap_physical_pars_fragment>', /* glsl */`
        #ifdef USE_ENVMAP
        vec3 getIBLIrradiance(const in vec3 n) { return vec3(0.); }
        vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 n, const in float rough) {
          vec3 r = transformDirectionByInverseViewMatrix(reflect(-viewDir, n), viewMatrix);
          if (all(greaterThan(vWorld, uRoomLow - .02)) && all(lessThan(vWorld, uRoomHigh + .02))) {
            vec3 far = max((uRoomHigh - vWorld) / r, (uRoomLow - vWorld) / r);
            r = vWorld + r * max(min(min(far.x, far.y), far.z), 0.) - uProbe;
          }
          return textureLod(envMap, envMapRotation * r, roughnessToMip(rough)).rgb * envMapIntensity;
        }
        #endif`)
      .replace('#include <opaque_fragment>', /* glsl */`
        float facing = min(1., abs(dot(normalize(vViewPosition), normal)));
        float shineThrough = pow(1. - facing, 4.) * .85 + .04;
        diffuseColor.a = ${material.transparent ? `clamp(diffuseColor.a + shineThrough * ${strength.toFixed(2)}, 0., 1.)` : '1.'};
        outgoingLight = min(${material.transparent ? 'mix(totalDiffuse, totalSpecular / max(shineThrough + .03, .05), .93)' : 'outgoingLight'}, vec3(24.));
        ${pane ? /* glsl */`{
          vec2 at = vec2(vWorld.x + vWorld.z, vWorld.y);
          vec3 day = uSkyOut * mix(.55, .16, uEvening) + .02;
          vec2 wet = uWet > .01 ? drops(at) : vec2(0.);
          outgoingLight = mix(outgoingLight, day * wet.y, wet.x * uWet);
          diffuseColor.a = mix(diffuseColor.a, .62, wet.x * uWet);
          // How big a pane is here, from how fast its own coordinates go by.
          vec2 lite = vec2(length(vec2(dFdx(at.x), dFdy(at.x))) / max(length(vec2(dFdx(vPane.x), dFdy(vPane.x))), 1e-6), length(vec2(dFdx(at.y), dFdy(at.y))) / max(length(vec2(dFdx(vPane.y), dFdy(vPane.y))), 1e-6));
          float ice = uIce > .01 ? rime(fract(vec2(vPane.x, 1. - vPane.y)), min(lite, 2.5), at) * uIce : 0.;
          outgoingLight = mix(outgoingLight, day * 1.35, ice);
          diffuseColor.a = mix(diffuseColor.a, .82, ice);
        }` : ''}
        #include <opaque_fragment>`)
  }
}

/** Weather on the glass itself. `at` and `size` are in metres, `p` runs 0 to 1 across a pane. */
const wetGlass = /* glsl */`
  uniform float uTime, uWet, uIce, uEvening;
  // How much of a drop is here, and how brightly it's bending the sky.
  vec2 drops(vec2 at) {
    vec2 g = at * 46., c = floor(g), f = fract(g) - .5;
    float h = hash12(c);
    vec2 off = (vec2(hash12(c + 3.1), hash12(c + 7.7)) - .5) * .5;
    float r = .10 + .26 * h * h;
    vec2 q = (f - off) * vec2(1.1, .9);
    float bead = smoothstep(r, r * .55, length(q)) * step(.48, h);
    float glow = .35 + 1.5 * smoothstep(.1, -r, q.y);
    // And the ones that got heavy enough to run.
    float lane = floor(at.x * 15.), wander = (vnoise(vec2(lane * 7., at.y * 5.)) - .5) * .5;
    float speed = .10 + .22 * hash12(vec2(lane, 4.));
    float y = fract(at.y * .55 + uTime * speed + hash12(vec2(lane, 1.)) * 9.);
    float x = fract(at.x * 15.) - .5 + wander;
    float run = smoothstep(.10, .03, abs(x)) * smoothstep(.0, .012, y) * smoothstep(.42, .0, y) * step(.45, hash12(vec2(lane, 8.)));
    float head = smoothstep(.17, .08, length(vec2(x, (y - .012) * 16.))) * step(.45, hash12(vec2(lane, 8.)));
    float seen = 1. - smoothstep(.003, .011, fwidth(at.y));
    return vec2(max(max(bead, run * .55), head) * mix(.10, 1., seen), mix(glow, 1.2, max(run, head)));
  }
  // Ferns of frost, thickest in the bottom corners of every pane.
  float rime(vec2 p, vec2 size, vec2 at) {
    float across = min(p.x, 1. - p.x) * size.x, low = p.y * size.y;
    float reach = .13 + .07 * vnoise(at * 2.3);
    float fern = fbm(at * 22.) * .5 + abs(fbm(at * 52.) - .5) * .8;
    float corner = smoothstep(1.05, .1, (across * .8 + low) / reach + (fern - .35) * 1.3);
    float hem = smoothstep(1., .0, low / .035 + (fern - .3) * 1.8);
    return max(corner * (.55 + .45 * fern), hem * .7);
  }
`

export function prepareTexture(texture: Texture, color: boolean, anisotropy: number) {
  texture.wrapS = texture.wrapT = RepeatWrapping
  if (color) texture.colorSpace = SRGBColorSpace
  texture.anisotropy = anisotropy
  return texture
}

import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, Vector3, type IUniform, type Material,
} from 'three'
import { noise, type Light } from './light'

export interface Outside {
  uZenith: IUniform<Color>
  uHorizon: IUniform<Color>
  uCloud: IUniform<Color>
  uCover: IUniform<number>
  uDaylight: IUniform<Color>
  uSunShare: IUniform<number>
  uLit: IUniform<number>
  uHaze: IUniform<number>
  uFlash: IUniform<number>
  uFoliage: IUniform<Color>
  uFoliageLight: IUniform<Color>
  uGrass: IUniform<Color>
  uGrassLight: IUniform<Color>
  /** 1 while the leaves are turning. */
  uAutumn: IUniform<number>
  uFrost: IUniform<number>
}

export function createOutside(): Outside {
  return {
    uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uCloud: { value: new Color() }, uCover: { value: .4 },
    uDaylight: { value: new Color() }, uSunShare: { value: 1 }, uLit: { value: 0 }, uHaze: { value: 0 }, uFlash: { value: 0 },
    uFoliage: { value: new Color() }, uFoliageLight: { value: new Color() }, uFrost: { value: 0 },
    uGrass: { value: new Color() }, uGrassLight: { value: new Color() }, uAutumn: { value: 0 },
  }
}

export const shared = /* glsl */`
  ${noise}
  uniform vec3 uZenith, uHorizon, uCloud, uDaylight, uSunFrom, uFoliage, uFoliageLight, uGrass, uGrassLight;
  uniform float uCover, uSunShare, uLit, uHaze, uFlash, uTime, uSnow, uFrost, uAutumn, uBare;
  // Maples first, then the oaks and elms, and always one holding out.
  vec3 turning(float t) {
    vec3 c = mix(vec3(.40, .040, .014), vec3(.70, .150, .018), smoothstep(0., .26, t));
    c = mix(c, vec3(.88, .43, .035), smoothstep(.26, .58, t));
    return mix(c, vec3(.36, .34, .05), smoothstep(.74, .95, t));
  }
  vec3 haze(vec3 color, float distance_, float amount) {
    float thick = 1. - exp(-distance_ * mix(.0006, .022, uHaze) * amount);
    return mix(color, uHorizon + uFlash * .5, clamp(thick, 0., .97));
  }
`

const passWorld = /* glsl */`
  varying vec3 vWorld; varying vec3 vNormalW; varying vec2 vUv2; varying vec4 vTint;
  attribute vec4 tint;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vUv2 = uv;
    vTint = tint;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

/** Street trees beyond the window seat, as [x, z, height]. */
export const sideTrees = [[7.6, -1.2, 6.6], [8.8, -5.4, 7.4], [12.5, -9.6, 8.2], [13.4, -2.6, 8.8], [10.4, 3.4, 7.2], [16, -6.4, 9.4], [17, 1.5, 9]] as const

export function createFar(name: string, light: Light, outside: Outside): Material {
  const bodies: Record<string, string> = {
    city: /* glsl */`
      float side = dot(n, uSunFrom);
      vec3 wall = vTint.rgb * vTint.rgb;
      vec3 color = wall * (uDaylight * (.36 + .20 * n.y) + vec3(1., .82, .6) * uSunShare * max(side, 0.) * 1.5);
      if (vUv2.x > -5. && abs(n.y) < .5) {
        vec2 pitch = vec2(.72, 1.28), cell = floor(vUv2 / pitch), f = fract(vUv2 / pitch);
        float sharp = 1. - smoothstep(.25, 1.1, fwidth(vUv2.y / pitch.y));
        float pane = step(.17, f.x) * step(f.x, .85) * step(.22, f.y) * step(f.y, .82);
        pane = mix(.42, pane, sharp);
        vec3 glass = mix(uZenith, uHorizon, .45 + .3 * hash12(cell)) * (.34 + .30 * max(0., -n.z));
        color = mix(color, glass, pane * .62);
        float home = step(1.02 - vTint.a * (.18 + .75 * smoothstep(.35, .75, vnoise(cell * vec2(.13, .55) + vTint.r * 90.))), hash12(cell + 13.7));
        vec3 bulb = mix(vec3(1., .62, .26), vec3(1., .86, .62), hash12(cell + 5.1)) * (.45 + 1.1 * hash12(cell + 2.2));
        color += bulb * pane * mix(vTint.a * .28, home, sharp) * uLit * 1.15;
      }
      color = mix(color, vec3(.8, .85, .92) * (uDaylight * .7), step(.5, n.y) * uFrost);
      gl_FragColor = vec4(haze(color, length(vWorld - cameraPosition), 1.), 1.);`,
    'city-halo': 'gl_FragColor = vec4(haze(mix(vec3(.72,.76,.8) * uDaylight, vec3(1.8, 1.7, 1.5), uLit), length(vWorld - cameraPosition), .7), 1.);',
    'city-dark': 'gl_FragColor = vec4(haze(vec3(.10) * uDaylight, length(vWorld - cameraPosition), 1.), 1.);',
    canopy: /* glsl */`
      // Bare woods from a long way off: a haze of twigs you can nearly see through.
      float edge = abs(dot(n, normalize(cameraPosition - vWorld)));
      if (uBare > .5 && vnoise(vWorld.xy * vec2(7., 3.2) + vWorld.z * 5.) > .30 + edge * .75) discard;
      float clumps = fbm(vWorld.xz * 1.35 + vWorld.y * 1.1), leaves = fbm(vWorld.xy * 5.3 + vWorld.z * 4.1);
      float lit = clamp(.25 + .75 * vTint.g + (clumps - .45) * 1.1 + (leaves - .45) * .95, 0., 1.35);
      vec3 base = mix(uFoliage, uFoliageLight, smoothstep(.45, 1.15, lit + (vTint.r - .5) * .5));
      base = mix(base, turning(fract(vTint.r * 3.7 + .1 * leaves)) * (.55 + .6 * lit), uAutumn);
      vec3 color = base * (uDaylight * (.20 + .62 * lit) + vec3(1., .80, .5) * uSunShare * max(dot(n, uSunFrom), 0.) * lit * 1.1);
      float cap = smoothstep(.25, .75, n.y + (leaves - .5) * .9) * uFrost;
      color = mix(color, vec3(.84, .89, .98) * (uDaylight * .85 + uSunShare * .25), cap);
      gl_FragColor = vec4(haze(color, length(vWorld - cameraPosition), 1.), 1.);`,
    house: /* glsl */`
      vec3 wall = vTint.rgb * vTint.rgb;
      vec3 light = uDaylight * (.42 + .25 * n.y) + vec3(1., .8, .55) * uSunShare * max(dot(n, uSunFrom), 0.) * 1.2;
      vec3 color = wall * light;
      if (vWorld.y > -1.) {
        // Close enough across the road to have clapboard, trim and someone home.
        float v = vWorld.y + .45, u = dot(vWorld.xz, normalize(vec2(n.z, -n.x) + 1e-5));
        if (abs(n.y) < .2) {
          color *= .90 + .14 * smoothstep(.0, .25, fract(v / .19));
          vec2 cell = vec2(floor(u / 1.75), 0.), at = vec2(abs(fract(u / 1.75) - .5) * 1.75, abs(v - 1.62));
          float trim = step(at.x, .52) * step(at.y, .80), pane = step(at.x, .42) * step(at.y, .70) * (1. - step(at.y, .025));
          vec3 glass = mix(uZenith, uHorizon, .7) * .42 + vec3(1., .54, .20) * uLit * 1.15 * step(.35, hash12(cell + floor(vWorld.z * .2)));
          color = mix(color, vec3(.86, .83, .76) * light, trim);
          color = mix(color, glass, pane);
          color *= mix(.72, 1., smoothstep(0., .4, v));
        } else color *= .86 + .2 * step(.5, fract(vWorld.y / .16)) * hash12(floor(vWorld.zy * vec2(4., 6.)));
      }
      color = mix(color, vec3(.84, .89, .98) * (uDaylight * .8 + uSunShare * .2), smoothstep(.3, .6, n.y) * smoothstep(.25, .6, uFrost + (fbm(vWorld.zy * 1.6) - .5) * .8));
      gl_FragColor = vec4(haze(color, length(vWorld - cameraPosition), 1.), 1.);`,
    ground: /* glsl */`
      float tufts = fbm(vWorld.xz * 3.1), patches = fbm(vWorld.xz * .45);
      vec3 color = mix(uGrass, uGrassLight, clamp(patches * .9 + (tufts - .5) * .7, 0., 1.)) * .62;
      // Nobody has raked yet.
      if (uAutumn > .5) {
        float blur = fwidth(vWorld.x) + fwidth(vWorld.z), crowd = smoothstep(.30, .62, patches);
        for (int i = 0; i < 4; i++) {
          float k = float(i), many = 6.5 + k * 1.3;
          vec2 q = mat2(cos(k), sin(k), -sin(k), cos(k)) * vWorld.xz * many + k * 7.3, cell = floor(q);
          float die = hash12(cell + k * 31.);
          vec2 at = fract(q) - .5 - (vec2(hash12(cell + 4.7), hash12(cell + 8.1)) - .5) * .35;
          float turn = atan(at.x, at.y) + die * 40.;
          float edge = .19 + .13 * pow(abs(cos(turn * 2.5)), 1.5);
          float leaf = smoothstep(edge + .02 + blur * many * .5, edge - .02 - blur * many * .5, length(at)) * step(die, .30 + .62 * crowd);
          color = mix(color, turning(hash12(cell + 9.3 + k)) * (.62 + .30 * hash12(cell + 2.2)), leaf * mix(1., .55, smoothstep(.2, 1.5, blur * many)));
        }
      }
      float drifts = smoothstep(.62 - uFrost * .75, .95 - uFrost * .6, patches * .6 + tufts * .5);
      color = mix(color, vec3(.80, .86, .95), drifts * step(.02, uFrost));
      float shade = 1.;
      if (vWorld.y > -1.) {
        // The side street: verge, kerb, asphalt, kerb, front lawns.
        float road = step(18.6, vWorld.x) * step(vWorld.x, 23.4), kerb = step(18.35, vWorld.x) * step(vWorld.x, 23.65) - road;
        color = mix(color, mix(vec3(.13, .13, .14), vec3(.55, .58, .62), uSnow * .5) * (.8 + .4 * tufts), road);
        color = mix(color, vec3(.52, .50, .47), kerb);
        vec2 downsun = -normalize(uSunFrom.xz);
        float crowns = .26 * uSunShare * smoothstep(.38, .58, fbm(vWorld.xz * 2.2));
        for (int i = 0; i < 7; i++) {
          vec2 from = vWorld.xz - trunks[i];
          float along = dot(from, downsun), across = abs(dot(from, vec2(-downsun.y, downsun.x)));
          shade *= 1. - .62 * exp(-dot(from, from) * 5.);
          shade *= 1. - .45 * uSunShare * smoothstep(.17 + along * .02, .05, across) * step(0., along) * exp(-along * .10);
          shade *= 1. - crowns * smoothstep(3.6, 1.2, length(from - downsun * 9.));
        }
      }
      color *= uDaylight * .62 + vec3(1., .82, .58) * uSunShare * .55 + vec3(1., .6, .3) * uLit * .03;
      gl_FragColor = vec4(haze(color * shade, length(vWorld - cameraPosition), 1.4), 1.);`,
  }
  return Object.assign(new ShaderMaterial({
    uniforms: { ...light, ...outside } as unknown as Record<string, IUniform>,
    vertexShader: passWorld,
    fragmentShader: `${shared} varying vec3 vWorld; varying vec3 vNormalW; varying vec2 vUv2; varying vec4 vTint;
      ${name === 'ground' ? `const vec2 trunks[7] = vec2[7](${sideTrees.map(([x, z]) => `vec2(${x.toFixed(2)}, ${z.toFixed(2)})`).join(', ')});` : ''}
      void main() { vec3 n = normalize(vNormalW); ${bodies[name]} }`,
  }), { name })
}

export function createSky(light: Light, outside: Outside) {
  const sky = new Mesh(new SphereGeometry(700, 32, 24), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: { ...light, ...outside } as unknown as Record<string, IUniform>,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p; }',
    fragmentShader: /* glsl */`${shared} varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.);
        vec3 color = mix(uHorizon, uZenith, 1. - exp(-h * 3.4));
        float toSun = max(dot(d, uSunFrom), 0.);
        color += vec3(1., .78, .48) * uSunShare * (pow(toSun, 900.) * 40. + pow(toSun, 9.) * .55);
        vec2 p = d.xz / (h + .16) * 1.15 + vec2(uTime * .0045, 0.);
        float puff = fbm(p * 1.5) + .42 * fbm(p * 5.) - .20;
        float cloud = smoothstep(.72 - uCover * .62, 1.02 - uCover * .52, puff) * smoothstep(.0, .10, d.y);
        float under = smoothstep(.40, .95, fbm(p * 1.5 + vec2(.10, .07)));
        color = mix(color, uCloud * mix(1.12, .74, under), cloud * .92);
        float star = step(.9982, hash12(floor(d.xz / (h + .25) * 190.))) * smoothstep(.12, .5, h) * uLit * (1. - cloud);
        color += star * (.4 + .6 * sin(uTime * 2. + d.x * 300.));
        color = mix(color, uHorizon, uHaze * .8);
        color += uFlash * vec3(.8, .85, 1.) * .9;
        gl_FragColor = vec4(color, 1.);
      }`,
  }))
  sky.frustumCulled = false
  sky.renderOrder = -10
  return sky
}

/** 0 inside the café's walls, 1 outside. The wind can carry anything; it can't carry it in here. */
export const outOfDoors = /* glsl */`
  float outOfDoors(vec3 at) {
    return all(greaterThan(at.xz, vec2(-4.2, -7.77))) && all(lessThan(at.xz, vec2(3.18, .22))) ? 0. : 1.;
  }`

/** Rain and snow, kept strictly out of doors. One instanced quad per flake. */
export function createWeather(light: Light, outside: Outside, dense: boolean) {
  const share = dense ? 1 : .5
  const regions: [number, Vector3, Vector3][] = [
    [Math.round(1900 * share), new Vector3(-8, -.1, .35), new Vector3(15, 7, 5.2)],
    [Math.round(2400 * share), new Vector3(-5, -4, -21), new Vector3(20, 14, 13)],
    [Math.round(1300 * share), new Vector3(3.3, -2, -9), new Vector3(9, 9, 15)],
    // Just the other side of the glass, where you'd notice.
    [Math.round(460 * share), new Vector3(-.9, .2, -10.4), new Vector3(4.6, 3.4, 2.5)],
    [Math.round(620 * share), new Vector3(3.2, .2, -7.4), new Vector3(2.2, 3.4, 7.2)],
  ]
  const count = regions.reduce((sum, [n]) => sum + n, 0)
  const seed = new Float32Array(count * 4), low = new Float32Array(count * 3), size = new Float32Array(count * 3)
  let i = 0
  for (const [n, from, extent] of regions) for (let k = 0; k < n; k++, i++) {
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
    from.toArray(low, i * 3)
    extent.toArray(size, i * 3)
  }
  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.attributes.position)
  geometry.setAttribute('seed', new InstancedBufferAttribute(seed, 4))
  geometry.setAttribute('low', new InstancedBufferAttribute(low, 3))
  geometry.setAttribute('size', new InstancedBufferAttribute(size, 3))
  geometry.instanceCount = count
  const uniforms = { uTime: light.uTime, uDaylight: outside.uDaylight, uLit: outside.uLit, uRain: { value: 0 }, uFall: { value: 0 } }
  const mesh = new Mesh(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms,
    vertexShader: /* glsl */`
      attribute vec4 seed; attribute vec3 low, size;
      uniform float uTime, uRain; varying vec2 vAt; varying float vFade;
      ${outOfDoors}
      void main() {
        float speed = mix(.55 + seed.w * .5, 7.5 + seed.w * 2.5, uRain);
        vec3 p = seed.xyz;
        p.y = fract(p.y - uTime * speed / size.y);
        vec3 at = low + p * size;
        at.x += mix(sin(uTime * (.5 + seed.w) + seed.x * 40.) * .22 - p.y * .8, (1. - p.y) * -.5, uRain);
        at.z += mix(cos(uTime * (.4 + seed.w) + seed.z * 40.) * .16, 0., uRain);
        vec3 view = (viewMatrix * vec4(at, 1.)).xyz;
        float flake = .012 + seed.w * seed.w * .020;
        vec2 shape = mix(vec2(flake), vec2(.0035, .20 + seed.w * .16), uRain) * outOfDoors(at);
        view.xy += position.xy * shape;
        vAt = position.xy * 2.;
        vFade = smoothstep(.25, 1.1, -view.z);
        gl_Position = projectionMatrix * vec4(view, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uDaylight; uniform float uFall, uRain, uLit; varying vec2 vAt; varying float vFade;
      void main() {
        // A streak is thinner than a pixel, so its edges get sampled from outside it.
        vec2 at = clamp(vAt, -1., 1.);
        float shape = mix(1. - smoothstep(.35, 1., length(at)), (1. - abs(at.x)) * (1. - at.y * at.y), uRain);
        vec3 color = mix(vec3(1.05) * uDaylight + .15, vec3(.75, .82, .95) * uDaylight + mix(.34, .08, uLit * step(uDaylight.r, .4)), uRain);
        gl_FragColor = vec4(color, shape * vFade * uFall * mix(.96, .46, uRain));
      }`,
  }))
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 4
  return { mesh, uniforms }
}

// The two side windows, as [near z, far z, sill, head] on the plane x = 2.9.
const panes = [[-.95, -3.35, 1.0, 2.86], [-4.0, -6.3, 1.0, 2.86]] as const

/** Sunbeams through the side windows, and the dust that shows them up. */
export function createBeams(light: Light, dense: boolean) {
  const group = new Group()
  const uniforms = { uTime: light.uTime, uSunFrom: light.uSunFrom, uBeam: { value: 0 } }
  const direction = light.uSunFrom.value.clone().negate()
  const position: number[] = [], along: number[] = [], across: number[] = []
  for (const [z0, z1, low, high] of panes) {
    // Sheets of light running with the beam, stacked across each window.
    const sheets = dense ? 9 : 5
    for (let i = 0; i < sheets; i++) {
      const t = (i + .5) / sheets, z = z0 + (z1 - z0) * t
      const a = new Vector3(2.88, low + .06, z), b = new Vector3(2.88, high - .06, z)
      const reach = 5.4
      const c = b.clone().addScaledVector(direction, reach), d = a.clone().addScaledVector(direction, reach)
      for (const [p, u, v] of [[a, 0, 0], [b, 0, 1], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 1, 0]] as const) {
        position.push(p.x, p.y, p.z)
        along.push(u)
        across.push(v)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('along', new BufferAttribute(new Float32Array(along), 1))
  geometry.setAttribute('across', new BufferAttribute(new Float32Array(across), 1))
  const beams = new Mesh(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms,
    vertexShader: 'attribute float along, across; varying float vAlong, vAcross; varying vec3 vWorld; void main() { vAlong = along; vAcross = across; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`${noise}
      uniform float uTime, uBeam; uniform vec3 uSunFrom; varying float vAlong, vAcross; varying vec3 vWorld;
      void main() {
        vec3 side = normalize(cross(uSunFrom, vec3(0., 1., 0.))), over = cross(side, uSunFrom);
        vec2 p = vec2(dot(vWorld, side), dot(vWorld, over));
        float gaps = smoothstep(.30, .62, fbm(p * 2.6 + vec2(sin(uTime * .37) * .05, 0.) + 4.));
        float smoke = .55 + .45 * fbm(vWorld.xy * 1.6 + uTime * .04);
        vec3 look = normalize(vWorld - cameraPosition);
        float facing = 1. - pow(min(abs(dot(look, uSunFrom)), 1.), 6.);
        float edge = smoothstep(0., .12, vAcross) * smoothstep(1., .88, vAcross);
        float fade = smoothstep(0., .05, vAlong) * pow(max(1. - vAlong, 0.), 1.5);
        gl_FragColor = vec4(vec3(1., .80, .52) * gaps * smoke * facing * edge * fade * uBeam * ${dense ? '.050' : '.085'}, 1.);
      }`,
  }))
  beams.renderOrder = 5
  beams.frustumCulled = false

  const count = dense ? 620 : 260
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
  const motes = new BufferGeometry()
  motes.setAttribute('position', new BufferAttribute(seeds, 3))
  const dust = new Points(motes, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...uniforms, uPixels: { value: 1 } },
    vertexShader: /* glsl */`
      uniform float uTime, uBeam, uPixels; uniform vec3 uSunFrom; varying float vShine;
      float inside(vec3 p, vec4 pane) {
        float t = (2.9 - p.x) / uSunFrom.x;
        vec3 q = p + uSunFrom * t;
        return step(pane.y, q.z) * step(q.z, pane.x) * step(pane.z, q.y) * step(q.y, pane.w);
      }
      void main() {
        vec3 s = position;
        vec3 at = vec3(-3. + 5.8 * fract(s.x + uTime * .0035 * (s.y - .4)), .25 + 2.3 * fract(s.y - uTime * .0028 * (.5 + s.z)), -7.3 + 6.6 * fract(s.z + uTime * .002));
        at += .05 * vec3(sin(uTime * .31 + s.y * 50.), sin(uTime * .23 + s.x * 50.), cos(uTime * .27 + s.x * 40.));
        float lit = max(inside(at, vec4(-.95, -3.35, 1., 2.86)), inside(at, vec4(-4., -6.3, 1., 2.86)));
        vec4 view = viewMatrix * vec4(at, 1.);
        vShine = lit * uBeam * (.35 + .65 * sin(uTime * (.6 + s.x) + s.z * 90.)) * smoothstep(.15, .5, -view.z);
        gl_PointSize = uPixels * (.9 + 1.6 * s.y) / max(-view.z, .3) * 3.4;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: 'varying float vShine; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .86, .62) * max(vShine, 0.) * (1. - smoothstep(.2, 1., r)) * 1.1, 1.); }',
  }))
  dust.frustumCulled = false
  dust.renderOrder = 6
  group.add(beams, dust)
  return { group, uniforms, dust }
}

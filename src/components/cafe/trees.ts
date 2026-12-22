import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, Points, ShaderMaterial, SRGBColorSpace, Vector3,
  type IUniform,
} from 'three'
import type { Light } from './light'
import { streetTrees } from './block'
import { shared, type Outside } from './outdoors'

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

/** One sprig, drawn in white on nothing: leafy, or bare twigs for winter. */
function sprig(bare: boolean) {
  const size = 256, element = document.createElement('canvas')
  element.width = element.height = size
  const pen = element.getContext('2d')!, random = seeded(bare ? 8 : 21)
  pen.lineCap = 'round'
  pen.strokeStyle = 'rgb(70,70,70)'
  const twig = (x: number, y: number, angle: number, length: number, width: number, depth: number) => {
    const bend = angle + (random() - .5) * .5
    const mx = x + Math.cos(angle) * length * .5, my = y + Math.sin(angle) * length * .5
    const ex = mx + Math.cos(bend) * length * .5, ey = my + Math.sin(bend) * length * .5
    pen.lineWidth = width
    pen.beginPath()
    pen.moveTo(x, y)
    pen.quadraticCurveTo(mx, my, ex, ey)
    pen.stroke()
    if (!bare) for (let i = 0; i < 6; i++) {
      const t = .2 + i * .16, lx = x + (ex - x) * t, ly = y + (ey - y) * t, turn = angle + (random() < .5 ? -1 : 1) * (.5 + random() * .7)
      const long = 16 + random() * 10, shade = Math.round(130 + random() * 125)
      pen.save()
      pen.translate(lx, ly)
      pen.rotate(turn)
      pen.fillStyle = `rgb(${shade},${shade},${shade})`
      pen.beginPath()
      pen.moveTo(0, 0)
      pen.bezierCurveTo(long * .3, -long * .46, long * .8, -long * .30, long, 0)
      pen.bezierCurveTo(long * .8, long * .30, long * .3, long * .46, 0, 0)
      pen.fill()
      pen.restore()
    }
    if (depth) for (let i = 0; i < 3; i++) {
      const t = .4 + i * .28
      twig(x + (ex - x) * t, y + (ey - y) * t, bend + (i % 2 ? 1 : -1) * (.45 + random() * .35), length * (.62 - i * .08), width * .62, depth - 1)
    }
  }
  twig(size / 2, size - 6, -Math.PI / 2, size * .62, bare ? 4.4 : 3.4, bare ? 3 : 2)
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

interface Plot { at: Vector3, tall: number, stout: number }

/** Trees grown from a seed when the page opens: trunk, boughs, twigs and leaves.
 *  `wear` strips them or dresses them again, because the weather can overrule the
 *  calendar: a late snow should never land on green leaves. */
export function createTrees(light: Light, outside: Outside, dense: boolean) {
  // The trees on the bank frame downtown just so. They keep a seed of their own, or
  // anything planted on the street would grow them differently.
  const street = seeded(424), bank = seeded(dense ? 174332191 : 3041429593)
  let random = street
  const between = (a: number, b: number) => a + (b - a) * random()
  const plots: Plot[] = []
  // Along the kerbs, slim the way street trees are.
  for (const [x, z, tall] of streetTrees) plots.push({ at: new Vector3(x, -.03, z), tall, stout: .62 })
  // Down the bank, so their crowns sit just under the skyline.
  for (const [x, d, top] of [[-3.4, 11, -1.1], [.2, 13.5, -1.7], [3.9, 10.5, .5], [7.4, 13, .9], [6.0, 18, -.9], [11.4, 17, 1.2], [-7.5, 16, -1.6], [2.4, 21, -2.4], [-2.2, 20, -2.6], [10.2, 23, -.9], [15.6, 22, .6]]) {
    const tall = between(7.4, 9.2)
    plots.push({ at: new Vector3(x, top - .7 - tall * 1.02, -7.5 - d), tall, stout: 1 })
  }

  const position: number[] = [], normal: number[] = [], sway: number[] = [], index: number[] = []
  const card: number[] = [], cardUv: number[] = [], cardOut: number[] = [], cardTint: number[] = []
  const bulbs: number[] = [], bulbSeed: number[] = []
  const up = new Vector3(0, 1, 0), side = new Vector3(), over = new Vector3(), p = new Vector3(), n = new Vector3()

  function limb(from: Vector3, to: Vector3, thick: number, thin: number, sides: number, flex: number) {
    const way = to.clone().sub(from).normalize()
    side.crossVectors(way, Math.abs(way.y) > .9 ? new Vector3(1, 0, 0) : up).normalize()
    over.crossVectors(side, way)
    const start = position.length / 3
    for (const [end, radius, give] of [[from, thick, flex * .7], [to, thin, flex]] as const) {
      for (let i = 0; i < sides; i++) {
        const a = i / sides * Math.PI * 2
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a))
        p.copy(end).addScaledVector(n, radius)
        position.push(p.x, p.y, p.z)
        normal.push(n.x, n.y, n.z)
        sway.push(give)
      }
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      index.push(start + i, start + j, start + sides + j, start + i, start + sides + j, start + sides + i)
    }
  }

  function spray(at: Vector3, way: Vector3, size: number, heart: Vector3, reach: number, tint: number, count: number) {
    for (let i = 0; i < count; i++) {
      const lead = way.clone().add(new Vector3(between(-.55, .55), between(-.25, .5), between(-.55, .55))).normalize()
      const wide = new Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).cross(lead).normalize()
      const s = size * between(.8, 1.25)
      const corners = [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]] as const
      const made = corners.map(([u, v]) => at.clone().addScaledVector(wide, u * s).addScaledVector(lead, (v - .06) * s))
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const q = made[k], out = q.clone().sub(heart).divideScalar(reach)
        card.push(q.x, q.y, q.z)
        cardUv.push(corners[k][0] + .5, corners[k][1])
        cardOut.push(out.x, out.y, out.z)
        cardTint.push(tint * .6 + i * .13, .5 + random() * .5)
      }
    }
  }

  for (const { at, tall, stout } of plots) {
    // Phones grow fewer twigs. The street's trees stand close, so they make it up in leaf.
    const near = stout < 1, count = dense || near ? 3 : 2, leaf = tall * (near && !dense ? 1.4 : 1)
    random = near ? street : bank
    const heart = at.clone().add(new Vector3(0, tall * .64, 0)), reach = tall * .42, tint = random()
    const grow = (from: Vector3, way: Vector3, length: number, thick: number, depth: number) => {
      const steps = depth > 2 ? 3 : 2
      let here = from.clone(), radius = thick
      const heading = way.clone()
      for (let s = 0; s < steps; s++) {
        heading.add(new Vector3(between(-.2, .2), between(-.04, .16), between(-.2, .2))).normalize()
        const next = here.clone().addScaledVector(heading, length / steps)
        const flex = Math.max(0, (next.y - at.y) / tall) ** 2 * (4.6 - depth) * .4
        const thinner = radius * (depth ? .82 : .6)
        limb(here, next, radius, thinner, depth > 2 ? 9 : depth > 1 ? 6 : 4, flex)
        if (depth < 3) {
          bulbs.push(...here.clone().lerp(next, random()).addScaledVector(up, radius).toArray())
          bulbSeed.push(random())
        }
        here = next
        radius = thinner
        if (depth && (s > 0 || depth < 4)) {
          const forks = depth === 4 ? 3 : 2
          for (let f = 0; f < forks; f++) {
            const turn = between(0, Math.PI * 2), open = between(.55, 1.0)
            side.crossVectors(heading, Math.abs(heading.y) > .9 ? new Vector3(1, 0, 0) : up).normalize()
            over.crossVectors(side, heading)
            const branch = heading.clone().multiplyScalar(Math.cos(open))
              .addScaledVector(side, Math.cos(turn) * Math.sin(open)).addScaledVector(over, Math.sin(turn) * Math.sin(open)).normalize()
            grow(here, branch, length * between(.56, .74), radius * between(.5, .66), depth - 1)
          }
        }
      }
      if (depth < 2) spray(here, heading, leaf * (depth ? .15 : .125), heart, reach, tint, count)
    }
    limb(at.clone().setY(at.y - .1), at.clone().setY(at.y + .42), tall * .036 * stout, tall * .021 * stout, dense ? 9 : 6, 0)
    grow(at.clone().setY(at.y + .4), new Vector3(between(-.08, .08), 1, between(-.08, .08)).normalize(), tall * .52, tall * .021 * stout, dense ? 4 : 3)
  }

  const uniforms = { ...light, ...outside, uTwig: { value: null as CanvasTexture | null } } as unknown as Record<string, IUniform>
  const breeze = /* glsl */`
    vec3 sway(vec3 at, float give) {
      float gust = .55 + .45 * sin(uTime * .31 + at.x * .12);
      return at + vec3(sin(uTime * 1.1 + at.y * .7 + at.x * .5), .25 * sin(uTime * 1.9 + at.x), cos(uTime * .9 + at.y * .6 + at.z * .4)) * give * gust * .055;
    }`

  const wood = new BufferGeometry()
  wood.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  wood.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  wood.setAttribute('give', new BufferAttribute(new Float32Array(sway), 1))
  wood.setIndex(index)
  const boughs = new Mesh(wood, new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`uniform float uTime; attribute float give; varying vec3 vWorld, vNormalW; ${breeze}
      void main() { vWorld = sway(position, give); vNormalW = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.); }`,
    fragmentShader: /* glsl */`${shared} varying vec3 vWorld, vNormalW;
      void main() {
        vec3 n = normalize(vNormalW);
        float bark = .8 + .4 * vnoise(vec2(atan(n.x, n.z) * 5., vWorld.y * 7.));
        vec3 color = vec3(.115, .082, .062) * bark * (uDaylight * (.65 + .35 * n.y) + vec3(1., .80, .5) * uSunShare * max(dot(n, uSunFrom), 0.) * 2.6);
        color += vec3(.115, .082, .062) * uLit * vec3(1., .55, .25) * .55;
        float settled = smoothstep(.25, .6, n.y + (vnoise(vWorld.xz * 9.) - .5) * .5) * uFrost;
        color = mix(color, vec3(.84, .89, .98) * (uDaylight * .85 + uSunShare * .3), settled);
        gl_FragColor = vec4(haze(color, length(vWorld - cameraPosition), 1.), 1.);
      }`,
  }))

  const leaves = new BufferGeometry()
  leaves.setAttribute('position', new BufferAttribute(new Float32Array(card), 3))
  leaves.setAttribute('uv', new BufferAttribute(new Float32Array(cardUv), 2))
  leaves.setAttribute('outward', new BufferAttribute(new Float32Array(cardOut), 3))
  leaves.setAttribute('shade', new BufferAttribute(new Float32Array(cardTint), 2))
  const crown = new Mesh(leaves, new ShaderMaterial({
    uniforms, side: DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`uniform float uTime; attribute vec3 outward; attribute vec2 shade; varying vec3 vWorld, vOut; varying vec2 vUv2, vShade; ${breeze}
      void main() { vWorld = sway(position, 1. + uv.y * .8); vOut = outward; vUv2 = uv; vShade = shade; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.); }`,
    fragmentShader: /* glsl */`${shared} uniform sampler2D uTwig; varying vec3 vWorld, vOut; varying vec2 vUv2, vShade;
      void main() {
        vec4 twig = texture2D(uTwig, vUv2);
        float a = clamp((twig.a - .38) / max(fwidth(twig.a), .0001) + .5, 0., 1.);
        if (a < .06) discard;
        float deep = clamp(length(vOut), 0., 1.2);
        vec3 n = normalize(vOut + vec3(0., .25, 0.));
        vec3 color;
        if (uBare > .5) {
        color = vec3(.145, .105, .085) * (uDaylight * .8 + vec3(1., .80, .5) * uSunShare * (.35 + .65 * max(dot(n, uSunFrom), 0.)) * 1.5);
        color = mix(color, vec3(.84, .89, .98) * (uDaylight * .85 + uSunShare * .25), uFrost * smoothstep(.45, .85, vnoise(vWorld.xz * 6. + vWorld.y * 3.)) * .6);
        color += vec3(.20, .12, .07) * uLit * .10;
        } else {
        float leaf = twig.r;
        vec3 base = mix(uFoliage, uFoliageLight, clamp(leaf * .55 + vShade.x * .55 - .1, 0., 1.));
        base = mix(base, turning(clamp(vShade.x * 1.35 + leaf * .16 - .12, 0., 1.)) * 1.05, uAutumn);
        float open = mix(.25, 1., smoothstep(.25, 1., deep));
        float through = pow(max(dot(normalize(vWorld - cameraPosition), uSunFrom), 0.), 3.);
        color = base * leaf * (uDaylight * open * (.75 + .35 * n.y) + vec3(1., .82, .5) * uSunShare * open * (max(dot(n, uSunFrom), 0.) * 1.9 + through * 2.2 + .25));
        color += base * uLit * vec3(1., .55, .25) * .06;
        color = mix(color, vec3(.84, .89, .98) * (uDaylight * .8 + uSunShare * .25), uFrost * smoothstep(.45, .85, n.y * .5 + leaf * .6) * .8);
        }
        gl_FragColor = vec4(haze(color, length(vWorld - cameraPosition), 1.), a);
      }`,
  }))

  const group = new Group()
  group.add(boughs, crown)
  {
    const strings = new BufferGeometry()
    strings.setAttribute('position', new BufferAttribute(new Float32Array(bulbs), 3))
    strings.setAttribute('seed', new BufferAttribute(new Float32Array(bulbSeed), 1))
    const twinkle = new Points(strings, new ShaderMaterial({
      uniforms: { ...uniforms, uPixels: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`uniform float uTime, uPixels, uLit; attribute float seed; varying float vShine;
        void main() {
          vec4 view = viewMatrix * vec4(position, 1.);
          vShine = uLit * (.75 + .25 * sin(uTime * (.8 + seed * 2.) + seed * 60.)) * step(.66, seed);
          gl_PointSize = uPixels * clamp(40. / max(-view.z, 1.), 1.5, 5.);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `varying float vShine; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .68, .32) * 5.5, vShine * (1. - smoothstep(.25, 1., r))); }`,
    }))
    twinkle.name = 'twinkle'
    group.add(twinkle)
  }
  for (const part of group.children) part.frustumCulled = false

  const sprigs = new Map<boolean, CanvasTexture>()
  function wear(bare: boolean) {
    if (!sprigs.has(bare)) sprigs.set(bare, sprig(bare))
    uniforms.uTwig.value = sprigs.get(bare)!
    light.uBare.value = bare ? 1 : 0
    group.getObjectByName('twinkle')!.visible = bare
  }
  return { group, wear }
}

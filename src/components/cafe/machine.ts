import {
  Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial,
  type Object3D,
} from 'three'
import { noise, type Light } from './light'

export type Shot = 'idle' | 'brewing' | 'ready'
export const SHOT_SECONDS = 6.4

const radians = Math.PI / 180
const steamBar = (bar: number) => -(260 * bar / 3 - 130) * radians
const pumpBar = (bar: number) => -(260 * bar / 16 - 130) * radians

/** Drives everything on the espresso machine that turns, glows, pours or steams. */
export function createMachine(find: (name: string) => Object3D, light: Light) {
  const parts = {
    toggle: find('toggle'), steam: find('needle-steam'), pump: find('needle-pump'), crema: find('crema'),
  }
  // Wood and metal export as sibling nodes on one pivot: turn them together.
  const twins = (name: string) => ['walnut', 'chrome', 'steel', 'brass'].map(m => find(`${name}.${m}`)).filter(Boolean)
  const knobs = { left: twins('knob-l'), right: twins('knob-r'), handle: twins('portafilter'), lever: twins('brew-lever') }
  const lamp = (name: string, color: string) => {
    const material = new MeshStandardMaterial({ color, roughness: .22, emissive: new Color(color), emissiveIntensity: 0 })
    find(name).traverse(child => { if (child instanceof Mesh) child.material = material })
    return material
  }
  const power = lamp('lamp-power', '#ff2a12'), heat = lamp('lamp-heat', '#ff9a18')

  const extras = new Group()
  const cupAt = parts.crema.position.clone()
  const full = cupAt.y, empty = full - .030

  const streamMaterial = new ShaderMaterial({
    uniforms: { uTime: light.uTime, uFlow: { value: 0 }, uDaylight: light.uSkyIn, uLamp: light.uLamp },
    vertexShader: /* glsl */`
      uniform float uTime, uFlow; varying float vAt; varying vec3 vN;
      void main() {
        vAt = uv.y; vN = normalize(normalMatrix * normal);
        vec3 p = position;
        float fall = 1. - uv.y;
        p.xz *= mix(1., .58, sqrt(max(fall, 0.))) * (1. + .16 * sin(fall * 26. - uTime * 30.)) * smoothstep(0., .12, uFlow);
        p.x += sin(fall * 5. - uTime * 9.) * .00035 * fall;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uFlow; uniform vec3 uDaylight, uLamp; varying float vAt; varying vec3 vN;
      void main() {
        if (1. - vAt > uFlow) discard;
        vec3 color = mix(vec3(.10, .035, .010), vec3(.55, .24, .06), .30 + .30 * sin(vAt * 40. + uTime * 24.) + .35 * pow(max(vN.x, 0.), 2.));
        float gloss = pow(max(dot(normalize(vN), normalize(vec3(.5, .4, .8))), 0.), 24.);
        gl_FragColor = vec4(color * (.25 + uDaylight.g * .30 + uLamp.r * .5) + gloss * .5, 1.);
      }`,
  })
  const streams = [find('a_spoutL'), find('a_spoutR')].map(spout => {
    const top = spout.position, height = top.y - full + .004
    const mesh = new Mesh(new CylinderGeometry(.0019, .0019, height, 10, 14, true), streamMaterial)
    mesh.position.set(top.x, top.y - height / 2, top.z)
    mesh.visible = false
    extras.add(mesh)
    return mesh
  })

  const vapour = (width: number, height: number, down: boolean) => {
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { uTime: light.uTime, uAmount: { value: 0 }, uDaylight: light.uSkyIn, uLamp: light.uLamp },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 at = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
          vec3 side = normalize(cross(vec3(0., 1., 0.), cameraPosition - at));
          gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x + vec3(0., position.y, 0.), 1.);
        }`,
      fragmentShader: /* glsl */`${noise}
        uniform float uTime, uAmount; uniform vec3 uDaylight, uLamp; varying vec2 vUv;
        void main() {
          float rise = ${down ? '1. - vUv.y' : 'vUv.y'};
          float speed = ${down ? '1.9' : '.34'};
          vec2 p = vec2((vUv.x - .5) * ${down ? '3.0' : '2.6'}, rise * ${down ? '2.2' : '2.0'} - uTime * speed);
          float curl = fbm(p + vec2(0., uTime * .05)) - .5;
          float x = (vUv.x - .5) * 2. + curl * ${down ? '.5' : '1.15'} * rise;
          float spread = ${down ? 'mix(.10, .85, rise)' : 'mix(.34, .62, rise)'};
          float body = exp(-x * x / (spread * spread) * 2.2);
          float wisps = smoothstep(${down ? '.18, .75' : '.34, .82'}, fbm(vec2(x * 1.7, p.y * 1.4) + curl * 1.3) + ${down ? '.15' : '.06'});
          float edge = smoothstep(1., .7, abs(vUv.x - .5) * 2.);
          float a = body * wisps * edge * smoothstep(0., ${down ? '.02' : '.12'}, rise) * pow(max(1. - rise, 0.), ${down ? '1.6' : '1.2'}) * uAmount;
          gl_FragColor = vec4(vec3(.92, .94, .96) * (.35 + uDaylight.g * .28) + vec3(1., .75, .5) * uLamp.r * .35, a * ${down ? '.85' : '.55'});
        }`,
    })
    const mesh = new Mesh(new PlaneGeometry(width, height, 1, 1), material)
    mesh.renderOrder = 8
    mesh.visible = false
    extras.add(mesh)
    return { mesh, amount: material.uniforms.uAmount }
  }
  const cupSteam = vapour(.13, .20, false)
  cupSteam.mesh.position.set(cupAt.x, full + .098, cupAt.z + .012)
  const wand = find('a_wand').position
  const wandSteam = vapour(.11, .13, true)
  wandSteam.mesh.position.set(wand.x + .008, wand.y - .070, wand.z + .006)

  const state = { left: 0, right: 0, handle: 0, wand: 0, shot: 'idle' as Shot, started: -99, hover: '' as string, evening: false, warm: 0, on: 0 }
  const now = { left: 0, right: 0, handle: 0, lever: 0, toggle: 0, steam: 0, pump: 0, wand: 0, cup: 0 }

  return {
    extras, state,
    /** True while something that casts a shadow is moving. */
    update(dt: number, time: number) {
      const to = (key: keyof typeof now, value: number, rate: number) => {
        const change = (value - now[key]) * (1 - Math.exp(-dt * rate))
        now[key] += change
        return Math.abs(change) > 1e-4
      }
      const nudge = (key: string) => (state.hover === key ? 1 : 0)
      const pulled = time - state.started, brewing = state.shot === 'brewing'
      const pour = brewing ? Math.min(1, Math.max(0, (pulled - .95) / (SHOT_SECONDS - 1.5))) : state.shot === 'ready' ? 1 : 0

      let moved = to('left', state.left * 138 + nudge('left') * 46, 7)
      moved = to('right', state.right * 138 + nudge('right') * 46, 7) || moved
      moved = to('handle', (state.handle ? -17 : 0) + nudge('handle') * -5, 8) || moved
      moved = to('lever', brewing && pulled < SHOT_SECONDS - .5 ? 72 : 0, 9) || moved
      to('toggle', state.evening ? -26 : 26, 16)
      for (const o of knobs.left) o.rotation.z = -now.left * radians
      for (const o of knobs.right) o.rotation.z = -now.right * radians
      for (const o of knobs.handle) o.rotation.y = now.handle * radians
      for (const o of knobs.lever) o.rotation.x = -now.lever * radians
      parts.toggle.rotation.x = now.toggle * radians

      // The boiler comes up to pressure once you're in the door, then breathes.
      state.on += dt
      const boil = Math.min(1, Math.max(0, (state.on - .5) / 3.4))
      const warm = 1 - (1 - boil) ** 3
      to('steam', 1.22 * warm + Math.sin(time * .7) * .012 * warm - (brewing ? .22 * Math.min(1, pulled) : 0) - now.wand * .16, 3)
      const surge = brewing ? (pulled < .9 ? pulled * 4 : pulled > SHOT_SECONDS - .5 ? 1 : 9.1 + Math.sin(time * 17) * .10 + Math.sin(time * 5.3) * .14) : 0
      to('pump', surge, brewing ? 7 : 3.4)
      parts.steam.rotation.z = steamBar(now.steam)
      parts.pump.rotation.z = pumpBar(now.pump)
      power.emissiveIntensity = state.on > .3 && !(state.on > .5 && state.on < .62) ? 2.6 : 0
      heat.emissiveIntensity = brewing ? 3.2 + Math.sin(time * 14) * 1.2 : warm < .98 ? 2.6 * (Math.sin(time * 6) > -.2 ? 1 : .3) : .9

      const flow = brewing ? Math.min(1, Math.max(0, (pulled - .95) / .35)) * (pulled > SHOT_SECONDS - .55 ? Math.max(0, (SHOT_SECONDS - .12 - pulled) / .43) : 1) : 0
      streamMaterial.uniforms.uFlow.value = flow
      for (const s of streams) s.visible = flow > .01
      parts.crema.visible = pour > .02
      parts.crema.position.y = empty + (full - empty) * (.10 + .90 * pour)
      const mouth = .60 + .40 * Math.sqrt(Math.min(1, .10 + .90 * pour))
      parts.crema.scale.set(mouth, 1, mouth)

      to('wand', state.wand ? 1 : state.hover === 'wand' ? .75 : 0, state.wand ? 6 : 4)
      wandSteam.amount.value = now.wand
      wandSteam.mesh.visible = now.wand > .01
      to('cup', state.shot === 'ready' ? 1 : pour * .5, 1.4)
      cupSteam.amount.value = now.cup
      cupSteam.mesh.visible = now.cup > .01
      return moved
    },
    dispose() {
      extras.traverse(child => { if (child instanceof Mesh) { child.geometry.dispose(); (child.material as ShaderMaterial).dispose() } })
      power.dispose()
      heat.dispose()
    },
  }
}

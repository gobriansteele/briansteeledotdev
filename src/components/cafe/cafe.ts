import {
  BufferAttribute, Color, CubeCamera, DirectionalLight, DoubleSide, HalfFloatType, MathUtils, Mesh, MeshBasicMaterial, Object3D, PCFShadowMap, PerspectiveCamera,
  PMREMGenerator, Scene, TextureLoader, Vector3, WebGLCubeRenderTarget, WebGLRenderer, type BufferGeometry, type MeshStandardMaterial, type Points,
  type ShaderMaterial, type Texture,
} from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Coffee } from '@/lib/queries/coffee'
import type { Season } from '@/lib/season'
import { leafless, type Weather } from '@/lib/weather'
import { createPane, createSignals } from './block'
import { createLight, type Layer, type Lightmaps } from './light'
import { createMachine, type Shot } from './machine'
import { createMaterial, prepareTexture, type Atlas, type Kit, type Zone } from './materials'
import { createMirror } from './mirror'
import { createFallen } from './fallen'
import { applyMood, blend, copyMood, moodFor, palettes } from './mood'
import { createBeams, createFar, createOutside, createSky, createWeather } from './outdoors'
import { createPost } from './post'
import { createPrints } from './prints'
import { createTrees } from './trees'
import { createWalk, type Place } from './walk'

const ROOT = '/cafe/'
/** Things on the pavement that come and go with the year. */
const seasonal: Record<string, Season[]> = {
  leaf: ['spring', 'summer', 'fall'], petal: ['spring', 'summer', 'fall'],
  pumpkin: ['fall'], 'pumpkin-stem': ['fall'],
  spruce: ['winter'], dogwood: ['winter'], berry: ['winter'], fairy: ['winter'],
}

/** The model travels zipped, since not every host zips a .glb for us. If one ever
 *  does it on the way out too, the browser has already undone it by here. */
async function unzip(path: string) {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  const data = await response.arrayBuffer(), [a, b] = new Uint8Array(data, 0, 2)
  if (a !== 0x1f || b !== 0x8b) return data
  if ('DecompressionStream' in window) return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const { gunzipSync } = await import('three/addons/libs/fflate.module.js')
  return gunzipSync(new Uint8Array(data)).buffer as ArrayBuffer
}

const minneapolis = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: 'numeric', second: 'numeric', month: 'numeric', hourCycle: 'h23' })

function localTime() {
  const parts = Object.fromEntries(minneapolis.formatToParts(new Date()).map(p => [p.type, Number(p.value)]))
  return { month: parts.month, minutes: parts.hour * 60 + parts.minute + parts.second / 60 }
}

export type Spot = 'about' | 'experience' | 'recent-posts' | 'contact' | 'cup' | 'toggle' | 'bag' | 'journal' | 'view' | 'ticket'
/** CSS pixels, and how many of them a metre covers at that distance. */
export interface Placed { x: number, y: number, scale: number, shown: boolean }

export interface CafeOptions {
  evening: boolean
  weather: Weather
  season: Season
  calm: boolean
  /** 0 starts on the pavement, 1 at the bar. */
  start: 0 | 1
  /** Open even where WebGL is drawn in software. */
  insist: boolean
  onProgress(share: number): void
  /** Called every frame with where each label belongs, in CSS pixels. */
  onFrame(spots: Record<Spot, Placed>, walk: { along: number, arrived: boolean, atBar: boolean, walking: boolean }): void
}

export type Cafe = Awaited<ReturnType<typeof openCafe>>

/** Builds the café in the given canvas. Everything it shows is geometry lit by
 *  baked light layers mixed live; see scripts/cafe for where those come from. */
export async function openCafe(canvas: HTMLCanvasElement, options: CafeOptions) {
  const phone = window.matchMedia('(pointer: coarse)').matches
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, failIfMajorPerformanceCaveat: !options.insist })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new Scene()
  const camera = new PerspectiveCamera(40, 1, .06, 900)

  // --- Loading, with honest progress ---------------------------------------------
  const jobs: Promise<unknown>[] = []
  let done = 0
  const track = <T>(job: Promise<T>) => {
    jobs.push(job)
    void job.then(() => options.onProgress(++done / jobs.length), () => {})
    return job
  }
  const images = new TextureLoader()
  const anisotropy = Math.min(phone ? 4 : 8, renderer.capabilities.getMaxAnisotropy())
  const load = (path: string, color = true) => track(images.loadAsync(path).then(texture => {
    texture.flipY = false
    return prepareTexture(texture, color, anisotropy)
  }))
  const lightmap = (atlas: string, layer: Layer) => load(`${ROOT}light-${atlas}-${layer}.webp`, false)
  const names = ['floor', 'floor-n', 'oak', 'walnut', 'brick', 'brick-n', 'pavement', 'pavement-n']
  const atlases = ['room', 'props', 'street', 'block']
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const [gltf, surfaces, lights, painting, ride] = await Promise.all([
    track(unzip(`${ROOT}cafe.glb.gz`).then(model => loader.parseAsync(model, ROOT))),
    Promise.all(names.map(name => load(`${ROOT}textures/${name}.webp`, !name.endsWith('-n')))),
    Promise.all(atlases.map(atlas => Promise.all((['sky', 'sun', 'lamp'] as const).map(layer => lightmap(atlas, layer))))),
    load('/coffee-bar.webp'), load(`${ROOT}ride.webp`),
  ])
  const prints = await createPrints({ painting, ride })

  const { light: scale, block: blockScale, sun: sunAt } = gltf.scene.userData as { light: Kit['scale'], block: Kit['scale'], sun: [number, number, number] }
  const sunward = new Vector3(...sunAt)
  const light = createLight(sunward), outside = createOutside()
  const { season } = options
  outside.uAutumn.value = season === 'fall' ? 1 : 0
  const maps = Object.fromEntries(atlases.map((atlas, i) => [atlas, { sky: lights[i][0], sun: lights[i][1], lamp: lights[i][2] }])) as Lightmaps
  for (const set of Object.values(maps)) for (const map of Object.values(set)) map.anisotropy = 2
  const kit: Kit = { light, outside, maps, scale, blockScale, prints, palette: palettes[season], textures: Object.fromEntries(names.map((name, i) => [name, surfaces[i]])) as Record<string, Texture> }

  // --- Dress the model -------------------------------------------------------------
  const materials = new Map<string, ReturnType<typeof createMaterial>>()
  const nodes = new Map<string, Object3D>()
  const panes: MeshStandardMaterial[] = []
  gltf.scene.traverse(object => {
    // GLTFLoader tidies names for animation paths; keep the ones we authored.
    const name = (object.userData.name as string | undefined) ?? object.name
    nodes.set(name, object)
    if (!(object instanceof Mesh)) return
    const { atlas, zone: where, uv } = object.userData as { atlas: Atlas, zone: Zone | 'near', uv?: number }
    const zone = where === 'near' ? 'block' : where
    const geometry = object.geometry
    const surface = (object.material as MeshStandardMaterial).name
    const rename = (from: string, to: string) => {
      const attribute = geometry.getAttribute(from)
      if (!attribute) return false
      geometry.deleteAttribute(from)
      geometry.setAttribute(to, attribute)
      return true
    }
    if (uv) {
      const from = geometry.getAttribute('uv'), wide = new Float32Array(from.count * 2)
      for (let i = 0; i < from.count; i++) { wide[i * 2] = from.getX(i) * uv; wide[i * 2 + 1] = from.getY(i) * uv }
      if (surface === 'city') for (let i = 0; i < wide.length; i++) if (wide[i] < 0) wide[i] = -10
      geometry.setAttribute('uv', new BufferAttribute(wide, 2))
    }
    rename('uv1', 'bakeUv')
    const tint = rename('color', 'tint'), baked = Boolean(geometry.getAttribute('_sky'))
    const key = [surface, atlas, zone, tint, baked].join('|')
    let material = materials.get(key)
    if (!material) {
      material = zone === 'far' && ['city', 'city-halo', 'city-dark', 'canopy', 'house', 'ground'].includes(surface)
        ? createFar(surface, light, outside)
        : surface === 'pane' || surface === 'shop-pane' ? createPane(surface, light, outside)
        : createMaterial(surface.startsWith('lamp-') || surface === 'mirror' ? 'dark' : surface, kit, { atlas, zone, baked, tint })
      materials.set(key, material)
    }
    object.material = material
    // Shadows normally come from faces turned away from the sun. For the walls that's
    // the inner skin alone, and light creeps round its edges, so the outer one helps.
    if (surface === 'brick' && zone === 'room') material.shadowSide = DoubleSide
    if (surface === 'window' || surface === 'glass') panes.push(material as MeshStandardMaterial)
    const solid = zone !== 'far' && zone !== 'block' && !material.transparent && !['bulb', 'opal', 'neon', 'fairy', 'upper-pane'].includes(surface)
    object.castShadow = solid && !['floor', 'ceiling', 'pavement', 'runner'].includes(surface)
    object.receiveShadow = solid
    if (material.transparent) object.renderOrder = surface.endsWith('letters') ? 3 : 2
  })
  scene.add(gltf.scene)
  scene.updateMatrixWorld(true)
  const find = (name: string) => nodes.get(name) as Object3D
  const sky = createSky(light, outside)
  scene.add(sky)
  // Flowers, pumpkins or spruce: only what's in season is put out.
  for (const [name, object] of nodes) {
    const [surface, , zone] = name.split('|')
    const when = seasonal[surface]
    if (when && zone === 'street') object.visible = when.includes(season)
  }
  const falling = createWeather(light, outside, !phone)
  const beams = createBeams(light, !phone)
  const trees = createTrees(light, outside, !phone)
  const twinkle = trees.group.getObjectByName('twinkle') as Points<BufferGeometry, ShaderMaterial> | undefined
  scene.add(falling.mesh, beams.group, trees.group)
  if (season === 'fall') scene.add(createFallen(light, outside, !phone))

  const signals = createSignals(materials.values())
  const machine = createMachine(find, light)
  scene.add(machine.extras)
  const panel = find('panel').getObjectByProperty('isMesh', true) as Mesh
  const mirror = createMirror(panel, phone ? 384 : 640)
  const door = ['door-glass', 'door-letters', ...['door-oak', 'brass'].map(m => `door.${m}`)].map(find).filter(Boolean)
  const bell = find('bell')
  const hands = { hour: find('clock-hour'), minute: find('clock-minute') }

  // --- The sun ----------------------------------------------------------------------
  const sun = new DirectionalLight(new Color(1, .84, .62), 1)
  const middle = new Vector3(-.5, 1.4, -3)
  sun.position.copy(middle).addScaledVector(sunward, -16)
  sun.target.position.copy(middle)
  sun.castShadow = true
  scene.add(sun, sun.target)
  scene.updateMatrixWorld(true)
  {
    const box = sun.shadow.camera
    box.position.copy(sun.position)
    box.lookAt(middle)
    box.updateMatrixWorld()
    const corner = new Vector3()
    box.left = box.bottom = Infinity
    box.right = box.top = -Infinity
    for (const x of [-4.2, 3.3]) for (const y of [0, 3.5]) for (const z of [-7.6, 1.6]) {
      corner.set(x, y, z).applyMatrix4(box.matrixWorldInverse)
      box.left = Math.min(box.left, corner.x); box.right = Math.max(box.right, corner.x)
      box.bottom = Math.min(box.bottom, corner.y); box.top = Math.max(box.top, corner.y)
    }
    box.near = 1
    box.far = 34
    const size = phone ? 2048 : 4096
    sun.shadow.mapSize.set(size, Math.round(size * Math.min(1, (box.top - box.bottom) / (box.right - box.left))))
    sun.shadow.bias = -.0004
    sun.shadow.normalBias = .012
    sun.shadow.radius = 2.2
    box.updateProjectionMatrix()
  }

  // --- Reflections of the actual room -------------------------------------------------
  const blur = new PMREMGenerator(renderer)
  const probes = {
    room: { at: find('a_probe').position.clone(), cube: new WebGLCubeRenderTarget(phone ? 256 : 512, { type: HalfFloatType }), env: null as ReturnType<PMREMGenerator['fromCubemap']> | null },
    street: { at: new Vector3(-.4, 1.5, 3.2), cube: new WebGLCubeRenderTarget(128, { type: HalfFloatType }), env: null as ReturnType<PMREMGenerator['fromCubemap']> | null },
  }
  light.uProbe.value.copy(probes.room.at)
  const indoors: MeshStandardMaterial[] = [], outdoors: MeshStandardMaterial[] = []
  for (const [key, material] of materials) if ('envMap' in material) (['street', 'block'].includes(key.split('|')[2]) ? outdoors : indoors).push(material as MeshStandardMaterial)
  function wear(which: 'room' | 'street') {
    const probe = probes[which]
    probe.env = blur.fromCubemap(probe.cube.texture, probe.env)
    for (const material of which === 'room' ? indoors : outdoors) {
      if (material.envMap !== probe.env.texture) { material.envMap = probe.env.texture; material.needsUpdate = true }
    }
    if (which === 'room') scene.environment = probe.env.texture
  }
  function reflect(which: 'room' | 'street') {
    const probe = probes[which]
    const eye = new CubeCamera(.05, 900, probe.cube)
    eye.position.copy(probe.at)
    const shown = [beams.group, falling.mesh, machine.extras].map(o => [o, o.visible] as const)
    for (const [o] of shown) o.visible = false
    eye.update(renderer, scene)
    for (const [o, visible] of shown) o.visible = visible
    wear(which)
  }

  // --- State --------------------------------------------------------------------------
  const post = createPost(renderer)
  const walk = createWalk(camera)
  let evening = options.evening, weather = options.weather, settling = 2, sinceReflect = 0
  let target = moodFor(evening, weather, season)
  const mood = copyMood(target)
  const dress = () => trees.wear(leafless(season, weather))
  dress()
  prints.setWeather(weather)

  let shadowed = false
  function relight() {
    applyMood(mood, light, outside, palettes[season])
    sun.intensity = Math.PI * 1.55 * mood.sun
    // Dimmed, never removed: taking a light away recompiles every material.
    const shining = mood.sun > .004
    if (shining && !shadowed) renderer.shadowMap.needsUpdate = true
    shadowed = shining
    beams.uniforms.uBeam.value = mood.beam
    beams.group.visible = mood.beam > .01
    falling.uniforms.uFall.value = Math.max(mood.snow, mood.rain)
    falling.uniforms.uRain.value = mood.rain > mood.snow ? 1 : 0
    falling.mesh.visible = falling.uniforms.uFall.value > .01
    for (const material of materials.values()) {
      if (material instanceof MeshBasicMaterial && material.userData.glow) {
        const { color, glow, glowByDay } = material.userData as { color: Color, glow: number, glowByDay: number }
        material.color.copy(color).multiplyScalar(MathUtils.lerp(glowByDay, glow, mood.glow))
      }
      if (material.name.endsWith('-letters')) {
        const lettering = material as MeshStandardMaterial
        lettering.emissiveMap = lettering.map
        lettering.emissiveIntensity = .55 * mood.daylight.g + .28 * mood.evening
      }
      if (material.name === 'street-sign') {
        const names = material as MeshStandardMaterial
        names.emissive.set('#ffe2b8')
        names.emissiveMap = prints.signs
        names.emissiveIntensity = .62 * mood.evening
      }
      if (material.name === 'sign') {
        // Lit from the gooseneck lamps after dark.
        const board = material as MeshStandardMaterial
        board.emissive.set('#ffffff')
        board.emissiveMap = prints.signLit
        board.emissiveIntensity = .8 * mood.evening
      }
    }
  }
  relight()

  // Start at a resolution most graphics chips can hold, then let tick() adjust it.
  const finest = Math.min(window.devicePixelRatio, phone ? 1.6 : 2)
  let width = 0, height = 0, density = Math.min(finest, Math.sqrt(3.2e6 / Math.max(1, canvas.parentElement!.clientWidth * canvas.parentElement!.clientHeight)))
  function resize() {
    const box = canvas.parentElement!.getBoundingClientRect()
    if (!box.width || !box.height) return
    width = box.width
    height = box.height
    renderer.setPixelRatio(1)
    const w = Math.round(width * density), h = Math.round(height * density)
    renderer.setSize(w, h, false)
    post.resize(w, h)
    walk.resize(width, height)
    beams.dust.material.uniforms.uPixels.value = density
    if (twinkle) twinkle.material.uniforms.uPixels.value = density
  }
  resize()
  /** Resizing wipes the canvas, so fill it again before the browser shows it. */
  function refit() {
    resize()
    if (count) draw(0)
  }
  const watcher = new ResizeObserver(refit)
  watcher.observe(canvas.parentElement!)

  walk.calm(options.calm)
  walk.stand(options.start)
  let swing = 0, swingTo = 0, ring = 0, flare = 0

  // Where each label sits: on the machine from the bar, on the room from further back.
  const at = (name: string) => find(name).position.clone()
  const spots: Record<Spot, { bar: Vector3, room?: Vector3 }> = {
    about: { bar: at('a_leftKnob'), room: at('a_about') },
    experience: { bar: at('a_rightKnob'), room: at('a_work') },
    'recent-posts': { bar: at('a_handle'), room: at('a_writing') },
    contact: { bar: at('a_wand'), room: at('a_contact') },
    cup: { bar: at('a_brew') },
    toggle: { bar: at('a_toggle') },
    bag: { bar: new Vector3(-.548, 1.03, -7.07) },
    journal: { bar: at('a_journal') },
    view: { bar: new Vector3(.98, 1.55, -7.5) },
    ticket: { bar: new Vector3(.02, .935, -6.79) },
  }
  const placed = Object.fromEntries(Object.keys(spots).map(k => [k, { x: 0, y: 0, scale: 1, shown: false }])) as Record<Spot, Placed>
  const spot = new Vector3()

  // --- Frames ---------------------------------------------------------------------------
  let frame = 0, last = 0, time = 0, running = false, slow = 0, quick = 0, plain = false, settled = false, count = 0, touched = 0, skip = false
  function draw(dt: number) {
    time += dt
    light.uTime.value = time
    walk.update(dt, time)
    const inside = walk.along > .3

    const pending = blend(mood, target, 1 - Math.exp(-dt * 2.6))
    if (pending > .002) { relight(); settling = 2 }
    if (target.rain && weather?.sky === 'storming') {
      const beat = time % 11
      outside.uFlash.value = beat < .09 || (beat > .2 && beat < .27) ? 1 : outside.uFlash.value * .82
    } else outside.uFlash.value = 0

    signals(time, mood.evening)
    let moved = machine.update(dt, time)
    // The door swings on arrival and shuts itself behind you.
    if (walk.along > .52 && swingTo) swingTo = 0
    const change = (swingTo - swing) * (1 - Math.exp(-dt * (swingTo ? 2.7 : 1.7)))
    swing += change
    if (Math.abs(change) > 1e-4) {
      for (const part of door) part.rotation.y = swing * 1.62
      moved = true
    }
    ring = Math.max(0, ring - dt)
    if (bell) bell.rotation.z = Math.sin(time * 24) * .42 * Math.min(1, ring) ** 1.5
    const { minutes } = localTime()
    if (hands.hour && count % 30 === 0) {
      hands.hour.rotation.z = -(minutes / 720) * Math.PI * 2
      hands.minute.rotation.z = -(minutes / 60) * Math.PI * 2
    }
    if (moved || count < 3) renderer.shadowMap.needsUpdate = shadowed

    // Refresh reflections while the light is changing, and once more when it's done.
    sinceReflect += dt
    if (settling && (count === 0 || pending <= .002 || sinceReflect > .22)) {
      if (pending <= .002) settling--
      sinceReflect = 0
      reflect('room')
      if (count === 0 || !inside) reflect('street')
    }

    flare += ((walk.along > .16 && walk.along < .42 && !options.calm ? .055 * mood.beam : 0) - flare) * (1 - Math.exp(-dt * 2.4))
    post.grade.uFlare.value = flare
    post.grade.uTime.value = time
    post.grade.uWarm.value = mood.evening
    post.grade.toneMappingExposure.value = mood.exposure
    post.grade.uGlow.value = .16 + .07 * mood.evening

    sky.position.copy(camera.position)
    if (!plain && walk.along > .72 && !walk.place) mirror.render(renderer, scene, camera)
    else if (count % 4 === 0) mirror.render(renderer, scene, camera)
    post.render(scene, camera)

    const atBar = walk.along > .86
    for (const key of Object.keys(spots) as Spot[]) {
      const { bar, room } = spots[key], out = placed[key]
      spot.copy(!atBar && room ? room : bar).applyMatrix4(camera.matrixWorldInverse)
      out.scale = height / 2 * camera.projectionMatrix.elements[5] / Math.max(-spot.z, .1)
      spot.applyMatrix4(camera.projectionMatrix)
      out.x = (spot.x * .5 + .5) * width
      out.y = (-spot.y * .5 + .5) * height
      out.shown = spot.z < 1 && Math.abs(spot.x) < 1.02 && Math.abs(spot.y) < 1.02 && (atBar ? walk.along > .93 : Boolean(room) && walk.along > .4 && walk.along < .8)
    }
    options.onFrame(placed, { along: walk.along, arrived: walk.arrived, atBar, walking: walk.walking })
    count++
  }

  function tick(stamp: number) {
    if (!running) return
    frame = requestAnimationFrame(tick)
    // Left alone for a while, the café idles at half speed to spare the battery.
    const idle = stamp - touched > 45_000
    if (idle && (skip = !skip)) return
    const elapsed = last ? (stamp - last) / 1000 : 1 / 60
    last = stamp
    draw(Math.min(elapsed, .1))
    if (count < 40 || idle) return
    // Trade resolution for smoothness, and take it back once if there's room.
    if (elapsed > 1 / 42) { slow++; quick = 0 } else if (elapsed < 1 / 56) { quick++; slow = Math.max(0, slow - .5) }
    if (slow > 26 && density > .75) {
      density = Math.max(.75, density * .82)
      if (density < 1.05) plain = true
      settled = true
      slow = quick = 0
      refit()
    } else if (quick > 200 && !settled && density < finest && walk.arrived) {
      density = finest
      slow = quick = 0
      refit()
    }
  }
  const touch = () => { touched = performance.now() }
  touch()
  for (const kind of ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const) window.addEventListener(kind, touch, { passive: true })
  function play() {
    if (running || document.hidden) return
    running = true
    last = 0
    frame = requestAnimationFrame(tick)
  }
  function pause() {
    running = false
    cancelAnimationFrame(frame)
  }
  const visibility = () => (document.hidden ? pause() : play())
  document.addEventListener('visibilitychange', visibility)

  // Compile everything before anyone sees a frame, so the first step isn't a stumble.
  // Reflections start out blank but in place, and every pass draws to a linear
  // target rather than the screen, so each material is only ever built once.
  for (const which of ['room', 'street'] as const) {
    renderer.initRenderTarget(probes[which].cube)
    wear(which)
  }
  renderer.setRenderTarget(probes.room.cube)
  const compiled = renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(null)
  await compiled
  renderer.shadowMap.needsUpdate = true
  reflect('room')
  reflect('street')
  draw(1 / 60)

  return {
    walk,
    play, pause,
    /** Opens the door and walks you in. */
    arrive() {
      swingTo = 1
      ring = 1.6
      walk.arrive()
    },
    setEvening(next: boolean) {
      evening = next
      machine.state.evening = next
      target = moodFor(evening, weather, season)
      settling = 2
    },
    setWeather(next: Weather) {
      weather = next
      prints.setWeather(next)
      dress()
      target = moodFor(evening, weather, season)
      settling = 2
    },
    setCoffee: (coffee: Coffee | null) => prints.setCoffee(coffee),
    setPlace(place: Place | null, beside: boolean) {
      walk.visit(place, beside)
      machine.state.left = place === 'about' ? 1 : 0
      machine.state.right = place === 'experience' ? 1 : 0
      machine.state.handle = place === 'recent-posts' ? 1 : 0
      machine.state.wand = place === 'contact' ? 1 : 0
    },
    setHover(key: string) { machine.state.hover = key },
    setShot(shot: Shot) {
      if (shot === 'brewing') machine.state.started = time
      machine.state.shot = shot
    },
    /** Renders one still at a fixed moment. Used to shoot the posters. */
    still(t: number, seconds: number) {
      pause()
      walk.stand(t)
      machine.state.on = 9
      blend(mood, target, 1)
      relight()
      settling = 2
      for (let i = 0; i < 4; i++) draw(seconds / 4)
    },
    dispose() {
      pause()
      watcher.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      for (const kind of ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const) window.removeEventListener(kind, touch)
      machine.dispose()
      mirror.dispose()
      post.dispose()
      blur.dispose()
      for (const probe of Object.values(probes)) { probe.cube.dispose(); probe.env?.dispose() }
      scene.traverse(object => { if (object instanceof Mesh) object.geometry.dispose() })
      for (const material of materials.values()) material.dispose()
      for (const texture of [...surfaces, ...lights.flat(), painting, ride, ...Object.values(prints).filter(p => typeof p === 'object')]) (texture as Texture).dispose()
      renderer.dispose()
    },
  }
}

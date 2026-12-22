import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from 'three'

export type Place = 'about' | 'experience' | 'recent-posts' | 'contact'

interface Pose { at: Vector3, look: Vector3, fov: number }
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

// Framed for a 16:9 window and a 9:16 phone. Anything in between crops the way
// `object-fit: cover` would, so the still image and the live café line up.
const shots = {
  landscape: {
    aspect: 16 / 9,
    path: [v(-.52, 1.55, 4.55), v(-.70, 1.58, 1.35), v(-.75, 1.60, -.4), v(-.80, 1.60, -2.6), v(-.64, 1.50, -4.3), v(-.38, 1.32, -5.74)],
    look: [v(-.42, 1.70, 0), v(-.45, 1.58, -3), v(-.16, 1.55, -7.1), v(-.02, 1.46, -7.1), v(.05, 1.27, -7.1), v(.075, 1.175, -7.05)],
    fov: [47, 50, 56, 52, 44, 34.5],
    places: {
      about: { at: v(-1.35, 1.52, -3.62), look: v(-3.8, 1.66, -3.9), fov: 50 },
      experience: { at: v(-2.5, 2.14, -5.0), look: v(-2.73, 2.12, -7.5), fov: 51 },
      'recent-posts': { at: v(1.72, 1.52, -2.18), look: v(2.78, 1.12, -2.5), fov: 54 },
      contact: { at: v(-1.62, 1.42, -3.56), look: v(-3.08, .84, -3.80), fov: 48 },
    },
  },
  portrait: {
    aspect: 9 / 16,
    path: [v(-.75, 1.52, 4.4), v(-.75, 1.58, 1.35), v(-.62, 1.60, -.4), v(-.66, 1.58, -2.6), v(-.50, 1.50, -4.2), v(-.20, 1.42, -5.42)],
    look: [v(-.75, 1.62, 0), v(-.80, 1.58, -3), v(-2.55, 1.26, -4.3), v(-.50, 1.46, -7.1), v(.0, 1.32, -7.1), v(.015, 1.235, -7.05)],
    fov: [52, 56, 62, 58, 54, 50],
    places: {
      about: { at: v(-1.0, 1.5, -3.75), look: v(-3.8, 1.35, -3.85), fov: 58 },
      experience: { at: v(-2.72, 2.1, -4.72), look: v(-2.73, 1.78, -7.5), fov: 69 },
      'recent-posts': { at: v(1.55, 1.55, -2.3), look: v(2.8, .95, -2.5), fov: 60 },
      contact: { at: v(-1.66, 1.45, -3.60), look: v(-3.1, .60, -3.80), fov: 60 },
    },
  },
} satisfies Record<string, { aspect: number, path: Vector3[], look: Vector3[], fov: number[], places: Record<Place, Pose> }>

const ARRIVAL = 6.4
/** Furthest you can step back once inside. */
const DOORWAY = .47

export function createWalk(camera: PerspectiveCamera) {
  let shot = shots.landscape as (typeof shots)[keyof typeof shots]
  let path = new CatmullRomCurve3(shot.path), looks = new CatmullRomCurve3(shot.look)
  let along = 0, wanted = 0, clock = -1, place: Place | null = null, dock = 0, docked = 0, calm = false
  const pointer = { x: 0, y: 0 }, lean = { x: 0, y: 0 }
  let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, held = false, rested = 0, stride = 0
  const now: Pose = { at: v(0, 0, 0), look: v(0, 0, -1), fov: 40 }, want: Pose = { at: v(0, 0, 0), look: v(0, 0, 0), fov: 40 }
  const side = v(1, 0, 0), away = v(0, 0, 0)
  let width = 1, height = 1

  function fovAt(t: number) {
    const f = t * (shot.fov.length - 1), i = Math.min(shot.fov.length - 2, Math.floor(f))
    return MathUtils.lerp(shot.fov[i], shot.fov[i + 1], MathUtils.smoothstep(f - i, 0, 1))
  }

  function aim(t: number) {
    // Uniform in the control points, so positions, gazes and lenses stay paired.
    path.getPoint(t, want.at)
    looks.getPoint(t, want.look)
    want.fov = fovAt(t)
    if (place) {
      const pose = shot.places[place]
      want.at.copy(pose.at)
      want.look.copy(pose.look)
      want.fov = pose.fov
    }
  }

  return {
    get along() { return along },
    get arrived() { return along > .985 && clock < 0 },
    get walking() { return clock >= 0 },
    get turned() { return Math.abs(yaw) > .45 },
    get place() { return place },
    resize(w: number, h: number) {
      width = w
      height = h
      const next = w / h > 1.1 ? shots.landscape : shots.portrait
      if (next !== shot) {
        shot = next
        path = new CatmullRomCurve3(shot.path)
        looks = new CatmullRomCurve3(shot.look)
      }
    },
    /** Stand somewhere at once: 0 is the street, 1 the bar. */
    stand(t: number) {
      along = wanted = t
      clock = -1
      aim(t)
      now.at.copy(want.at)
      now.look.copy(want.look)
      now.fov = want.fov
    },
    arrive() { clock = 0 },
    /** Cut the arrival short: a brisk walk to wherever you've asked to be. */
    hurry() {
      if (clock < 0) return
      clock = -1
      wanted = 1
    },
    stroll(amount: number) {
      if (clock >= 0) return
      wanted = MathUtils.clamp(wanted + amount, DOORWAY, 1)
      yawTo = pitchTo = 0
    },
    /** Walk whichever way you're facing, and keep facing it. */
    wander(amount: number) {
      if (clock >= 0) return
      wanted = MathUtils.clamp(wanted + amount * (Math.cos(yawTo) < 0 ? -1 : 1), DOORWAY, 1)
      held = true
      rested = 0
    },
    visit(next: Place | null, beside: boolean) {
      place = next
      dock = next && beside ? 1 : 0
      yawTo = pitchTo = 0
    },
    point(x: number, y: number) { pointer.x = x; pointer.y = y },
    look(dx: number, dy: number) {
      held = true
      rested = 0
      yawTo = MathUtils.clamp(yawTo + dx * 3.1, -2.7, 2.7)
      pitchTo = MathUtils.clamp(pitchTo + dy * 1.7, -.5, .5)
    },
    release() { held = false },
    calm(next: boolean) { calm = next },
    update(dt: number, time: number) {
      const before = along
      if (clock >= 0) {
        clock += dt
        // Wait for the door, then an unhurried walk that settles at the bar.
        const t = MathUtils.clamp((clock - .55) / ARRIVAL, 0, 1)
        along = wanted = t * t * (3 - 2 * t) * .55 + (1 - (1 - t) ** 2.4) * .45 * MathUtils.smoothstep(t, 0, .22)
        if (t >= 1) clock = -1
      } else {
        along += (wanted - along) * (1 - Math.exp(-dt * 2.8))
        if (Math.abs(wanted - along) < 2e-4) along = wanted
      }
      aim(along)
      const follow = clock >= 0 ? 1 : 1 - Math.exp(-dt * (place ? 2.6 : 3.4))
      now.at.lerp(want.at, follow)
      now.look.lerp(want.look, follow)
      now.fov += (want.fov - now.fov) * follow

      if (!held && (rested += dt) > 6) { yawTo *= Math.exp(-dt * 1.4); pitchTo *= Math.exp(-dt * 1.4) }
      const ease = 1 - Math.exp(-dt * 6)
      yaw += (yawTo - yaw) * ease
      pitch += (pitchTo - pitch) * ease
      const still = calm ? 0 : 1
      lean.x += (pointer.x * still - lean.x) * (1 - Math.exp(-dt * 3))
      lean.y += (pointer.y * still - lean.y) * (1 - Math.exp(-dt * 3))
      docked += (dock - docked) * (1 - Math.exp(-dt * 3.2))

      const pace = Math.min(1, Math.abs(along - before) / Math.max(dt, .001) * 5.5)
      stride += dt * pace * 9.4
      const step = pace * still
      camera.position.copy(now.at)
      away.copy(now.look).sub(now.at)
      const distance = away.length()
      side.set(-away.z, 0, away.x).normalize()
      // Moving your head shifts near things more than far ones. That's most of depth.
      const sway = Math.min(.13, distance * .085)
      camera.position.addScaledVector(side, lean.x * sway + Math.sin(stride * .5) * .010 * step)
      camera.position.y += -lean.y * sway * .5 + Math.abs(Math.sin(stride * .5)) * .016 * step + Math.sin(time * .55) * .0016 * still
      camera.lookAt(now.look)
      camera.rotateY(yaw)
      camera.rotateX(pitch)
      camera.rotateZ(Math.sin(stride * .5) * .0022 * step)

      const aspect = width / height, base = Math.tan(MathUtils.degToRad(now.fov) / 2)
      const open = 1 + Math.min(1, Math.abs(yaw)) * .25
      camera.fov = MathUtils.radToDeg(2 * Math.atan(base * open * (aspect > shot.aspect ? shot.aspect / aspect : 1)))
      camera.aspect = aspect
      if (docked > .001) camera.setViewOffset(width, height, width * .185 * docked, 0, width, height)
      else if (camera.view) camera.clearViewOffset()
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    },
  }
}

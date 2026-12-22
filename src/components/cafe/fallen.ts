import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type IUniform } from 'three'
import type { Light } from './light'
import { outOfDoors, shared, type Outside } from './outdoors'

/** Autumn's loose leaves: some still coming down past the windows, more already
 *  gathered on the pavement and against the planters. */
export function createFallen(light: Light, outside: Outside, dense: boolean) {
  const share = dense ? 1 : .6
  // How many, whether they've landed, and the box they're in.
  const regions: [number, 0 | 1, Vector3, Vector3][] = [
    [46, 0, new Vector3(-6, -.02, .5), new Vector3(12, 6, 3.6)],
    [60, 0, new Vector3(-1.5, -1, -13), new Vector3(8, 6, 5)],
    [70, 0, new Vector3(3.2, -.4, -8), new Vector3(8, 6, 10)],
    [330, 1, new Vector3(-6.5, -.014, .34), new Vector3(12.5, 0, 3.4)],
    [70, 1, new Vector3(-3.4, -.012, .60), new Vector3(1.9, .01, .16)],
    [80, 1, new Vector3(.2, -.012, .60), new Vector3(2.4, .01, .16)],
    // Round the corner, and swept into the gutters by the traffic.
    [230, 1, new Vector3(3.3, -.014, -11.5), new Vector3(3.7, 0, 15.6)],
    [170, 1, new Vector3(7.16, -.16, -12), new Vector3(.5, 0, 16)],
    [150, 1, new Vector3(-12, -.16, 4.58), new Vector3(18, 0, .5)],
  ]
  const all = regions.flatMap(([n, landed, from, size]) => Array.from({ length: Math.round(n * share) }, () => ({ landed, from, size })))
  const seed = new Float32Array(all.length * 4), low = new Float32Array(all.length * 3), span = new Float32Array(all.length * 3), rest = new Float32Array(all.length)
  all.forEach(({ landed, from, size }, i) => {
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
    from.toArray(low, i * 3)
    size.toArray(span, i * 3)
    rest[i] = landed
  })
  const quad = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.attributes.position)
  geometry.setAttribute('seed', new InstancedBufferAttribute(seed, 4))
  geometry.setAttribute('low', new InstancedBufferAttribute(low, 3))
  geometry.setAttribute('span', new InstancedBufferAttribute(span, 3))
  geometry.setAttribute('rest', new InstancedBufferAttribute(rest, 1))
  geometry.instanceCount = all.length
  const mesh = new Mesh(geometry, new ShaderMaterial({
    side: DoubleSide, uniforms: { ...light, ...outside } as unknown as Record<string, IUniform>,
    vertexShader: /* glsl */`
      attribute vec4 seed; attribute vec3 low, span; attribute float rest;
      uniform float uTime; varying vec2 vAt; varying vec3 vWorld; varying float vTone, vFace, vRest;
      ${outOfDoors}
      mat3 about(vec3 k, float a) {
        float c = cos(a), s = sin(a); vec3 t = (1. - c) * k;
        return mat3(c + t.x * k.x, t.x * k.y + s * k.z, t.x * k.z - s * k.y, t.y * k.x - s * k.z, c + t.y * k.y, t.y * k.z + s * k.x, t.z * k.x + s * k.y, t.z * k.y - s * k.x, c + t.z * k.z);
      }
      void main() {
        vec3 p = seed.xyz;
        float falling = 1. - rest;
        p.y = mix(p.y, fract(p.y - uTime * (.42 + seed.w * .3) / max(span.y, .01)), falling);
        vec3 at = low + p * span;
        float swing = uTime * (.9 + seed.w) + seed.x * 40.;
        at += falling * vec3(sin(swing) * .28 - p.y * .9, 0., cos(swing * .8) * .22);
        vec3 leaf = vec3(position.x, 0., position.y) * (.062 + .035 * seed.w) * outOfDoors(at);
        leaf.y += rest * .012 * (abs(position.x) * 2.) * seed.z;
        leaf = about(vec3(0., 1., 0.), seed.w * 40.) * leaf;
        vec3 axis = normalize(vec3(sin(seed.x * 30.), .25, cos(seed.x * 30.)));
        mat3 turn = about(axis, falling * (sin(swing) * 1.1 + uTime * (1. + seed.y)));
        leaf = turn * leaf;
        vWorld = at + leaf;
        vAt = position.xy * 2.;
        vTone = seed.y;
        vRest = rest;
        vFace = abs((turn * vec3(0., 1., 0.)).y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */`${shared} varying vec2 vAt; varying vec3 vWorld; varying float vTone, vFace, vRest;
      void main() {
        // Five points, near enough to a maple.
        float a = atan(vAt.x, vAt.y), r = length(vAt);
        float edge = .52 + .30 * pow(abs(cos(a * 2.5)), 1.6) + .10 * cos(a);
        if (r > edge && !(abs(vAt.x) < .045 && vAt.y < 0. && vAt.y > -.96)) discard;
        float vein = smoothstep(.07, .0, abs(sin(a * 2.5)) * r);
        vec3 color = turning(vTone) * (1. - .35 * vein) * mix(1., .72, vRest);
        color *= uDaylight * (.42 + .30 * vFace) + vec3(1., .8, .5) * uSunShare * (.25 + .4 * vFace) * mix(1., .55, vRest) + uLit * vec3(1., .6, .32) * .10;
        color = mix(color, vec3(.84, .89, .97) * uDaylight * .8, vRest * smoothstep(.2, .7, uFrost));
        gl_FragColor = vec4(haze(color, length(vWorld - cameraPosition), 1.), 1.);
      }`,
  }))
  mesh.frustumCulled = false
  mesh.name = 'fallen'
  return mesh
}

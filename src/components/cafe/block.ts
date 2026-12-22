import { DoubleSide, ShaderMaterial, type IUniform, type Material, type MeshBasicMaterial } from 'three'
import type { Light } from './light'
import { shared, type Outside } from './outdoors'

/** Where the street trees stand, as [x, z, height]. Their iron grates are in
 *  scripts/cafe/block.py, so keep the two in step. The second is short because its
 *  crown would otherwise lean into the bar's view of downtown. */
export const streetTrees = [
  [6.2, 1.6, 6.4], [6.2, -7, 5.5], [16.35, -5.9, 6.6], [16.35, -12, 7.6], [-6, 14.2, 7.2], [-17.6, 14.2, 8], [-10.6, 3.75, 6.6], [22.8, 14.2, 6.2], [16.35, 20, 7.4],
] as const

/** A bicycle in side view, wheels on the ground: 1 where there's metal. */
export const bicycle = /* glsl */`
  float stroke(vec2 p, vec2 a, vec2 b) {
    vec2 q = p - a, along = b - a;
    return length(q - along * clamp(dot(q, along) / dot(along, along), 0., 1.));
  }
  float bicycle(vec2 p, float thick, float blur) {
    float d = min(abs(length(p - vec2(-.51, .34)) - .32), abs(length(p - vec2(.51, .34)) - .32));
    vec2 crank = vec2(-.07, .29), seat = vec2(-.22, .80), head = vec2(.35, .80), rear = vec2(-.51, .34), front = vec2(.51, .34);
    d = min(d, min(min(stroke(p, crank, seat), stroke(p, seat, head)), min(stroke(p, crank, head), stroke(p, head + vec2(-.03, .16), front))));
    d = min(d, min(min(stroke(p, crank, rear), stroke(p, rear, seat)), min(stroke(p, vec2(-.36, .95), vec2(-.16, .95)), stroke(p, vec2(.28, .98), vec2(.42, .94)))));
    d = min(d, stroke(p, seat, vec2(-.26, .95)));
    return 1. - smoothstep(thick - blur, thick + blur, d);
  }`

/** The road: tar, patches, paint worn thin by a few winters, and wheel tracks through
 *  the snow. All of it is drawn from where you are in the world, so it stays sharp. */
export const asphalt = /* glsl */`
  vec2 at = vWorld.xz;
  float px = fwidth(at.x) + fwidth(at.y);
  float grit = vnoise(at * 60.), worn = fbm(at * .55), stain = fbm(at * vec2(2.2, 1.7) + 9.);
  float fine = 1. - smoothstep(.01, .05, px);
  diffuseColor.rgb *= .74 + worn * .40 + (grit - .5) * .28 * fine;
  // Somebody dug here once, and filled it in with whatever was darker.
  vec2 plot = floor(at / vec2(5.3, 2.6)), in_ = abs(fract(at / vec2(5.3, 2.6)) - .5);
  float dug = step(.80, hash12(plot)) * smoothstep(.36 + px, .36 - px, in_.x) * smoothstep(.34 + px, .34 - px, in_.y);
  diffuseColor.rgb *= 1. - .26 * dug;
  float seam = smoothstep(.030 + px, .012, abs(fbm(at * .42 + 3.) - .47)) * smoothstep(.45, .6, vnoise(at * .31 + 7.));
  diffuseColor.rgb *= 1. - .45 * seam;
  bool side = at.x > 7.1 && at.x < 15.3 && (at.y < 4.5 || at.y > 13.3);
  bool crossing = at.x > 7.1 && at.x < 15.3 && !side;
  // Along the road, and across it from this kerb.
  vec2 lane = side ? vec2(at.y, at.x - 7.15) : vec2(at.x, at.y - 4.55);
  float wide = side ? 8.1 : 8.7;
  float ends = side ? min(abs(at.y - 4.55), abs(at.y - 13.25)) : at.x < 11. ? 7.15 - at.x : at.x - 15.25;
  float line = 0., yellow = 0.;
  if (!crossing) {
    float open = smoothstep(3.4, 3.5, ends);
    line = max(line, open * smoothstep(.06 + px * .5, .06 - px * .5, abs(lane.y - 1.75)));
    line = max(line, open * smoothstep(.05 + px * .5, .05 - px * .5, abs(lane.y - (wide - 2.15))));
    yellow = open * smoothstep(.055 + px * .5, .055 - px * .5, abs(abs(lane.y - 4.15) - .11));
    // Where the far lane stops, and the bars people walk on.
    line = max(line, step(1.75, lane.y) * step(lane.y, wide - 2.15) * smoothstep(.16 + px, .16 - px, abs(ends - 3.45)));
    line = max(line, step(.55, ends) * step(ends, 2.75) * smoothstep(.23 + px, .23 - px, abs(fract(lane.y / .92) - .5) * .92));
    // This kerb is for bicycles.
    vec2 stencil = vec2(mod(lane.x + (side ? 6.6 : 4.), 13.) - 6.5, lane.y - .45) * (side ? vec2(-1., 1.) : vec2(1., 1.));
    line = max(line, open * bicycle(stencil * 1.02, .042, px * .7 + .004));
  }
  float rubbed = smoothstep(.22, .55, fbm(at * 7.) * .6 + worn * .55);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .69, .64), line * rubbed * .86);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .45, .07), yellow * rubbed * .86);
  // Oil where the cars wait, iron over the drains.
  if (!crossing) diffuseColor.rgb *= 1. - .30 * smoothstep(.45, .8, stain) * smoothstep(.55, .1, abs(lane.y - wide + 1.05));
  vec2 lid = vec2(mod(at.x + 1.8, 17.) - 8.5, at.y - 7.4);
  if (side) lid = vec2(at.x - 10., mod(at.y + 13., 17.) - 8.5);
  float drain = length(lid);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .07, .065) * (1. + .5 * step(.5, fract(lid.x * 9.)) * step(.5, fract(lid.y * 9.)) * fine), smoothstep(.34 + px, .34 - px, drain));
  roughnessFactor = mix(.93, .55, smoothstep(.34, .32, drain));
  // Ploughed: thin in the tracks, banked up against the kerbs.
  float ruts = min(abs(lane.y - 2.35), min(abs(lane.y - 3.7), min(abs(lane.y - 4.7), abs(lane.y - 6.05))));
  cleared = crossing ? .72 : smoothstep(.62, .22, ruts + (worn - .5) * .5) * .95;
`

/** Glass in the buildings over the road. There's no geometry behind it: each pane works
 *  out what room you'd see from here, then lays the sky and the café's own side of the
 *  street over the top as a reflection. */
export function createPane(name: string, light: Light, outside: Outside): Material {
  const bodies: Record<string, string> = {
    // Somebody's flat. The vertex colour is (which one, -, width, height) of the window.
    pane: /* glsl */`
      float home = vTint.r;
      vec2 size = vTint.ba * 6., at = vec2(vUv2.x, 1. - vUv2.y) * size;
      vec3 start = vec3(at, 0.), low = vec3(-.5 - home, -.8, 0.), high = vec3(size.x + 1.4 - home, size.y + .5, 3.4);
      vec3 reach = max((low - start) / ray, (high - start) / ray);
      float t = min(min(reach.x, reach.y), reach.z);
      vec3 hit = start + ray * t;
      vec3 paint = mix(mix(vec3(.62, .55, .42), vec3(.34, .42, .40), step(.4, home)), vec3(.60, .36, .26), step(.76, home));
      if (t == reach.y) paint = ray.y > 0. ? vec3(.74, .72, .66) : vec3(.30, .19, .11);
      else if (t == reach.z) {
        vec2 frame = abs(hit.xy - vec2(size.x * (.3 + .4 * home), 1.05));
        paint = mix(paint, vec3(.12, .10, .09), step(frame.x, .34) * step(frame.y, .26));
        paint = mix(paint, .3 + .4 * vec3(hash12(vec2(home, 1.)), hash12(vec2(home, 2.)), hash12(vec2(home, 3.))), step(frame.x, .30) * step(frame.y, .22));
      }
      float on = step(.42, fract(home * 7.31)) * uLit;
      vec3 bulb = mix(vec3(1., .58, .26), vec3(1., .80, .54), fract(home * 3.7));
      float lamp = 1. / (1. + 1.1 * dot(hit - vec3(size.x * .6, 1.5, 2.), hit - vec3(size.x * .6, 1.5, 2.)));
      vec3 seen = paint * (uDaylight * (.05 + .34 * exp(-hit.z * .9)) + bulb * on * (.55 + 1.9 * lamp));
      // Curtains, or a blind someone has pulled part way.
      vec3 fabric = mix(vec3(.80, .74, .62), mix(vec3(.55, .28, .20), vec3(.33, .42, .44), step(.5, fract(home * 11.))), step(.62, fract(home * 5.3)));
      float side = min(at.x, size.x - at.x) / size.x, folds = .80 + .20 * sin(at.x * 62. + sin(at.y * 2.) * .8);
      float drape = step(fract(home * 13.7), .62) * smoothstep(.02, .0, side - (.09 + .15 * fract(home * 17.) + .02 * sin(at.y * 3.)));
      float blind = step(.62, fract(home * 13.7)) * step(size.y * (.92 - .55 * fract(home * 19.)), at.y);
      float slats = .84 + .16 * step(.35, fract(at.y / .055)) * (1. - smoothstep(.01, .04, fwidth(at.y)));
      float cloth = max(drape, blind);
      seen = mix(seen, fabric * (drape > blind ? folds : slats) * (uDaylight * .30 + bulb * on * .72), cloth);
      // And a plant or two that wants the light.
      float pot = step(.55, fract(home * 23.)) * step(abs(at.x - size.x * (.3 + .4 * fract(home * 29.))) + .10 * vnoise(at * 22.), .20 - .22 * abs(at.y - .20)) * step(at.y, .46);
      seen = mix(seen, vec3(.07, .13, .04) * (uDaylight * .8 + on * .5), pot * (1. - cloth));
      float mirrored = .13;`,
    // A shop, lit whether it's day or night. The vertex colour is (which one, what it sells).
    'shop-pane': /* glsl */`
      float kind = floor(vTint.g * 8. + .5);
      vec3 start = vec3(dot(vWorld, across), vWorld.y + .02, 0.);
      float deep = kind == 7. ? 4.2 : 5.2, high = 3.35;
      float t = min(deep / ray.z, (ray.y > 0. ? high - start.y : start.y) / max(abs(ray.y), .0001));
      vec3 hit = start + ray * t;
      float px = length(fwidth(start.xy)) * (1. + hit.z * .06);
      vec3 seen;
      if (hit.z > deep - .01) {
        seen = kind == 2. ? vec3(.66, .64, .58) : kind == 3. ? vec3(.62, .66, .62) : kind == 7. ? vec3(.58, .22, .14) : vec3(.40, .25, .14);
        vec4 stock = goods(hit.xy, kind, px);
        seen = mix(seen, stock.rgb, stock.a);
      } else if (ray.y > 0.) seen = vec3(.62, .58, .50) * (1. + 2. * smoothstep(.10, .05, abs(fract(hit.x / 1.6) - .5) * 1.6) * step(.4, fract(hit.z / 1.7)));
      else seen = kind == 7. || kind == 3. ? mix(vec3(.60, .57, .50), vec3(.10, .10, .10), mod(floor(hit.x / .4) + floor(hit.z / .4), 2.)) : vec3(.34, .22, .13) * (.85 + .3 * hash12(floor(hit.xz * vec2(7., .8))));
      vec3 warm = vec3(1., .74, .46) * mix(.62, 1.35, uLit);
      vec3 lit = warm * (.55 + .45 * exp(-abs(hit.y - 1.7))) + uDaylight * .42 * exp(-hit.z * .55);
      seen *= lit;
      // A counter or a table half way in, with things on it.
      vec3 table = start + ray * (2.4 / ray.z);
      float bay = kind == 7. || kind == 3. ? 1. : step(.35, fract(table.x / 2.7));
      float pile = .92 + (kind == 6. ? .5 * vnoise(table.xy * vec2(4., 1.)) : .30 * hash12(vec2(floor(table.x / .24), kind)));
      if (table.y > 0. && table.y < pile && bay > .5) {
        vec3 top = kind == 7. ? vec3(.62, .60, .55) : kind == 3. ? vec3(.36, .22, .12) : vec3(.30, .19, .11);
        if (table.y > .90) top = kind == 6. ? mix(vec3(.10, .22, .06), bright(hash12(floor(table.xy * 14.))), step(.55, hash12(floor(table.xy * 14.) + 3.))) : bright(hash12(vec2(floor(table.x / .24), kind + 2.)));
        seen = top * (warm * .8 + uDaylight * .16) * (.55 + .45 * smoothstep(0., .9, table.y));
      }
      // What's been put in the window.
      vec3 show = start + ray * (.62 / ray.z);
      vec3 daylit = uDaylight * .55 + warm * .55;
      if (kind == 2.) {
        float each = floor(show.x / 1.75);
        float metal = bicycle(vec2(show.x - (each + .5) * 1.75, show.y - .60) * vec2(hash12(vec2(each, 4.)) > .5 ? 1. : -1., 1.), .024, px * .6 + .002);
        seen = mix(seen, bright(hash12(vec2(each, 9.))) * daylit, metal);
      } else if (kind == 6.) {
        float bush = .62 + .75 * fbm(vec2(show.x * 1.9, 3.)) + .22 * vnoise(show.xy * 13.);
        if (show.y < bush + .30) seen = mix(vec3(.08, .19, .05) * (.6 + vnoise(show.xy * 24.)), bright(hash12(floor(show.xy * 17.))), step(.66, hash12(floor(show.xy * 17.) + 8.))) * daylit;
      } else if (kind != 7.) {
        float each = floor(show.x / .46), tall = .62 + .30 * hash12(vec2(each, kind + 5.));
        vec2 card = vec2(abs(fract(show.x / .46) - .5) * .46, show.y);
        if (hash12(vec2(each, kind)) > .34 && card.x < .10 + .08 * hash12(vec2(each, 7.)) && show.y < tall) seen = bright(hash12(vec2(each, kind + 1.))) * daylit * (kind == 3. ? vec3(1.1, .75, .4) : vec3(1.));
      }
      // Pendants, all along.
      vec3 hung = start + ray * (1.7 / ray.z);
      float bulb = length(vec2((fract(hung.x / 1.5) - .5) * 1.5, hung.y - 2.42));
      seen += vec3(1., .72, .40) * mix(1.3, 4.2, uLit) * smoothstep(.11 + px, .08, bulb) + vec3(1., .66, .32) * .16 * exp(-bulb * 5.) * mix(.5, 1., uLit);
      float mirrored = .085;`,
  }
  return Object.assign(new ShaderMaterial({
    side: DoubleSide, uniforms: { ...light, ...outside } as unknown as Record<string, IUniform>,
    vertexShader: /* glsl */`
      varying vec3 vWorld, vNormalW; varying vec2 vUv2; varying vec4 vTint; attribute vec4 tint;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vWorld = world.xyz; vNormalW = normalize(mat3(modelMatrix) * normal); vUv2 = uv; vTint = tint;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */`${shared} ${bicycle}
      varying vec3 vWorld, vNormalW; varying vec2 vUv2; varying vec4 vTint;
      vec3 bright(float h) {
        vec3 c = mix(vec3(.62, .13, .07), vec3(.80, .50, .12), smoothstep(.0, .3, h));
        c = mix(c, vec3(.74, .68, .54), smoothstep(.3, .5, h));
        c = mix(c, vec3(.10, .34, .30), smoothstep(.55, .75, h));
        return mix(c, vec3(.10, .17, .34), smoothstep(.8, 1., h));
      }
      // The back wall's shelves: spines, sleeves, loaves or tins.
      vec4 goods(vec2 p, float kind, float px) {
        if (kind == 7. || kind == 6.) return vec4(vec3(.66, .60, .48), step(abs(fract(p.x / 1.3) - .5), .34) * step(abs(p.y - 2.1), .34));
        if (kind == 2.) {
          float each = floor(p.x / 2.), row = floor((p.y - .5) / 1.15);
          return vec4(bright(hash12(vec2(each, row))) * .8, bicycle(vec2((fract(p.x / 2.) - .5) * 2., p.y - .5 - row * 1.15), .022, px) * step(row, 1.));
        }
        float tall = kind == 5. ? .40 : .36, wide = kind == 1. ? .045 : kind == 5. ? .34 : kind == 3. ? .26 : .17;
        float row = floor(p.y / tall), y = fract(p.y / tall), cell = floor(p.x / wide), x = fract(p.x / wide);
        float h = hash12(vec2(cell, row + kind * 9.)), h2 = hash12(vec2(cell + 31., row));
        vec3 thing = kind == 3. ? mix(vec3(.55, .28, .09), vec3(.80, .52, .22), h) : bright(h);
        float there = step(y, .55 + .33 * h2) * step(.04, x) * step(x, .96);
        if (kind == 3.) there = step(length(vec2((x - .5) * 1.1, (y - .28) * 1.35)), .42);
        // Too far off to tell one spine from the next, so settle for the shelf's own colour.
        float blur = smoothstep(wide * .35, wide * 1.2, px);
        thing = mix(thing, vec3(.38, .27, .17), blur);
        return vec4(mix(vec3(.24, .15, .09), thing, max(there, blur * .7)) * step(.05, y) * smoothstep(3.1, 2.9, p.y), 1.);
      }
      void main() {
        vec3 n = normalize(vNormalW), across = vec3(n.z, 0., -n.x), v = normalize(vWorld - cameraPosition);
        if (dot(v, n) > 0.) { n = -n; across = -across; }
        // Right, up and in, as you'd look at the shop.
        vec3 ray = vec3(dot(v, across), v.y, max(-dot(v, n), .02));
        ${bodies[name]}
        // Old glass isn't flat, so the street wavers in it.
        vec3 bent = normalize(n + (vec3(vnoise(vWorld.xy * 1.7 + vWorld.z), vnoise(vWorld.zy * 1.7 + vWorld.x + 5.), vnoise(vWorld.xy * 1.3 + 9.)) - .5) * .045);
        vec3 r = reflect(v, bent);
        float away = 16. / max(dot(r, n), .05), up = vWorld.y + r.y * away, along = dot(vWorld + r * away, across);
        vec3 facing = heavens(r) * .92;
        if (up < 6.6 + 1.6 * step(.5, hash12(vec2(floor(along / 8.), 3.)))) {
          facing = mix(vec3(.36, .17, .11), vec3(.42, .33, .24), step(.5, hash12(vec2(floor(along / 8.), 1.)))) * (uDaylight * .42 + vec3(1., .82, .58) * uSunShare * .75);
          vec2 cell = vec2(fract(along / 2.3), fract((up - 3.7) / 3.2));
          facing = mix(facing, uDaylight * .12 + vec3(1., .62, .30) * uLit * .5, step(.28, cell.x) * step(cell.x, .72) * step(.2, cell.y) * step(cell.y, .75) * step(0., up));
        }
        float glance = mirrored + (1. - mirrored) * pow(1. - max(-dot(v, n), 0.), 5.);
        vec3 color = mix(seen, facing, glance);
        gl_FragColor = vec4(haze(color, length(vWorld - cameraPosition), 1.), 1.);
      }`,
  }), { name })
}

/** Traffic lights, taking turns. */
export function createSignals(materials: Iterable<Material>) {
  const lights = [...materials].filter(m => m.name.startsWith('signal-')).map(material => {
    const [, color, way] = material.name.split('-')
    return { material: material as MeshBasicMaterial, color, way: Number(way) }
  })
  const tones: Record<string, [number, number, number]> = { red: [1, .05, .02], amber: [1, .42, .02], green: [.05, .85, .42] }
  return (time: number, evening: number) => {
    // Half a minute each way: a long green, a short amber, and a breath with both on red.
    for (const { material, color, way } of lights) {
      const at = (time + (way ? 0 : 15)) % 30
      const shows = at < 11 ? 'green' : at < 14 ? 'amber' : 'red'
      const [r, g, b] = tones[color], power = shows === color ? 3.2 + 2.2 * evening : .07
      material.color.setRGB(r * power, g * power, b * power)
    }
  }
}

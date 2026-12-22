import { Color, Vector3, type IUniform, type Texture } from 'three'

/** Everything the shaders share: how bright each baked layer is right now, and
 *  the weather and season that tint the world outside. */
export interface Light {
  uSkyIn: IUniform<Color>
  uSkyOut: IUniform<Color>
  uBounce: IUniform<Color>
  uLamp: IUniform<Color>
  uTime: IUniform<number>
  uDapple: IUniform<number>
  uSunFrom: IUniform<Vector3>
  uProbe: IUniform<Vector3>
  uRoomLow: IUniform<Vector3>
  uRoomHigh: IUniform<Vector3>
  uSnow: IUniform<number>
  /** Frost on the panes, and trees with nothing on them. */
  uIce: IUniform<number>
  uBare: IUniform<number>
  uWet: IUniform<number>
  uEvening: IUniform<number>
}

export function createLight(sun: Vector3): Light {
  return {
    uSkyIn: { value: new Color() },
    uSkyOut: { value: new Color() },
    uBounce: { value: new Color() },
    uLamp: { value: new Color() },
    uTime: { value: 0 },
    uDapple: { value: 1 },
    uSunFrom: { value: sun.clone().negate() },
    uProbe: { value: new Vector3() },
    uRoomLow: { value: new Vector3(-3.9, 0, -7.5) },
    uRoomHigh: { value: new Vector3(2.9, 3.4, 0) },
    uSnow: { value: 0 },
    uIce: { value: 0 },
    uBare: { value: 0 },
    uWet: { value: 0 },
    uEvening: { value: 0 },
  }
}

export type Layer = 'sky' | 'sun' | 'lamp'
export type Lightmaps = Record<string, Record<Layer, Texture>>

export const noise = /* glsl */`
float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return v;
}
`

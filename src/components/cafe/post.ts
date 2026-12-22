import {
  HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderChunk, ShaderMaterial, Vector2, WebGLRenderTarget,
  type Camera, type Texture, type WebGLRenderer,
} from 'three'

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const LEVELS = 5

/** HDR frame, a wide soft bloom, then a filmic grade. */
export function createPost(renderer: WebGLRenderer) {
  const frame = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter })
  const mips = Array.from({ length: LEVELS }, () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }))
  const quad = new Mesh(new PlaneGeometry(2, 2)), stage = new Scene().add(quad), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  quad.frustumCulled = false

  const down = new ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader,
    uniforms: { map: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } },
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
      vec3 tap(float x, float y) { return min(texture2D(map, vUv + uTexel * vec2(x, y)).rgb, vec3(30.)); }
      void main() {
        vec3 c = tap(0., 0.) * .125 + (tap(-2., 0.) + tap(2., 0.) + tap(0., -2.) + tap(0., 2.)) * .0625
          + (tap(-2., -2.) + tap(2., -2.) + tap(-2., 2.) + tap(2., 2.)) * .03125 + (tap(-1., -1.) + tap(1., -1.) + tap(-1., 1.) + tap(1., 1.)) * .125;
        if (uFirst > .5) {
          float l = max(c.r, max(c.g, c.b)), soft = clamp(l - .75, 0., 1.);
          c *= max(soft * soft * .5, l - 1.25) / max(l, 1e-4);
        }
        gl_FragColor = vec4(max(c, 0.), 1.);
      }`,
  })
  const up = new ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader, transparent: true, blending: 5, blendSrc: 201, blendDst: 201,
    uniforms: { map: { value: null }, uTexel: { value: new Vector2() } },
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform vec2 uTexel; varying vec2 vUv;
      vec3 tap(float x, float y) { return texture2D(map, vUv + uTexel * vec2(x, y)).rgb; }
      void main() {
        gl_FragColor = vec4((tap(0., 0.) * 4. + (tap(-1., 0.) + tap(1., 0.) + tap(0., -1.) + tap(0., 1.)) * 2. + tap(-1., -1.) + tap(1., -1.) + tap(-1., 1.) + tap(1., 1.)) / 16., 1.);
      }`,
  })
  const grade = new ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader,
    uniforms: {
      map: { value: null as Texture | null }, uBloom: { value: null as Texture | null }, uGlow: { value: .10 }, toneMappingExposure: { value: 1 },
      uTime: { value: 0 }, uAspect: { value: 1 }, uWarm: { value: 0 }, uFlare: { value: 0 }, uFade: { value: 0 },
    },
    fragmentShader: /* glsl */`
      ${ShaderChunk.tonemapping_pars_fragment}
      uniform sampler2D map, uBloom; uniform float uGlow, uTime, uAspect, uWarm, uFlare; varying vec2 vUv;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 color = texture2D(map, vUv).rgb + texture2D(uBloom, vUv).rgb * uGlow;
        color += vec3(1., .93, .80) * uFlare;
        vec2 p = (vUv - .5) * vec2(mix(1., uAspect, .35), 1.);
        color *= 1. - smoothstep(.32, 1.05, length(p)) * .42;
        color = ACESFilmicToneMapping(color);
        // A little more life in the mid-tones, and shadows that lean warm by day, plum by night.
        float l = dot(color, vec3(.2126, .7152, .0722));
        color = mix(vec3(l), color, 1.10);
        color += mix(vec3(.010, .005, -.004), vec3(.004, .000, .012), uWarm) * (1. - smoothstep(0., .35, l));
        gl_FragColor = sRGBTransferOETF(vec4(clamp(color, 0., 1.), 1.));
        gl_FragColor.rgb += (hash(gl_FragCoord.xy + fract(uTime) * 91.7) - .5) * .016;
      }`,
  })
  grade.toneMapped = false

  function pass(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(stage, flat)
  }

  return {
    grade: grade.uniforms,
    resize(width: number, height: number) {
      frame.setSize(width, height)
      mips.forEach((mip, i) => mip.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1))))
      grade.uniforms.uAspect.value = width / height
    },
    render(scene: Scene, camera: Camera) {
      renderer.setRenderTarget(frame)
      renderer.clear()
      renderer.render(scene, camera)
      let source = frame
      mips.forEach((mip, i) => {
        down.uniforms.map.value = source.texture
        down.uniforms.uTexel.value.set(1 / source.width, 1 / source.height)
        down.uniforms.uFirst.value = i ? 0 : 1
        pass(down, mip)
        source = mip
      })
      renderer.autoClear = false
      for (let i = LEVELS - 1; i > 0; i--) {
        up.uniforms.map.value = mips[i].texture
        up.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height)
        pass(up, mips[i - 1])
      }
      renderer.autoClear = true
      grade.uniforms.map.value = frame.texture
      grade.uniforms.uBloom.value = mips[0].texture
      pass(grade, null)
    },
    dispose() {
      for (const target of [frame, ...mips]) target.dispose()
      for (const material of [down, up, grade]) material.dispose()
      quad.geometry.dispose()
    },
  }
}

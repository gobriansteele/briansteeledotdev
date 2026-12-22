import {
  HalfFloatType, LinearFilter, Matrix4, PerspectiveCamera, ShaderMaterial, Vector3, WebGLRenderTarget,
  type Camera, type Mesh, type Scene, type WebGLRenderer,
} from 'three'

const bias = new Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)

/** A true mirror for the machine's polished face, which looks straight down +z.
 *
 *  Your reflected eye sits behind the panel looking out through it, so the
 *  panel's rectangle is exactly the camera's near plane: nothing behind it needs
 *  clipping and every texel drawn lands on the steel. */
export function createMirror(panel: Mesh, size: number) {
  const target = new WebGLRenderTarget(size, Math.round(size * .86), { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter })
  const camera = new PerspectiveCamera(), matrix = new Matrix4(), eye = new Vector3()
  panel.updateWorldMatrix(true, false)
  panel.geometry.computeBoundingBox()
  const box = panel.geometry.boundingBox!.clone().applyMatrix4(panel.matrixWorld)

  const material = new ShaderMaterial({
    uniforms: { map: { value: target.texture }, uMatrix: { value: matrix } },
    vertexShader: /* glsl */`
      uniform mat4 uMatrix; varying vec4 vSpot; varying vec3 vWorld; varying vec2 vAt;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vAt = uv; vSpot = uMatrix * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; varying vec4 vSpot; varying vec3 vWorld; varying vec2 vAt;
      float ripple(float x) { return sin(x * 61. + 1.) * .5 + sin(x * 143.) * .3 + sin(x * 23. + 4.) * .7; }
      void main() {
        // Rolled steel is never quite flat, and its polish drags reflections vertically.
        vec2 uv = vSpot.xy / vSpot.w + vec2(ripple(vWorld.y * 4.) * .0011, ripple(vWorld.x * 3.) * .0017);
        vec3 color = vec3(0.);
        float total = 0.;
        for (int i = -3; i <= 3; i++) {
          float w = 1. - abs(float(i)) * .22;
          color += min(texture2D(map, uv + vec2(float(i) * .0006, float(i) * .0030)).rgb, vec3(12.)) * w;
          total += w;
        }
        float grain = fract(sin(floor(vWorld.x * 5200.) * 12.9898) * 43758.5453);
        vec2 rim = min(vAt, 1. - vAt);
        gl_FragColor = vec4(color / total * vec3(.80, .79, .77) * (.965 + grain * .05) * mix(.72, 1., smoothstep(0., .05, min(rim.x, rim.y))), 1.);
      }`,
  })
  material.name = 'mirror'
  panel.material = material

  return {
    resize(next: number) { target.setSize(next, Math.round(next * .86)) },
    render(renderer: WebGLRenderer, scene: Scene, viewer: Camera) {
      eye.setFromMatrixPosition(viewer.matrixWorld)
      const depth = eye.z - box.max.z
      if (depth < .02) return
      camera.position.set(eye.x, eye.y, box.max.z - depth)
      camera.rotation.set(0, Math.PI, 0) // Looking back out, so world +x is on its left.
      camera.updateMatrixWorld()
      const near = depth + .0015, grow = near / depth
      camera.projectionMatrix.makePerspective((eye.x - box.max.x) * grow, (eye.x - box.min.x) * grow, (box.max.y - eye.y) * grow, (box.min.y - eye.y) * grow, near, 60)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      matrix.copy(bias).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
      const before = renderer.getRenderTarget()
      panel.visible = false
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene, camera)
      renderer.setRenderTarget(before)
      panel.visible = true
    },
    dispose() { target.dispose(); material.dispose() },
  }
}

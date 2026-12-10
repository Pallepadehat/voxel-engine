import { mat4, vec3 } from 'gl-matrix';
import type { Camera } from './Camera';
import { ensure } from './glUtils';
import type { Lighting } from './Lighting';
import { Shader } from './Shader';
import { SHADOW_FRAGMENT, SHADOW_VERTEX } from './shaders/shadow';

/** Texture unit the shadow map is bound to while drawing lit geometry. */
export const SHADOW_TEXTURE_UNIT = 1;

/** How far beyond the shadowed area (toward the sun) casters are still included, in meters. */
const CASTER_DEPTH = 120;

/**
 * Depth from the sun's point of view, in a square area around the camera.
 * Lit shaders compare against it to know if a point is in shadow.
 */
export class ShadowMap {
  readonly size: number;
  /** World space → shadow clip space. */
  readonly matrix = new Float32Array(16);
  /** Depth-only shader for casters. Callers set `u_model`. */
  readonly shader: Shader;
  /** Shadow area center in light view space, and its half-size. Used to skip far casters. */
  readonly bounds = { x: 0, y: 0, halfSize: 0 };
  readonly lightView = new Float32Array(16);
  /** World meters per shadow-map texel. */
  texelSize = 0;

  private readonly gl: WebGL2RenderingContext;
  private readonly framebuffer: WebGLFramebuffer;
  private readonly texture: WebGLTexture;
  private readonly projection = new Float32Array(16);
  private readonly center = vec3.create();

  constructor(gl: WebGL2RenderingContext, size = 2048) {
    this.gl = gl;
    this.size = size;
    this.shader = new Shader(gl, SHADOW_VERTEX, SHADOW_FRAGMENT);

    this.texture = ensure(gl.createTexture(), 'shadow texture');
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    // LINEAR + compare mode = free 2x2 filtering of the shadow test.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);

    this.framebuffer = ensure(gl.createFramebuffer(), 'shadow framebuffer');
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.texture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** Fits the shadow area around the camera. Call once per frame before `begin`. */
  update(camera: Camera, lighting: Lighting): void {
    const sun = lighting.sunDirection;
    const half = lighting.shadowDistance;
    const up: vec3 = Math.abs(sun[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
    mat4.lookAt(this.lightView, [0, 0, 0], [-sun[0], -sun[1], -sun[2]], up);

    // Centre the area a bit ahead of the camera, where the player is looking.
    const forward = camera.getForward();
    const ahead = half * 0.35;
    vec3.set(
      this.center,
      camera.position[0] + forward[0] * ahead,
      camera.position[1],
      camera.position[2] + forward[2] * ahead,
    );
    vec3.transformMat4(this.center, this.center, this.lightView);

    // Snap to whole texels so shadow edges don't shimmer as the camera moves.
    this.texelSize = (half * 2) / this.size;
    const x = Math.round(this.center[0] / this.texelSize) * this.texelSize;
    const y = Math.round(this.center[1] / this.texelSize) * this.texelSize;
    const depth = -this.center[2];
    mat4.ortho(
      this.projection,
      x - half,
      x + half,
      y - half,
      y + half,
      depth - CASTER_DEPTH,
      depth + CASTER_DEPTH,
    );
    mat4.multiply(this.matrix, this.projection, this.lightView);
    this.bounds.x = x;
    this.bounds.y = y;
    this.bounds.halfSize = half;
  }

  /** True if a sphere (world space) could cast a shadow into the area. */
  mayCast(cx: number, cy: number, cz: number, radius: number): boolean {
    const m = this.lightView;
    const x = m[0] * cx + m[4] * cy + m[8] * cz + m[12];
    const y = m[1] * cx + m[5] * cy + m[9] * cz + m[13];
    const reach = this.bounds.halfSize + radius;
    return Math.abs(x - this.bounds.x) < reach && Math.abs(y - this.bounds.y) < reach;
  }

  /** Starts the depth pass. Draw casters with `shader` until `end`. */
  begin(): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, this.size, this.size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    // Voxels are closed solids: drawing their back faces removes most self-shadowing.
    gl.cullFace(gl.FRONT);
    this.shader.use();
    this.shader.setMat4('u_lightViewProjection', this.matrix);
  }

  end(): void {
    const { gl } = this;
    gl.cullFace(gl.BACK);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Binds the depth texture for lit shaders. */
  bindTexture(): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + SHADOW_TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.activeTexture(gl.TEXTURE0);
  }

  dispose(): void {
    this.gl.deleteFramebuffer(this.framebuffer);
    this.gl.deleteTexture(this.texture);
    this.shader.dispose();
  }
}

import { mat4 } from 'gl-matrix';
import type { Camera } from './Camera';
import { ensure } from './glUtils';
import type { Lighting } from './Lighting';
import { Shader } from './Shader';
import { SKY_FRAGMENT, SKY_VERTEX } from './shaders/sky';

/** Procedural sky: gradient, sun and drifting clouds, drawn behind everything. */
export class SkyRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly shader: Shader;
  private readonly vao: WebGLVertexArrayObject;
  private readonly rotationOnly = new Float32Array(16);
  private readonly inverse = new Float32Array(16);
  private readonly start = performance.now();

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.shader = new Shader(gl, SKY_VERTEX, SKY_FRAGMENT);
    this.vao = ensure(gl.createVertexArray(), 'sky vertex array');
  }

  draw(camera: Camera, lighting: Lighting): void {
    const { gl, shader } = this;

    // Directions only: drop the camera translation, then invert to go from screen to world.
    mat4.copy(this.rotationOnly, camera.view);
    this.rotationOnly[12] = 0;
    this.rotationOnly[13] = 0;
    this.rotationOnly[14] = 0;
    mat4.multiply(this.inverse, camera.projection, this.rotationOnly);
    mat4.invert(this.inverse, this.inverse);

    shader.use();
    shader.setMat4('u_inverseViewRotationProjection', this.inverse);
    shader.setVec3('u_sunDirection', lighting.sunDirection);
    shader.setVec3Values('u_sunColor', ...lighting.sunColor);
    shader.setVec3Values('u_zenithColor', ...lighting.zenithColor);
    shader.setVec3Values('u_horizonColor', ...lighting.horizonColor);
    shader.setFloat('u_time', (performance.now() - this.start) / 1000);
    shader.setFloat('u_cloudCover', lighting.clouds ? lighting.cloudCover : -1);

    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
  }

  dispose(): void {
    this.gl.deleteVertexArray(this.vao);
    this.shader.dispose();
  }
}

import { FACE_DIRECTIONS, faceCorners } from '../meshing/faces';
import type { ParticleSystem } from '../particles/ParticleSystem';
import type { Camera } from './Camera';
import { ensure } from './glUtils';
import type { LightingUniforms } from './LightingUniforms';
import { Shader } from './Shader';
import { PARTICLE_FRAGMENT, PARTICLE_VERTEX } from './shaders/particle';

/** Per instance: center (3) + size (1) + color (3). */
const INSTANCE_FLOATS = 7;
const FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;
/** Particles shrink away during their last moments instead of popping out. */
const FADE_SECONDS = 0.3;

/** Draws every particle as a small cube in a single instanced draw call. */
export class ParticleRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly shader: Shader;
  private readonly vao: WebGLVertexArrayObject;
  private readonly cubeBuffer: WebGLBuffer;
  private readonly indexBuffer: WebGLBuffer;
  private readonly instanceBuffer: WebGLBuffer;
  private readonly instanceData: Float32Array;
  private readonly indexCount: number;

  constructor(gl: WebGL2RenderingContext, capacity: number) {
    this.gl = gl;
    this.shader = new Shader(gl, PARTICLE_VERTEX, PARTICLE_FRAGMENT);
    this.instanceData = new Float32Array(capacity * INSTANCE_FLOATS);

    const cube = buildCube();
    this.indexCount = cube.indices.length;
    this.vao = ensure(gl.createVertexArray(), 'vertex array');
    this.cubeBuffer = ensure(gl.createBuffer(), 'cube buffer');
    this.indexBuffer = ensure(gl.createBuffer(), 'index buffer');
    this.instanceBuffer = ensure(gl.createBuffer(), 'instance buffer');

    gl.bindVertexArray(this.vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, cube.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); // a_corner
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 6 * FLOAT_BYTES, 0);
    gl.enableVertexAttribArray(1); // a_normal
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 6 * FLOAT_BYTES, 3 * FLOAT_BYTES);

    const stride = INSTANCE_FLOATS * FLOAT_BYTES;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2); // a_instance
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3); // a_color
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 4 * FLOAT_BYTES);
    gl.vertexAttribDivisor(3, 1);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cube.indices, gl.STATIC_DRAW);

    gl.bindVertexArray(null);
  }

  draw(camera: Camera, particles: ParticleSystem, lighting: LightingUniforms): void {
    const count = Math.min(particles.count, particles.capacity);
    if (count === 0) return;

    const data = this.instanceData;
    const { positions, colors, sizes, lives } = particles;
    for (let i = 0; i < count; i++) {
      const o = i * INSTANCE_FLOATS;
      const p = i * 3;
      data[o] = positions[p];
      data[o + 1] = positions[p + 1];
      data[o + 2] = positions[p + 2];
      data[o + 3] = sizes[i] * Math.min(1, lives[i] / FADE_SECONDS);
      data[o + 4] = colors[p];
      data[o + 5] = colors[p + 1];
      data[o + 6] = colors[p + 2];
    }

    const { gl, shader } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * INSTANCE_FLOATS);

    shader.use();
    shader.setMat4('u_viewProjection', camera.viewProjection);
    shader.setVec3('u_cameraPosition', camera.position);
    lighting.apply(shader);

    gl.bindVertexArray(this.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0, count);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    this.gl.deleteBuffer(this.cubeBuffer);
    this.gl.deleteBuffer(this.indexBuffer);
    this.gl.deleteBuffer(this.instanceBuffer);
    this.gl.deleteVertexArray(this.vao);
    this.shader.dispose();
  }
}

/** A unit cube centred on the origin: position (3) + normal (3) per vertex. */
function buildCube(): { vertices: Float32Array; indices: Uint16Array } {
  const vertices: number[] = [];
  const indices: number[] = [];
  const p = [0, 0, 0];

  for (const { axis, sign } of FACE_DIRECTIONS) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const base = vertices.length / 6;
    const normal = [0, 0, 0];
    normal[axis] = sign;
    for (const [du, dv] of faceCorners(sign)) {
      p[axis] = sign * 0.5;
      p[u] = du - 0.5;
      p[v] = dv - 0.5;
      vertices.push(p[0], p[1], p[2], normal[0], normal[1], normal[2]);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

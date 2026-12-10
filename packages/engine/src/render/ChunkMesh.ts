import { type MeshData, VERTEX_FLOATS } from '../meshing/MeshData';
import type { Chunk } from '../world/Chunk';
import { CHUNK_SIZE } from '../world/coords';
import { ensure } from './glUtils';

const FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;
const STRIDE = VERTEX_FLOATS * FLOAT_BYTES;

/** GPU-side buffers for one chunk. */
export class ChunkMesh {
  /** World-space position of the chunk's (0, 0, 0) corner. */
  readonly origin: Float32Array;

  private readonly gl: WebGL2RenderingContext;
  private readonly vao: WebGLVertexArrayObject;
  private readonly vertexBuffer: WebGLBuffer;
  private readonly indexBuffer: WebGLBuffer;
  private indexCount = 0;

  constructor(gl: WebGL2RenderingContext, chunk: Chunk) {
    this.gl = gl;
    this.origin = new Float32Array([
      chunk.cx * CHUNK_SIZE,
      chunk.cy * CHUNK_SIZE,
      chunk.cz * CHUNK_SIZE,
    ]);
    this.vao = ensure(gl.createVertexArray(), 'vertex array');
    this.vertexBuffer = ensure(gl.createBuffer(), 'vertex buffer');
    this.indexBuffer = ensure(gl.createBuffer(), 'index buffer');

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    gl.enableVertexAttribArray(0); // a_position
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(1); // a_color
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE, 3 * FLOAT_BYTES);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer); // remembered by the VAO
    gl.bindVertexArray(null);
  }

  upload({ vertices, indices }: MeshData): void {
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
    this.indexCount = indices.length;
  }

  draw(): void {
    if (this.indexCount === 0) return;
    this.gl.bindVertexArray(this.vao);
    this.gl.drawElements(this.gl.TRIANGLES, this.indexCount, this.gl.UNSIGNED_INT, 0);
  }

  dispose(): void {
    this.gl.deleteBuffer(this.vertexBuffer);
    this.gl.deleteBuffer(this.indexBuffer);
    this.gl.deleteVertexArray(this.vao);
  }
}

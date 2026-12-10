/** Per vertex: position (x, y, z) + color (r, g, b). */
export const VERTEX_FLOATS = 6;

export interface MeshData {
  readonly vertices: Float32Array;
  readonly indices: Uint32Array;
}

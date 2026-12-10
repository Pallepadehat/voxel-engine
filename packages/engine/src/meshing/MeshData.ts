/** Per vertex: position (x, y, z) + color (r, g, b) + ambient occlusion (0 = dark corner, 1 = open). */
export const VERTEX_FLOATS = 7;

export interface MeshData {
  readonly vertices: Float32Array;
  readonly indices: Uint32Array;
}

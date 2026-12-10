import { AIR, type BlockId } from '../world/BlockRegistry';
import type { Chunk } from '../world/Chunk';
import { CHUNK_SIZE } from '../world/coords';
import type { World } from '../world/World';
import { type MeshData, VERTEX_FLOATS } from './MeshData';

const S = CHUNK_SIZE;

interface FaceDirection {
  /** Axis the face points along: 0 = x, 1 = y, 2 = z. */
  readonly axis: 0 | 1 | 2;
  readonly sign: 1 | -1;
  /** Fake directional light, so faces are readable before real lighting exists. */
  readonly shade: number;
}

const DIRECTIONS: readonly FaceDirection[] = [
  { axis: 0, sign: 1, shade: 0.8 },
  { axis: 0, sign: -1, shade: 0.8 },
  { axis: 1, sign: 1, shade: 1.0 },
  { axis: 1, sign: -1, shade: 0.5 },
  { axis: 2, sign: 1, shade: 0.9 },
  { axis: 2, sign: -1, shade: 0.9 },
];

/**
 * Quad corners in (u, v) units, where u = axis+1 and v = axis+2 (mod 3).
 * (u, v, axis) is a right-handed basis, so this order is counter-clockwise seen from
 * the +axis side. Negative faces use the reverse order. Both keep back-face culling correct.
 */
const CORNERS_POSITIVE = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;
const CORNERS_NEGATIVE = [
  [0, 0],
  [0, 1],
  [1, 1],
  [1, 0],
] as const;

/** Scratch buffer: the block whose face is visible at each (u, v) cell of the current slice. */
const mask = new Uint16Array(S * S);

/**
 * Greedy meshing: walks the chunk one slice at a time per face direction, and merges
 * neighbouring visible faces of the same block into the largest rectangles it can.
 * A flat 32×32 floor becomes 1 quad instead of 1024.
 *
 * Vertex positions are chunk-local voxel units; the shader adds the chunk origin and scales.
 */
export function meshChunk(chunk: Chunk, world: World): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];

  const uniform = chunk.uniformBlock;
  if (uniform === AIR) return toMeshData(vertices, indices);

  const { blocks } = world;
  const ox = chunk.cx * S;
  const oy = chunk.cy * S;
  const oz = chunk.cz * S;

  const sample = (x: number, y: number, z: number): BlockId => {
    const inside = x >= 0 && x < S && y >= 0 && y < S && z >= 0 && z < S;
    return inside ? chunk.get(x, y, z) : world.getBlock(ox + x, oy + y, oz + z);
  };

  // A chunk filled with one opaque block hides all of its own inner faces,
  // so only its outermost layer can show anything.
  const onlyOuterLayer = uniform !== undefined && blocks.isOpaque(uniform);
  const p = [0, 0, 0];

  for (const { axis, sign, shade } of DIRECTIONS) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const outer = sign > 0 ? S - 1 : 0;
    const first = onlyOuterLayer ? outer : 0;
    const last = onlyOuterLayer ? outer : S - 1;
    const corners = sign > 0 ? CORNERS_POSITIVE : CORNERS_NEGATIVE;

    for (let slice = first; slice <= last; slice++) {
      // 1. Find every visible face in this slice.
      let anyVisible = false;
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          p[axis] = slice;
          p[u] = i;
          p[v] = j;
          const id = chunk.get(p[0], p[1], p[2]);
          let face: BlockId = AIR;
          if (id !== AIR) {
            p[axis] = slice + sign;
            const neighbour = sample(p[0], p[1], p[2]);
            // Hidden behind an opaque block, or touching the same block (e.g. water next to water).
            if (neighbour !== id && !blocks.isOpaque(neighbour)) face = id;
          }
          mask[i + j * S] = face;
          if (face !== AIR) anyVisible = true;
        }
      }
      if (!anyVisible) continue;

      // 2. Merge them into rectangles: grow right as far as possible, then down row by row.
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; ) {
          const id = mask[i + j * S];
          if (id === AIR) {
            i++;
            continue;
          }

          let width = 1;
          while (i + width < S && mask[i + width + j * S] === id) width++;
          let height = 1;
          while (j + height < S && rowIsFilled(i, j + height, width, id)) height++;

          const [r, g, b] = blocks.get(id).color;
          const base = vertices.length / VERTEX_FLOATS;
          p[axis] = sign > 0 ? slice + 1 : slice;
          for (const [du, dv] of corners) {
            p[u] = i + du * width;
            p[v] = j + dv * height;
            vertices.push(p[0], p[1], p[2], r * shade, g * shade, b * shade);
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);

          for (let row = j; row < j + height; row++) {
            mask.fill(AIR, i + row * S, i + width + row * S);
          }
          i += width;
        }
      }
    }
  }

  return toMeshData(vertices, indices);
}

function rowIsFilled(start: number, row: number, width: number, id: BlockId): boolean {
  const offset = row * S + start;
  for (let k = 0; k < width; k++) {
    if (mask[offset + k] !== id) return false;
  }
  return true;
}

function toMeshData(vertices: number[], indices: number[]): MeshData {
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

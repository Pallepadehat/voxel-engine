import { AIR, type BlockId } from '../world/BlockRegistry';
import type { Chunk } from '../world/Chunk';
import { CHUNK_SIZE } from '../world/coords';
import type { World } from '../world/World';
import {
  AO_CURVE,
  aoLevel,
  FACE_DIRECTIONS,
  faceCorners,
  packFaceAo,
  pushQuadIndices,
} from './faces';
import { type MeshData, VERTEX_FLOATS } from './MeshData';

const S = CHUNK_SIZE;

/** Scratch buffers: the block whose face is visible at each (u, v) cell of the current slice… */
const mask = new Uint16Array(S * S);
/** …and the ambient occlusion of its four corners. Only faces with equal AO merge. */
const aoMask = new Uint8Array(S * S);

/**
 * Greedy meshing: walks the chunk one slice at a time per face direction, and merges
 * neighbouring visible faces of the same block (and the same corner shading) into the
 * largest rectangles it can. A flat 32×32 floor becomes 1 quad instead of 1024.
 *
 * Every vertex also gets ambient occlusion: corners next to solid blocks are darker.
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
  const q = [0, 0, 0];
  const cornerAo = [0, 0, 0, 0];

  for (const { axis, sign } of FACE_DIRECTIONS) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const outer = sign > 0 ? S - 1 : 0;
    const first = onlyOuterLayer ? outer : 0;
    const last = onlyOuterLayer ? outer : S - 1;
    const corners = faceCorners(sign);

    // Is the cell at (du, dv) around the current face, in the layer in front of it, opaque?
    const occluded = (du: number, dv: number): boolean => {
      q[axis] = p[axis];
      q[u] = p[u] + du;
      q[v] = p[v] + dv;
      return blocks.isOpaque(sample(q[0], q[1], q[2]));
    };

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
          let ao = 0;
          if (id !== AIR) {
            p[axis] = slice + sign;
            const neighbour = sample(p[0], p[1], p[2]);
            // Hidden behind an opaque block, or touching the same block (e.g. water next to water).
            if (neighbour !== id && !blocks.isOpaque(neighbour)) {
              face = id;
              ao = packFaceAo(occluded);
              anyVisible = true;
            }
          }
          mask[i + j * S] = face;
          aoMask[i + j * S] = ao;
        }
      }
      if (!anyVisible) continue;

      // 2. Merge them into rectangles: grow right as far as possible, then down row by row.
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; ) {
          const cell = i + j * S;
          const id = mask[cell];
          if (id === AIR) {
            i++;
            continue;
          }
          const ao = aoMask[cell];

          let width = 1;
          while (i + width < S && mask[cell + width] === id && aoMask[cell + width] === ao) {
            width++;
          }
          let height = 1;
          while (j + height < S && rowMatches(i, j + height, width, id, ao)) height++;

          const [r, g, b] = blocks.get(id).color;
          const base = vertices.length / VERTEX_FLOATS;
          p[axis] = sign > 0 ? slice + 1 : slice;
          for (let k = 0; k < 4; k++) {
            const [du, dv] = corners[k];
            p[u] = i + du * width;
            p[v] = j + dv * height;
            cornerAo[k] = aoLevel(ao, du, dv);
            vertices.push(p[0], p[1], p[2], r, g, b, AO_CURVE[cornerAo[k]]);
          }
          pushQuadIndices(indices, base, cornerAo);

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

function rowMatches(start: number, row: number, width: number, id: BlockId, ao: number): boolean {
  const offset = row * S + start;
  for (let k = 0; k < width; k++) {
    if (mask[offset + k] !== id || aoMask[offset + k] !== ao) return false;
  }
  return true;
}

function toMeshData(vertices: number[], indices: number[]): MeshData {
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

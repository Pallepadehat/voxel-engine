import type { VoxelModel } from '../models/VoxelModel';
import {
  AO_CURVE,
  aoLevel,
  FACE_DIRECTIONS,
  faceCorners,
  packFaceAo,
  pushQuadIndices,
} from './faces';
import { type MeshData, VERTEX_FLOATS } from './MeshData';

/**
 * Meshes a voxel model: one quad per visible face, positions in meters relative to the pivot,
 * with ambient occlusion like the world. Models are small, so there's no greedy merging.
 * That also lets every voxel get a slightly different shade, which keeps solid colors
 * from looking flat.
 */
export function meshVoxelModel(model: VoxelModel): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  const [sx, sy, sz] = model.size;
  const { voxelSize, pivot, palette } = model;
  const c = [0, 0, 0];
  const p = [0, 0, 0];
  const q = [0, 0, 0];
  const cornerAo = [0, 0, 0, 0];

  for (let z = 0; z < sz; z++) {
    for (let y = 0; y < sy; y++) {
      for (let x = 0; x < sx; x++) {
        const index = model.get(x, y, z);
        if (index === 0) continue;
        const [r, g, b] = palette[index - 1];
        const variation = 0.94 + voxelHash(x, y, z) * 0.12;
        c[0] = x;
        c[1] = y;
        c[2] = z;

        for (const { axis, sign } of FACE_DIRECTIONS) {
          c[axis] += sign;
          const hidden = model.get(c[0], c[1], c[2]) !== 0;
          if (hidden) {
            c[axis] -= sign;
            continue;
          }

          const u = (axis + 1) % 3;
          const v = (axis + 2) % 3;
          const ao = packFaceAo((du, dv) => {
            q[axis] = c[axis];
            q[u] = c[u] + du;
            q[v] = c[v] + dv;
            return model.get(q[0], q[1], q[2]) !== 0;
          });
          c[axis] -= sign;

          const base = vertices.length / VERTEX_FLOATS;
          const corners = faceCorners(sign);
          for (let k = 0; k < 4; k++) {
            const [du, dv] = corners[k];
            p[axis] = c[axis] + (sign > 0 ? 1 : 0);
            p[u] = c[u] + du;
            p[v] = c[v] + dv;
            cornerAo[k] = aoLevel(ao, du, dv);
            vertices.push(
              (p[0] - pivot[0]) * voxelSize,
              (p[1] - pivot[1]) * voxelSize,
              (p[2] - pivot[2]) * voxelSize,
              r * variation,
              g * variation,
              b * variation,
              AO_CURVE[cornerAo[k]],
            );
          }
          pushQuadIndices(indices, base, cornerAo);
        }
      }
    }
  }

  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

function voxelHash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

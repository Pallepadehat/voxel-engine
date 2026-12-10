import type { VoxelModel } from '../models/VoxelModel';
import { FACE_DIRECTIONS, faceCorners } from './faces';
import type { MeshData } from './MeshData';

/**
 * Meshes a voxel model: one quad per visible face, positions in meters relative to the pivot.
 * Models are small, so there's no greedy merging. That also lets every voxel get a slightly
 * different shade, which keeps solid colors from looking flat.
 */
export function meshVoxelModel(model: VoxelModel): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  const [sx, sy, sz] = model.size;
  const { voxelSize, pivot, palette } = model;
  const c = [0, 0, 0];
  const p = [0, 0, 0];

  for (let z = 0; z < sz; z++) {
    for (let y = 0; y < sy; y++) {
      for (let x = 0; x < sx; x++) {
        const index = model.get(x, y, z);
        if (index === 0) continue;
        const [r, g, b] = palette[index - 1];
        const variation = 0.93 + voxelHash(x, y, z) * 0.14;
        c[0] = x;
        c[1] = y;
        c[2] = z;

        for (const { axis, sign, shade } of FACE_DIRECTIONS) {
          c[axis] += sign;
          const hidden = model.get(c[0], c[1], c[2]) !== 0;
          c[axis] -= sign;
          if (hidden) continue;

          const u = (axis + 1) % 3;
          const v = (axis + 2) % 3;
          const base = vertices.length / 6;
          const light = shade * variation;
          for (const [du, dv] of faceCorners(sign)) {
            p[axis] = c[axis] + (sign > 0 ? 1 : 0);
            p[u] = c[u] + du;
            p[v] = c[v] + dv;
            vertices.push(
              (p[0] - pivot[0]) * voxelSize,
              (p[1] - pivot[1]) * voxelSize,
              (p[2] - pivot[2]) * voxelSize,
              r * light,
              g * light,
              b * light,
            );
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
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

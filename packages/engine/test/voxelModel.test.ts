import { describe, expect, it } from 'bun:test';
import { VERTEX_FLOATS } from '../src/meshing/MeshData';
import { meshVoxelModel } from '../src/meshing/modelMesher';
import { VoxelModel } from '../src/models/VoxelModel';

const quadCount = (indices: Uint32Array) => indices.length / 6;

describe('VoxelModel', () => {
  it('stores palette indices and ignores out-of-bounds writes', () => {
    const model = new VoxelModel({ size: [2, 3, 4], voxelSize: 0.02 });
    const red = model.color([1, 0, 0]);
    expect(red).toBe(1);
    model.set(1, 2, 3, red).set(5, 5, 5, red);
    expect(model.get(1, 2, 3)).toBe(red);
    expect(model.get(0, 0, 0)).toBe(0);
    expect(model.get(-1, 0, 0)).toBe(0);
  });

  it('fills and carves boxes (min inclusive, max exclusive)', () => {
    const model = new VoxelModel({ size: [4, 4, 4], voxelSize: 0.1 });
    const c = model.color([0.5, 0.5, 0.5]);
    model.box([0, 0, 0], [4, 4, 4], c).box([1, 1, 1], [3, 3, 3], 0);
    expect(model.get(0, 0, 0)).toBe(c);
    expect(model.get(1, 1, 1)).toBe(0);
    expect(model.get(3, 3, 3)).toBe(c);
  });

  it('defaults the pivot to the bottom centre', () => {
    expect(new VoxelModel({ size: [4, 6, 2], voxelSize: 1 }).pivot).toEqual([2, 0, 1]);
  });
});

describe('meshVoxelModel', () => {
  it('emits 6 faces for a single voxel, sized and centred on the pivot', () => {
    const model = new VoxelModel({ size: [1, 1, 1], voxelSize: 0.02, pivot: [0.5, 0.5, 0.5] });
    model.set(0, 0, 0, model.color([1, 1, 1]));
    const { vertices, indices } = meshVoxelModel(model);
    expect(quadCount(indices)).toBe(6);

    for (let i = 0; i < vertices.length; i += VERTEX_FLOATS) {
      for (let a = 0; a < 3; a++) expect(Math.abs(vertices[i + a])).toBeCloseTo(0.01, 6);
    }
  });

  it('culls faces between neighbouring voxels', () => {
    const model = new VoxelModel({ size: [2, 1, 1], voxelSize: 1 });
    model.box([0, 0, 0], [2, 1, 1], model.color([1, 1, 1]));
    // Two cubes sharing a face: 12 - 2 hidden faces.
    expect(quadCount(meshVoxelModel(model).indices)).toBe(10);
  });

  it('returns an empty mesh for an empty model', () => {
    const model = new VoxelModel({ size: [3, 3, 3], voxelSize: 1 });
    expect(meshVoxelModel(model).indices.length).toBe(0);
  });
});

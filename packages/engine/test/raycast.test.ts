import { describe, expect, it } from 'bun:test';
import { BlockRegistry } from '../src/world/BlockRegistry';
import { Chunk } from '../src/world/Chunk';
import { raycast } from '../src/world/raycast';
import { World } from '../src/world/World';

function setup(voxelSize = 1) {
  const blocks = new BlockRegistry();
  const stone = blocks.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
  const water = blocks.register({ name: 'water', color: [0, 0, 1], solid: false });
  const world = new World(blocks, { voxelSize });
  for (const cx of [-1, 0]) world.addChunk(new Chunk(cx, 0, 0));
  return { world, stone, water };
}

describe('raycast', () => {
  it('hits the first solid block and reports the face', () => {
    const { world, stone } = setup();
    world.setBlock(5, 0, 0, stone);
    const hit = raycast(world, [0.5, 0.5, 0.5], [1, 0, 0], 10);
    expect(hit?.voxel).toEqual([5, 0, 0]);
    expect(hit?.normal).toEqual([-1, 0, 0]);
    expect(hit?.distance).toBeCloseTo(4.5);
  });

  it('works in meters with small voxels', () => {
    const { world, stone } = setup(0.1);
    world.setBlock(5, 0, 0, stone);
    const hit = raycast(world, [0.05, 0.05, 0.05], [1, 0, 0], 1);
    expect(hit?.voxel).toEqual([5, 0, 0]);
    expect(hit?.distance).toBeCloseTo(0.45);
  });

  it('travels in negative directions', () => {
    const { world, stone } = setup();
    world.setBlock(-3, 0, 0, stone);
    const hit = raycast(world, [0.5, 0.5, 0.5], [-1, 0, 0], 10);
    expect(hit?.voxel).toEqual([-3, 0, 0]);
    expect(hit?.normal).toEqual([1, 0, 0]);
  });

  it('respects the max distance', () => {
    const { world, stone } = setup();
    world.setBlock(5, 0, 0, stone);
    expect(raycast(world, [0.5, 0.5, 0.5], [1, 0, 0], 3)).toBeNull();
  });

  it('passes through non-solid blocks by default', () => {
    const { world, stone, water } = setup();
    world.setBlock(2, 0, 0, water);
    world.setBlock(4, 0, 0, stone);
    expect(raycast(world, [0.5, 0.5, 0.5], [1, 0, 0], 10)?.voxel).toEqual([4, 0, 0]);
  });

  it('follows diagonal rays', () => {
    const { world, stone } = setup();
    world.setBlock(3, 3, 0, stone);
    const hit = raycast(world, [0.5, 0.5, 0.5], [1, 1, 0], 10);
    expect(hit?.voxel).toEqual([3, 3, 0]);
  });
});

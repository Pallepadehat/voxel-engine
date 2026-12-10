import { describe, expect, it } from 'bun:test';
import { AIR, BlockRegistry } from '../src/world/BlockRegistry';
import { Chunk } from '../src/world/Chunk';
import { CHUNK_SIZE } from '../src/world/coords';
import { World } from '../src/world/World';

function setup() {
  const blocks = new BlockRegistry();
  const stone = blocks.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
  return { world: new World(blocks), stone };
}

describe('World', () => {
  it('reads unloaded space as air', () => {
    const { world } = setup();
    expect(world.getBlock(100, -50, 7)).toBe(AIR);
  });

  it('sets and gets blocks across negative coordinates', () => {
    const { world, stone } = setup();
    world.addChunk(new Chunk(-1, 0, 0));
    expect(world.setBlock(-1, 5, 5, stone)).toBe(true);
    expect(world.getBlock(-1, 5, 5)).toBe(stone);
    expect(world.getChunk(-1, 0, 0)?.get(CHUNK_SIZE - 1, 5, 5)).toBe(stone);
  });

  it('refuses to set blocks in unloaded chunks', () => {
    const { world, stone } = setup();
    expect(world.setBlock(0, 0, 0, stone)).toBe(false);
  });

  it('marks the neighbour dirty when an edge block changes', () => {
    const { world, stone } = setup();
    const a = new Chunk(0, 0, 0);
    const b = new Chunk(1, 0, 0);
    world.addChunk(a);
    world.addChunk(b);
    a.dirty = false;
    b.dirty = false;

    world.setBlock(CHUNK_SIZE - 1, 0, 0, stone);
    expect(a.dirty).toBe(true);
    expect(b.dirty).toBe(true);
  });

  it('converts meters to voxel coordinates', () => {
    const world = new World(new BlockRegistry(), { voxelSize: 0.1 });
    expect(world.toVoxel(0)).toBe(0);
    expect(world.toVoxel(0.3)).toBe(3); // 0.3 / 0.1 is 2.9999… in floating point
    expect(world.toVoxel(1.05)).toBe(10);
    expect(world.toVoxel(-0.05)).toBe(-1);
  });

  it('knows when all neighbours are loaded', () => {
    const { world } = setup();
    const center = new Chunk(0, 0, 0);
    world.addChunk(center);
    expect(world.hasAllNeighbours(center)).toBe(false);
    for (const [x, y, z] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ] as const) {
      world.addChunk(new Chunk(x, y, z));
    }
    expect(world.hasAllNeighbours(center)).toBe(true);
  });

  it('emits events when chunks come and go', () => {
    const { world } = setup();
    const seen: string[] = [];
    world.events.on('chunkAdded', (c) => seen.push(`+${c.key}`));
    world.events.on('chunkRemoved', (c) => seen.push(`-${c.key}`));

    const chunk = new Chunk(0, 0, 0);
    world.addChunk(chunk);
    world.removeChunk(chunk);
    expect(seen).toEqual(['+0,0,0', '-0,0,0']);
  });
});

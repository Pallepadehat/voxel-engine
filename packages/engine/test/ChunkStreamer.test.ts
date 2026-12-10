import { describe, expect, it } from 'bun:test';
import type { WorldGenerator } from '../src/generation/WorldGenerator';
import { BlockRegistry } from '../src/world/BlockRegistry';
import type { Chunk } from '../src/world/Chunk';
import { ChunkStreamer } from '../src/world/ChunkStreamer';
import { CHUNK_SIZE } from '../src/world/coords';
import { World } from '../src/world/World';

function setup(voxelSize = 1) {
  const world = new World(new BlockRegistry(), { voxelSize });
  const generated: string[] = [];
  const generator: WorldGenerator = {
    generate: (chunk: Chunk) => {
      generated.push(chunk.key);
    },
  };
  const streamer = new ChunkStreamer(world, generator, {
    radius: 1,
    verticalRadius: 0,
    budgetMs: Number.POSITIVE_INFINITY,
  });
  return { world, streamer, generated };
}

describe('ChunkStreamer', () => {
  it('loads a circle of chunks around the position, nearest first', () => {
    const { world, streamer, generated } = setup();
    streamer.update([0, 0, 0]);
    expect(world.chunkCount).toBe(5); // centre + 4 sides (corners are outside radius 1)
    expect(generated[0]).toBe('0,0,0');
  });

  it('works in meters with small voxels', () => {
    const { world, streamer } = setup(0.1);
    const chunkMeters = CHUNK_SIZE * 0.1;
    streamer.update([chunkMeters * 10 + 0.5, 0, 0]);
    expect(world.getChunk(10, 0, 0)).toBeDefined();
  });

  it('unloads chunks that fall out of range', () => {
    const { world, streamer } = setup();
    streamer.update([0, 0, 0]);
    streamer.update([CHUNK_SIZE * 10, 0, 0]);
    expect(world.getChunk(0, 0, 0)).toBeUndefined();
    expect(world.getChunk(10, 0, 0)).toBeDefined();
  });
});

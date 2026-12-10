import { describe, expect, it } from 'bun:test';
import { meshChunk } from '../src/meshing/greedyMesher';
import { VERTEX_FLOATS } from '../src/meshing/MeshData';
import { BlockRegistry } from '../src/world/BlockRegistry';
import { Chunk } from '../src/world/Chunk';
import { CHUNK_SIZE } from '../src/world/coords';
import { World } from '../src/world/World';

function setup() {
  const blocks = new BlockRegistry();
  const stone = blocks.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
  const wood = blocks.register({ name: 'wood', color: [0.6, 0.4, 0.2] });
  const world = new World(blocks);
  const chunk = new Chunk(0, 0, 0);
  world.addChunk(chunk);
  return { world, chunk, stone, wood };
}

const quadCount = (indices: Uint32Array) => indices.length / 6;

describe('meshChunk (greedy)', () => {
  it('emits 6 quads for a lone block', () => {
    const { world, chunk, stone } = setup();
    chunk.set(1, 1, 1, stone);
    const mesh = meshChunk(chunk, world);
    expect(quadCount(mesh.indices)).toBe(6);
    expect(mesh.vertices.length).toBe(6 * 4 * VERTEX_FLOATS);
  });

  it('merges a row of identical blocks into 6 quads', () => {
    const { world, chunk, stone } = setup();
    for (let x = 0; x < 10; x++) chunk.set(x, 0, 0, stone);
    expect(quadCount(meshChunk(chunk, world).indices)).toBe(6);
  });

  it('merges a flat floor into 6 quads', () => {
    const { world, chunk, stone } = setup();
    for (let z = 0; z < CHUNK_SIZE; z++) {
      for (let x = 0; x < CHUNK_SIZE; x++) chunk.set(x, 0, z, stone);
    }
    expect(quadCount(meshChunk(chunk, world).indices)).toBe(6);
  });

  it('does not merge different block types', () => {
    const { world, chunk, stone, wood } = setup();
    chunk.set(0, 0, 0, stone);
    chunk.set(1, 0, 0, wood);
    // 5 visible faces each; the faces where they touch are hidden.
    expect(quadCount(meshChunk(chunk, world).indices)).toBe(10);
  });

  it('culls faces against blocks in a neighbouring chunk', () => {
    const { world, chunk, stone } = setup();
    const neighbour = new Chunk(1, 0, 0);
    world.addChunk(neighbour);
    chunk.set(CHUNK_SIZE - 1, 0, 0, stone);
    neighbour.set(0, 0, 0, stone);
    expect(quadCount(meshChunk(chunk, world).indices)).toBe(5);
  });

  it('meshes a uniform solid chunk as its 6 outer faces', () => {
    const { world, chunk, stone } = setup();
    chunk.fill(stone);
    expect(quadCount(meshChunk(chunk, world).indices)).toBe(6);
  });

  it('emits nothing for an empty chunk', () => {
    const { world, chunk } = setup();
    expect(meshChunk(chunk, world).indices.length).toBe(0);
  });
});

import { describe, expect, it } from 'bun:test';
import { type Box, moveBox, moveCharacter } from '../src/physics/collision';
import { BlockRegistry } from '../src/world/BlockRegistry';
import { Chunk } from '../src/world/Chunk';
import { World } from '../src/world/World';

/** 10 cm voxels, a stone floor whose top is at y = 0 m, air above. */
function setup() {
  const blocks = new BlockRegistry();
  const stone = blocks.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
  const world = new World(blocks, { voxelSize: 0.1 });
  for (let cx = -1; cx <= 1; cx++) {
    for (let cy = -1; cy <= 1; cy++) {
      for (let cz = -1; cz <= 1; cz++) {
        const chunk = new Chunk(cx, cy, cz);
        if (cy < 0) chunk.fill(stone);
        world.addChunk(chunk);
      }
    }
  }
  return { world, stone };
}

/** A 0.6 × 1.8 m character with its feet at (x, y, z). */
function character(x: number, y: number, z: number): Box {
  return { min: [x - 0.3, y, z - 0.3], max: [x + 0.3, y + 1.8, z + 0.3] };
}

describe('collision', () => {
  it('lands on the floor', () => {
    const { world } = setup();
    const box = character(1, 0.5, 1);
    const result = moveBox(world, box, [0, -1, 0]);
    expect(result.grounded).toBe(true);
    expect(box.min[1]).toBeCloseTo(0, 3);
  });

  it('stops at walls without tunnelling through them', () => {
    const { world, stone } = setup();
    // A wall one voxel (10 cm) thick at x = 2.0 m.
    for (let y = 0; y < 25; y++) {
      for (let z = 0; z < 25; z++) world.setBlock(20, y, z, stone);
    }
    const box = character(1, 0, 1);
    const result = moveBox(world, box, [2, 0, 0]); // fast enough to skip the wall entirely
    expect(result.hitX).toBe(true);
    expect(box.max[0]).toBeCloseTo(2, 3);
  });

  it('steps up onto small ledges', () => {
    const { world, stone } = setup();
    // A 10 cm step at x = 2.0 m.
    for (let z = 0; z < 25; z++) world.setBlock(20, 0, z, stone);
    const box = character(1.6, 0, 1);
    moveCharacter(world, box, [0.6, -0.01, 0], { stepHeight: 0.35, grounded: true });
    expect(box.min[0]).toBeGreaterThan(1.8);
    expect(box.min[1]).toBeCloseTo(0.1, 3);
  });

  it('does not step up walls taller than the step height', () => {
    const { world, stone } = setup();
    for (let y = 0; y < 5; y++) {
      for (let z = 0; z < 25; z++) world.setBlock(20, y, z, stone);
    }
    const box = character(1.6, 0, 1);
    const result = moveCharacter(world, box, [0.6, -0.01, 0], {
      stepHeight: 0.35,
      grounded: true,
    });
    expect(result.hitX).toBe(true);
    expect(box.min[1]).toBeCloseTo(0, 3);
  });

  it('treats unloaded chunks as solid', () => {
    const world = new World(new BlockRegistry(), { voxelSize: 0.1 });
    const box = character(1, 5, 1);
    const result = moveBox(world, box, [0, -1, 0]);
    expect(result.grounded).toBe(true);
    expect(box.min[1]).toBeCloseTo(5, 3);
  });
});

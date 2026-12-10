import { describe, expect, it } from 'bun:test';
import { findDetachedGroups } from '../src/physics/connectivity';
import { VoxelBodies } from '../src/physics/VoxelBodies';
import { AIR, BlockRegistry } from '../src/world/BlockRegistry';
import { Chunk } from '../src/world/Chunk';
import { World } from '../src/world/World';

function setup() {
  const blocks = new BlockRegistry();
  const ground = blocks.register({ name: 'ground', color: [0.3, 0.6, 0.2] });
  const wood = blocks.register({ name: 'wood', color: [0.6, 0.4, 0.2] });
  const world = new World(blocks);
  // A 3×3×3 block of chunks so the test area (0..31) has loaded neighbours.
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) world.addChunk(new Chunk(x, y, z));
    }
  }
  for (let x = 0; x < 16; x++) {
    for (let z = 0; z < 16; z++) world.setBlock(x, 0, z, ground);
  }
  const isAnchor = (block: number) => block === ground;
  return { world, wood, ground, isAnchor };
}

/** A pillar at (5, 1..4, 5) with a beam on top reaching out to x = 9. */
function buildPillarAndBeam(world: World, wood: number) {
  for (let y = 1; y <= 4; y++) world.setBlock(5, y, 5, wood);
  for (let x = 5; x <= 9; x++) world.setBlock(x, 5, 5, wood);
}

describe('findDetachedGroups', () => {
  it('keeps structures that still reach the ground', () => {
    const { world, wood, isAnchor } = setup();
    buildPillarAndBeam(world, wood);
    world.setBlock(9, 5, 5, AIR); // trim the beam end: the rest still stands
    expect(findDetachedGroups(world, [[9, 5, 5]], { isAnchor })).toEqual([]);
  });

  it('finds the piece cut off from the ground', () => {
    const { world, wood, isAnchor } = setup();
    buildPillarAndBeam(world, wood);
    world.setBlock(5, 2, 5, AIR); // break the pillar
    const groups = findDetachedGroups(world, [[5, 2, 5]], { isAnchor });
    expect(groups).toHaveLength(1);
    // Pillar top (y 3..4) + beam (5 voxels).
    expect(groups[0].blocks.length).toBe(7);
    expect(groups[0].min).toEqual([5, 3, 5]);
    expect(groups[0].max).toEqual([9, 5, 5]);
  });

  it('treats groups over the size limit as supported', () => {
    const { world, wood, isAnchor } = setup();
    buildPillarAndBeam(world, wood);
    world.setBlock(5, 2, 5, AIR);
    expect(findDetachedGroups(world, [[5, 2, 5]], { isAnchor, maxVoxels: 3 })).toEqual([]);
  });
});

describe('VoxelBodies', () => {
  it('drops a detached group and settles it on the ground', () => {
    const { world, wood, isAnchor } = setup();
    buildPillarAndBeam(world, wood);
    world.setBlock(5, 2, 5, AIR);
    world.setBlock(5, 1, 5, AIR); // clear the stump so it falls all the way down
    const removed: [number, number, number][] = [
      [5, 2, 5],
      [5, 1, 5],
    ];
    const [group] = findDetachedGroups(world, removed, { isAnchor });

    const bodies = new VoxelBodies(world);
    const landed: number[] = [];
    bodies.events.on('landed', ({ speed }) => landed.push(speed));
    bodies.detach(group);
    expect(world.getBlock(9, 5, 5)).toBe(AIR); // removed while falling

    for (let i = 0; i < 120 && bodies.count > 0; i++) bodies.update(1 / 60);

    expect(bodies.count).toBe(0);
    expect(landed).toHaveLength(1);
    expect(landed[0]).toBeGreaterThan(0);
    // It fell 2 voxels: the pillar bottom now rests on the ground at y = 1.
    expect(world.getBlock(5, 1, 5)).toBe(wood);
    expect(world.getBlock(9, 3, 5)).toBe(wood);
    expect(world.getBlock(9, 5, 5)).toBe(AIR);
  });

  it('can drop cells instead of settling them (shattering)', () => {
    const { world, wood, isAnchor } = setup();
    world.setBlock(3, 4, 3, wood);
    world.setBlock(3, 5, 3, wood);
    const [group] = findDetachedGroups(world, [[3, 3, 3]], { isAnchor });
    const bodies = new VoxelBodies(world);
    bodies.events.on('landed', ({ body }) => bodies.settle(body, (_x, y) => y === 1));
    bodies.detach(group);
    for (let i = 0; i < 120 && bodies.count > 0; i++) bodies.update(1 / 60);
    expect(world.getBlock(3, 1, 3)).toBe(wood);
    expect(world.getBlock(3, 2, 3)).toBe(AIR);
  });
});

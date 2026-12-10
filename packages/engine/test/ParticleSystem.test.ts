import { describe, expect, it } from 'bun:test';
import { ParticleSystem } from '../src/particles/ParticleSystem';
import { BlockRegistry } from '../src/world/BlockRegistry';
import { Chunk } from '../src/world/Chunk';
import { World } from '../src/world/World';

const spawn = (system: ParticleSystem, life = 1, y = 1) =>
  system.spawn({
    position: [0.5, y, 0.5],
    velocity: [0, 0, 0],
    color: [1, 0, 0],
    size: 0.1,
    life,
  });

describe('ParticleSystem', () => {
  it('removes particles when their life runs out', () => {
    const system = new ParticleSystem(10);
    spawn(system, 0.5);
    spawn(system, 2);
    system.update(1);
    expect(system.count).toBe(1);
    expect(system.lives[0]).toBeCloseTo(1); // the survivor moved into slot 0
  });

  it('replaces the oldest particles when full', () => {
    const system = new ParticleSystem(2);
    spawn(system);
    spawn(system);
    spawn(system);
    expect(system.count).toBe(2);
  });

  it('falls and comes to rest on solid ground', () => {
    const blocks = new BlockRegistry();
    const stone = blocks.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
    const world = new World(blocks, { voxelSize: 0.1 });
    const ground = new Chunk(0, -1, 0);
    ground.fill(stone);
    world.addChunk(ground);
    world.addChunk(new Chunk(0, 0, 0));

    const system = new ParticleSystem(1);
    spawn(system, 10, 1);
    for (let i = 0; i < 300; i++) system.update(1 / 60, world);

    expect(system.positions[1]).toBeGreaterThanOrEqual(0);
    expect(system.positions[1]).toBeLessThan(0.1);
    expect(system.velocities[1]).toBe(0);
  });
});

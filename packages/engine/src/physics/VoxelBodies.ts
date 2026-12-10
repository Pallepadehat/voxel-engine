import { EventBus } from '../core/EventBus';
import { ModelInstance } from '../models/ModelInstance';
import { VoxelModel } from '../models/VoxelModel';
import { AIR, type BlockId } from '../world/BlockRegistry';
import type { World } from '../world/World';
import { isSolidVoxel } from './collision';
import type { DetachedGroup } from './connectivity';

/** A piece of the world that broke off and is falling. */
export interface VoxelBody {
  readonly id: number;
  /** Rendered copy of the voxels. Add it to a `ModelRenderer` (the `Engine` does this). */
  readonly instance: ModelInstance;
  /** Cell offsets from the body origin, as packed x, y, z triples. */
  readonly cells: Int32Array;
  /** Block id per cell. */
  readonly blocks: Uint16Array;
  /** Body origin in voxels. x and z stay whole; y moves while falling. */
  readonly origin: [x: number, y: number, z: number];
  /** Vertical speed, in meters per second. */
  velocity: number;
  /** Seconds since it broke off. */
  age: number;
}

export type VoxelBodyEvents = {
  spawned: VoxelBody;
  /**
   * Hit the ground. `speed` is in m/s. Listeners may call `settle` (e.g. with a filter that
   * shatters part of it) or `remove`; otherwise it settles whole.
   */
  landed: { body: VoxelBody; speed: number };
  removed: VoxelBody;
};

/** Return false to drop a cell instead of putting it back into the world. */
export type SettleFilter = (
  x: number,
  y: number,
  z: number,
  block: BlockId,
  index: number,
) => boolean;

/** Falling bodies below this height (meters) are removed. */
const KILL_HEIGHT = -200;
/** Visual tumble while falling, in radians per second and at most. */
const TUMBLE_SPEED = 0.35;
const TUMBLE_MAX = 0.18;

/**
 * Detached groups of voxels fall as bodies, then settle back into the grid where they land.
 *
 * Bodies fall straight down and collide voxel-exactly with the world (no rotation), so they
 * can always be written back cell for cell. A small visual tumble sells the motion.
 */
export class VoxelBodies {
  /** Meters per second². */
  gravity = -18;
  readonly events = new EventBus<VoxelBodyEvents>();

  private readonly world: World;
  private readonly bodies = new Set<VoxelBody>();
  private nextId = 1;
  private readonly tumble = new Map<VoxelBody, [pitch: number, roll: number]>();

  constructor(world: World) {
    this.world = world;
  }

  get count(): number {
    return this.bodies.size;
  }

  all(): Iterable<VoxelBody> {
    return this.bodies;
  }

  /** Removes the group's voxels from the world and turns them into a falling body. */
  detach(group: DetachedGroup): VoxelBody {
    const { world } = this;
    const [minX, minY, minZ] = group.min;
    const size: [number, number, number] = [
      group.max[0] - minX + 1,
      group.max[1] - minY + 1,
      group.max[2] - minZ + 1,
    ];
    const model = new VoxelModel({
      size,
      voxelSize: world.voxelSize,
      pivot: [size[0] / 2, size[1] / 2, size[2] / 2],
    });
    const palette = new Map<BlockId, number>();

    const count = group.blocks.length;
    const cells = new Int32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = group.voxels[i * 3] - minX;
      const y = group.voxels[i * 3 + 1] - minY;
      const z = group.voxels[i * 3 + 2] - minZ;
      cells[i * 3] = x;
      cells[i * 3 + 1] = y;
      cells[i * 3 + 2] = z;

      const block = group.blocks[i];
      let color = palette.get(block);
      if (color === undefined) {
        // Palettes hold 255 colors; past that, reuse the last one (rare, and only cosmetic).
        color =
          model.palette.length < 255
            ? model.color(world.blocks.get(block).color)
            : model.palette.length;
        palette.set(block, color);
      }
      model.set(x, y, z, color);
    }

    for (let i = 0; i < count; i++) {
      world.setBlock(group.voxels[i * 3], group.voxels[i * 3 + 1], group.voxels[i * 3 + 2], AIR);
    }

    const body: VoxelBody = {
      id: this.nextId++,
      instance: new ModelInstance(model, 'world'),
      cells,
      blocks: group.blocks.slice(),
      origin: [minX, minY, minZ],
      velocity: 0,
      age: 0,
    };
    this.tumble.set(body, [
      (Math.random() * 2 - 1) * TUMBLE_SPEED,
      (Math.random() * 2 - 1) * TUMBLE_SPEED,
    ]);
    this.place(body);
    this.bodies.add(body);
    this.events.emit('spawned', body);
    return body;
  }

  update(dt: number): void {
    const size = this.world.voxelSize;
    for (const body of this.bodies) {
      body.age += dt;
      body.velocity += this.gravity * dt;
      const current = body.origin[1];
      const next = current + (body.velocity * dt) / size;

      // Check every voxel layer the bottom passes through, so fast bodies can't tunnel.
      let landedAt: number | undefined;
      for (let level = Math.floor(current) - 1; level >= Math.floor(next); level--) {
        if (this.collides(body, level)) {
          landedAt = level + 1;
          break;
        }
      }

      if (landedAt === undefined) {
        body.origin[1] = next;
        if (next * size < KILL_HEIGHT) this.remove(body);
        else this.place(body);
        continue;
      }

      body.origin[1] = landedAt;
      const speed = -body.velocity;
      body.velocity = 0;
      this.place(body);
      this.events.emit('landed', { body, speed });
      if (this.bodies.has(body)) this.settle(body);
    }
  }

  /** Writes the body back into the world at its current spot (into empty voxels only). */
  settle(body: VoxelBody, keep?: SettleFilter): void {
    if (!this.bodies.has(body)) return;
    const { world } = this;
    const [ox, oyFloat, oz] = body.origin;
    const oy = Math.round(oyFloat);
    for (let i = 0; i < body.blocks.length; i++) {
      const x = ox + body.cells[i * 3];
      const y = oy + body.cells[i * 3 + 1];
      const z = oz + body.cells[i * 3 + 2];
      const block = body.blocks[i];
      if (keep && !keep(x, y, z, block, i)) continue;
      if (world.getBlock(x, y, z) === AIR) world.setBlock(x, y, z, block);
    }
    this.remove(body);
  }

  remove(body: VoxelBody): void {
    if (!this.bodies.delete(body)) return;
    this.tumble.delete(body);
    this.events.emit('removed', body);
  }

  /** Would the body overlap a solid voxel with its bottom at this voxel layer? */
  private collides(body: VoxelBody, level: number): boolean {
    const { world } = this;
    const [ox, , oz] = body.origin;
    const { cells } = body;
    for (let i = 0; i < cells.length; i += 3) {
      const x = ox + cells[i];
      const y = level + cells[i + 1];
      const z = oz + cells[i + 2];
      if (isSolidVoxel(world, x, y, z)) return true;
    }
    return false;
  }

  /** Moves the rendered instance to the body, with a little tumble while it falls. */
  private place(body: VoxelBody): void {
    const { instance } = body;
    const size = this.world.voxelSize;
    const [sx, sy, sz] = instance.model.size;
    instance.position[0] = (body.origin[0] + sx / 2) * size;
    instance.position[1] = (body.origin[1] + sy / 2) * size;
    instance.position[2] = (body.origin[2] + sz / 2) * size;
    const spin = this.tumble.get(body);
    const falling = body.velocity !== 0;
    const t = Math.min(body.age, TUMBLE_MAX / TUMBLE_SPEED);
    instance.pitch = falling && spin ? spin[0] * t : 0;
    instance.roll = falling && spin ? spin[1] * t : 0;
  }
}

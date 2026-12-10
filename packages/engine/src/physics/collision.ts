import { toChunkCoord, toLocalCoord } from '../world/coords';
import type { Vec3 } from '../world/raycast';
import type { World } from '../world/World';

/** Axis-aligned box in meters. The move functions mutate it in place. */
export interface Box {
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface MoveResult {
  hitX: boolean;
  hitY: boolean;
  hitZ: boolean;
  /** Blocked while moving down, i.e. standing on something. */
  grounded: boolean;
}

export interface CharacterMoveOptions {
  /** Max ledge height (meters) climbed automatically while walking. 0 disables stepping. */
  stepHeight: number;
  /** Stepping only happens while standing on the ground. */
  grounded: boolean;
}

/** Gap kept between a box and the voxel it touches, so it never counts as overlapping. */
const SKIN = 1e-4;

/**
 * Is the voxel solid? Unloaded chunks count as solid, so nothing falls out of
 * the world while the area around it is still streaming in.
 */
export function isSolidVoxel(world: World, x: number, y: number, z: number): boolean {
  const chunk = world.getChunk(toChunkCoord(x), toChunkCoord(y), toChunkCoord(z));
  if (!chunk) return true;
  return world.blocks.isSolid(chunk.get(toLocalCoord(x), toLocalCoord(y), toLocalCoord(z)));
}

/**
 * Moves the box along one axis, stopping just before the first solid voxel in its path.
 * Checks every voxel layer the box sweeps through, so fast boxes can't tunnel through
 * thin walls. Returns the distance actually moved.
 */
export function sweepAxis(world: World, box: Box, axis: 0 | 1 | 2, delta: number): number {
  if (delta === 0) return 0;

  const size = world.voxelSize;
  const u = (axis + 1) % 3;
  const v = (axis + 2) % 3;
  // Voxels the box covers on the two other axes.
  const u0 = Math.floor(box.min[u] / size);
  const u1 = Math.ceil(box.max[u] / size) - 1;
  const v0 = Math.floor(box.min[v] / size);
  const v1 = Math.ceil(box.max[v] / size) - 1;

  const p: Vec3 = [0, 0, 0];
  const layerIsSolid = (layer: number): boolean => {
    p[axis] = layer;
    for (let a = u0; a <= u1; a++) {
      for (let b = v0; b <= v1; b++) {
        p[u] = a;
        p[v] = b;
        if (isSolidVoxel(world, p[0], p[1], p[2])) return true;
      }
    }
    return false;
  };

  let moved = delta;
  if (delta > 0) {
    const from = Math.ceil(box.max[axis] / size);
    const to = Math.ceil((box.max[axis] + delta) / size) - 1;
    for (let layer = from; layer <= to; layer++) {
      if (layerIsSolid(layer)) {
        moved = Math.max(0, layer * size - SKIN - box.max[axis]);
        break;
      }
    }
  } else {
    const from = Math.floor(box.min[axis] / size) - 1;
    const to = Math.floor((box.min[axis] + delta) / size);
    for (let layer = from; layer >= to; layer--) {
      if (layerIsSolid(layer)) {
        moved = Math.min(0, (layer + 1) * size + SKIN - box.min[axis]);
        break;
      }
    }
  }

  box.min[axis] += moved;
  box.max[axis] += moved;
  return moved;
}

/** Moves a box through the world, sliding along whatever it hits. Order: y, x, z. */
export function moveBox(world: World, box: Box, delta: ArrayLike<number>): MoveResult {
  const dy = sweepAxis(world, box, 1, delta[1]);
  const dx = sweepAxis(world, box, 0, delta[0]);
  const dz = sweepAxis(world, box, 2, delta[2]);
  const hitY = blocked(dy, delta[1]);
  return {
    hitX: blocked(dx, delta[0]),
    hitY,
    hitZ: blocked(dz, delta[2]),
    grounded: hitY && delta[1] < 0,
  };
}

/**
 * Like `moveBox`, but for walking characters: when a ledge blocks horizontal movement
 * while grounded, it tries stepping up onto it. Essential with small voxels, where every
 * bump in the ground or piece of rubble would otherwise stop you.
 */
export function moveCharacter(
  world: World,
  box: Box,
  delta: ArrayLike<number>,
  options: CharacterMoveOptions,
): MoveResult {
  const start = copyBox(box);

  // 1. Walk horizontally at the current height.
  const dx = sweepAxis(world, box, 0, delta[0]);
  const dz = sweepAxis(world, box, 2, delta[2]);
  let hitX = blocked(dx, delta[0]);
  let hitZ = blocked(dz, delta[2]);

  // 2. Blocked on the ground? Try again from higher up, then settle back down.
  if ((hitX || hitZ) && options.grounded && options.stepHeight > 0) {
    const walked = copyBox(box);
    setBox(box, start);
    const up = sweepAxis(world, box, 1, options.stepHeight);
    const sx = sweepAxis(world, box, 0, delta[0]);
    const sz = sweepAxis(world, box, 2, delta[2]);
    sweepAxis(world, box, 1, -up);

    if (sx * sx + sz * sz > dx * dx + dz * dz + 1e-12) {
      hitX = blocked(sx, delta[0]);
      hitZ = blocked(sz, delta[2]);
    } else {
      setBox(box, walked); // stepping didn't help
    }
  }

  // 3. Vertical: gravity and jumping.
  const dy = sweepAxis(world, box, 1, delta[1]);
  const hitY = blocked(dy, delta[1]);
  return { hitX, hitY, hitZ, grounded: hitY && delta[1] < 0 };
}

const blocked = (moved: number, wanted: number): boolean => Math.abs(moved - wanted) > 1e-9;

function copyBox(box: Box): Box {
  return { min: [...box.min], max: [...box.max] };
}

function setBox(box: Box, from: Box): void {
  for (let i = 0; i < 3; i++) {
    box.min[i] = from.min[i];
    box.max[i] = from.max[i];
  }
}

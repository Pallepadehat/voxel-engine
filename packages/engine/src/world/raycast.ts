import { AIR, type BlockId } from './BlockRegistry';
import type { World } from './World';

export type Vec3 = [number, number, number];

export interface RaycastHit {
  /** Integer voxel coordinates of the block that was hit. */
  readonly voxel: Vec3;
  /**
   * Normal of the face that was hit, pointing back toward the ray origin.
   * All zeros if the ray started inside a block.
   */
  readonly normal: Vec3;
  /** Distance from the origin to where the ray entered the block, in meters. */
  readonly distance: number;
  readonly block: BlockId;
}

/**
 * Walks the voxel grid along a ray and returns the first matching block
 * (Amanatides & Woo, "A Fast Voxel Traversal Algorithm"). Visits every voxel the ray
 * touches, in order, so it never skips thin walls.
 *
 * @param origin Start point, in meters.
 * @param direction Ray direction. Doesn't need to be normalized.
 * @param maxDistance In meters.
 * @param hits Which blocks stop the ray. Default: solid blocks.
 */
export function raycast(
  world: World,
  origin: ArrayLike<number>,
  direction: ArrayLike<number>,
  maxDistance: number,
  hits: (id: BlockId) => boolean = (id) => world.blocks.isSolid(id),
): RaycastHit | null {
  const length = Math.hypot(direction[0], direction[1], direction[2]);
  if (length === 0) return null;

  // Work in voxel units: one voxel = 1.
  const size = world.voxelSize;
  const ox = origin[0] / size;
  const oy = origin[1] / size;
  const oz = origin[2] / size;
  const dx = direction[0] / length;
  const dy = direction[1] / length;
  const dz = direction[2] / length;

  let x = Math.floor(ox);
  let y = Math.floor(oy);
  let z = Math.floor(oz);
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const stepZ = Math.sign(dz);

  // How far along the ray (in voxels) to cross one whole voxel on each axis…
  const deltaX = stepX !== 0 ? Math.abs(1 / dx) : Number.POSITIVE_INFINITY;
  const deltaY = stepY !== 0 ? Math.abs(1 / dy) : Number.POSITIVE_INFINITY;
  const deltaZ = stepZ !== 0 ? Math.abs(1 / dz) : Number.POSITIVE_INFINITY;
  // …and to reach the next voxel boundary on each axis.
  let nextX = boundaryDistance(ox, x, dx);
  let nextY = boundaryDistance(oy, y, dy);
  let nextZ = boundaryDistance(oz, z, dz);

  const maxT = maxDistance / size;
  let t = 0;
  let normal: Vec3 = [0, 0, 0];

  while (t <= maxT) {
    const id = world.getBlock(x, y, z);
    if (id !== AIR && hits(id)) {
      return { voxel: [x, y, z], normal, distance: t * size, block: id };
    }

    // Step into whichever neighbouring voxel the ray reaches first.
    if (nextX < nextY && nextX < nextZ) {
      x += stepX;
      t = nextX;
      nextX += deltaX;
      normal = [-stepX, 0, 0];
    } else if (nextY < nextZ) {
      y += stepY;
      t = nextY;
      nextY += deltaY;
      normal = [0, -stepY, 0];
    } else {
      z += stepZ;
      t = nextZ;
      nextZ += deltaZ;
      normal = [0, 0, -stepZ];
    }
  }

  return null;
}

function boundaryDistance(origin: number, cell: number, direction: number): number {
  if (direction > 0) return (cell + 1 - origin) / direction;
  if (direction < 0) return (origin - cell) / -direction;
  return Number.POSITIVE_INFINITY;
}

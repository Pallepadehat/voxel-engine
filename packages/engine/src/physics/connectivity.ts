import type { BlockId } from '../world/BlockRegistry';
import { toChunkCoord, toLocalCoord } from '../world/coords';
import type { World } from '../world/World';

/** A connected set of solid voxels that nothing holds up anymore. */
export interface DetachedGroup {
  /** Voxel coordinates as packed x, y, z triples. */
  readonly voxels: Int32Array;
  /** Block id of each voxel, in the same order. */
  readonly blocks: Uint16Array;
  /** Bounding box in voxels, inclusive. */
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

export interface SupportOptions {
  /**
   * Voxels that hold up everything attached to them, e.g. the ground.
   * Anything connected to an anchor (through solid voxels, face to face) stays put.
   */
  isAnchor(block: BlockId, x: number, y: number, z: number): boolean;
  /**
   * Bigger structures are assumed supported without searching further, to bound the work.
   * Default: 30000.
   */
  maxVoxels?: number;
}

/** Search range around the first seed, in voxels, in each direction. */
const RANGE = 1024;
const SPAN = RANGE * 2;

// Neighbour offsets. Down comes last so it's explored first (the stack is LIFO): most
// structures stand on the ground, so heading down finds an anchor fastest.
const OFFSETS = [
  [0, 1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, -1, 0],
] as const;

/**
 * After voxels are removed, finds the pieces that lost all support.
 *
 * Flood-fills from the solid neighbours of each removed voxel. A fill that reaches an anchor
 * (or an unloaded chunk, or gets too big) is supported; one that runs out of voxels first is
 * a detached group, ready to fall.
 *
 * `removed`: voxel coordinates that just became empty, as [x, y, z] triples.
 */
export function findDetachedGroups(
  world: World,
  removed: Iterable<readonly [number, number, number]>,
  options: SupportOptions,
): DetachedGroup[] {
  const maxVoxels = options.maxVoxels ?? 30000;
  const { blocks } = world;
  const groups: DetachedGroup[] = [];
  /** Voxels already known to be supported, or already part of a found group. */
  const settled = new Set<number>();
  let origin: readonly [number, number, number] | undefined;

  const keyOf = (x: number, y: number, z: number): number => {
    const o = origin as readonly [number, number, number];
    const dx = x - o[0] + RANGE;
    const dy = y - o[1] + RANGE;
    const dz = z - o[2] + RANGE;
    if (dx < 0 || dy < 0 || dz < 0 || dx >= SPAN || dy >= SPAN || dz >= SPAN) return -1;
    return dx + dy * SPAN + dz * SPAN * SPAN;
  };

  const blockAt = (x: number, y: number, z: number): BlockId | undefined => {
    const chunk = world.getChunk(toChunkCoord(x), toChunkCoord(y), toChunkCoord(z));
    return chunk?.get(toLocalCoord(x), toLocalCoord(y), toLocalCoord(z));
  };

  for (const [rx, ry, rz] of removed) {
    origin ??= [rx, ry, rz];
    for (const [ox, oy, oz] of OFFSETS) {
      const sx = rx + ox;
      const sy = ry + oy;
      const sz = rz + oz;
      const startKey = keyOf(sx, sy, sz);
      if (startKey < 0 || settled.has(startKey)) continue;
      const startBlock = blockAt(sx, sy, sz);
      if (startBlock === undefined || !blocks.isSolid(startBlock)) continue;

      // Depth-first fill of this piece.
      const visited = new Set<number>([startKey]);
      const coords: number[] = [];
      const ids: number[] = [];
      const stack: number[] = [sx, sy, sz];
      let anchored = false;

      while (stack.length > 0) {
        const z = stack.pop() as number;
        const y = stack.pop() as number;
        const x = stack.pop() as number;
        const id = blockAt(x, y, z);
        if (id === undefined || options.isAnchor(id, x, y, z)) {
          anchored = true;
          break;
        }
        coords.push(x, y, z);
        ids.push(id);
        if (coords.length / 3 > maxVoxels) {
          anchored = true;
          break;
        }

        for (const [dx, dy, dz] of OFFSETS) {
          const nx = x + dx;
          const ny = y + dy;
          const nz = z + dz;
          const key = keyOf(nx, ny, nz);
          if (key < 0) {
            anchored = true; // ran out of search range: treat as supported
            break;
          }
          if (visited.has(key)) continue;
          if (settled.has(key)) {
            anchored = true; // touches something already known to be supported
            break;
          }
          const neighbour = blockAt(nx, ny, nz);
          if (neighbour === undefined) {
            anchored = true; // unloaded: assume it holds
            break;
          }
          if (!blocks.isSolid(neighbour)) continue;
          visited.add(key);
          stack.push(nx, ny, nz);
        }
        if (anchored) break;
      }

      for (const key of visited) settled.add(key);
      if (anchored) continue;

      const min: [number, number, number] = [Infinity, Infinity, Infinity];
      const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < coords.length; i += 3) {
        for (let a = 0; a < 3; a++) {
          min[a] = Math.min(min[a], coords[i + a]);
          max[a] = Math.max(max[a], coords[i + a]);
        }
      }
      groups.push({ voxels: new Int32Array(coords), blocks: new Uint16Array(ids), min, max });
    }
  }

  return groups;
}

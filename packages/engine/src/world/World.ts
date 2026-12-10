import { EventBus } from '../core/EventBus';
import { AIR, type BlockId, type BlockRegistry } from './BlockRegistry';
import type { Chunk } from './Chunk';
import { CHUNK_MASK, type ChunkKey, chunkKey, toChunkCoord, toLocalCoord } from './coords';

export type WorldEvents = {
  chunkAdded: Chunk;
  chunkRemoved: Chunk;
  blockChanged: { x: number; y: number; z: number; id: BlockId };
};

const NEIGHBOURS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

export interface WorldOptions {
  /** Edge length of one voxel, in meters. Default: 1 */
  voxelSize?: number;
}

/**
 * All loaded chunks, addressable by integer voxel coordinates.
 *
 * Units: voxel coordinates are integers; positions of cameras, players etc. are in meters.
 * `voxelSize` converts between the two.
 */
export class World {
  readonly blocks: BlockRegistry;
  readonly voxelSize: number;
  readonly events = new EventBus<WorldEvents>();
  private readonly chunkMap = new Map<ChunkKey, Chunk>();

  constructor(blocks: BlockRegistry, options: WorldOptions = {}) {
    this.blocks = blocks;
    this.voxelSize = options.voxelSize ?? 1;
  }

  /** Meters → voxel coordinate containing that point. */
  toVoxel(meters: number): number {
    // The epsilon stops float error from flooring 0.3 / 0.1 = 2.9999… down to 2.
    return Math.floor(meters / this.voxelSize + 1e-6);
  }

  /** True when all 6 face-neighbours of a chunk are loaded. */
  hasAllNeighbours(chunk: Chunk): boolean {
    for (const [dx, dy, dz] of NEIGHBOURS) {
      if (!this.hasChunk(chunk.cx + dx, chunk.cy + dy, chunk.cz + dz)) return false;
    }
    return true;
  }

  get chunkCount(): number {
    return this.chunkMap.size;
  }

  chunks(): Iterable<Chunk> {
    return this.chunkMap.values();
  }

  getChunk(cx: number, cy: number, cz: number): Chunk | undefined {
    return this.chunkMap.get(chunkKey(cx, cy, cz));
  }

  getChunkByKey(key: ChunkKey): Chunk | undefined {
    return this.chunkMap.get(key);
  }

  hasChunk(cx: number, cy: number, cz: number): boolean {
    return this.chunkMap.has(chunkKey(cx, cy, cz));
  }

  addChunk(chunk: Chunk): void {
    if (this.chunkMap.has(chunk.key)) throw new Error(`Chunk ${chunk.key} already exists`);
    this.chunkMap.set(chunk.key, chunk);
    // Neighbours drew faces against "nothing" at the shared border, so they must remesh.
    for (const [dx, dy, dz] of NEIGHBOURS) {
      this.markDirty(chunk.cx + dx, chunk.cy + dy, chunk.cz + dz);
    }
    this.events.emit('chunkAdded', chunk);
  }

  removeChunk(chunk: Chunk): void {
    if (!this.chunkMap.delete(chunk.key)) return;
    this.events.emit('chunkRemoved', chunk);
  }

  /** Block at world coordinates (integers). Unloaded space reads as air. */
  getBlock(x: number, y: number, z: number): BlockId {
    const chunk = this.getChunk(toChunkCoord(x), toChunkCoord(y), toChunkCoord(z));
    return chunk ? chunk.get(toLocalCoord(x), toLocalCoord(y), toLocalCoord(z)) : AIR;
  }

  /** Sets a block at world coordinates. Returns false if its chunk isn't loaded. */
  setBlock(x: number, y: number, z: number, id: BlockId): boolean {
    const cx = toChunkCoord(x);
    const cy = toChunkCoord(y);
    const cz = toChunkCoord(z);
    const chunk = this.getChunk(cx, cy, cz);
    if (!chunk) return false;

    const lx = toLocalCoord(x);
    const ly = toLocalCoord(y);
    const lz = toLocalCoord(z);
    chunk.set(lx, ly, lz, id);

    // A block on a chunk edge shares faces with the neighbouring chunk.
    if (lx === 0) this.markDirty(cx - 1, cy, cz);
    else if (lx === CHUNK_MASK) this.markDirty(cx + 1, cy, cz);
    if (ly === 0) this.markDirty(cx, cy - 1, cz);
    else if (ly === CHUNK_MASK) this.markDirty(cx, cy + 1, cz);
    if (lz === 0) this.markDirty(cx, cy, cz - 1);
    else if (lz === CHUNK_MASK) this.markDirty(cx, cy, cz + 1);

    this.events.emit('blockChanged', { x, y, z, id });
    return true;
  }

  private markDirty(cx: number, cy: number, cz: number): void {
    const chunk = this.getChunk(cx, cy, cz);
    if (chunk) chunk.dirty = true;
  }
}

import { AIR, type BlockId } from './BlockRegistry';
import { CHUNK_SIZE, CHUNK_VOLUME, type ChunkKey, chunkKey } from './coords';

/**
 * A cube of CHUNK_SIZE³ voxels.
 *
 * Chunks that are a single block type (all air, or solid underground) don't allocate
 * their 64 KB array. With small voxels most chunks are like that, so this saves a lot of memory.
 */
export class Chunk {
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly key: ChunkKey;

  /** True when blocks changed and the mesh must be rebuilt. */
  dirty = true;

  /** Block ids laid out x → y → z, or null while the chunk is uniform. */
  private data: Uint16Array | null = null;
  private uniformId: BlockId = AIR;

  constructor(cx: number, cy: number, cz: number) {
    this.cx = cx;
    this.cy = cy;
    this.cz = cz;
    this.key = chunkKey(cx, cy, cz);
  }

  static index(x: number, y: number, z: number): number {
    return x + CHUNK_SIZE * (y + CHUNK_SIZE * z);
  }

  /** The block filling the whole chunk, or undefined if it contains mixed blocks. */
  get uniformBlock(): BlockId | undefined {
    return this.data === null ? this.uniformId : undefined;
  }

  get(x: number, y: number, z: number): BlockId {
    return this.data === null ? this.uniformId : this.data[Chunk.index(x, y, z)];
  }

  set(x: number, y: number, z: number, id: BlockId): void {
    if (this.data === null) {
      if (id === this.uniformId) return;
      this.data = new Uint16Array(CHUNK_VOLUME).fill(this.uniformId);
    }
    this.data[Chunk.index(x, y, z)] = id;
    this.dirty = true;
  }

  /** Sets every block to `id` and frees the block array. */
  fill(id: BlockId): void {
    this.data = null;
    this.uniformId = id;
    this.dirty = true;
  }
}

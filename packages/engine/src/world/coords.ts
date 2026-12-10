/** Edge length of a cubic chunk, in blocks. Must be a power of two. */
export const CHUNK_SIZE = 32;
export const CHUNK_SHIFT = Math.log2(CHUNK_SIZE);
export const CHUNK_MASK = CHUNK_SIZE - 1;
export const CHUNK_VOLUME = CHUNK_SIZE ** 3;

export type ChunkKey = string;

/** Unique string key for a chunk, used for Map lookups. */
export const chunkKey = (cx: number, cy: number, cz: number): ChunkKey => `${cx},${cy},${cz}`;

/** World block coordinate → chunk coordinate. Expects an integer; works for negatives. */
export const toChunkCoord = (v: number): number => v >> CHUNK_SHIFT;

/** World block coordinate → coordinate inside its chunk (0..CHUNK_SIZE-1). */
export const toLocalCoord = (v: number): number => v & CHUNK_MASK;

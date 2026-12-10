import type { Chunk } from '../world/Chunk';

/** Fills a freshly created chunk with blocks. Implement this to make your own worlds. */
export interface WorldGenerator {
  generate(chunk: Chunk): void;
}

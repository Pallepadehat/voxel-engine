import { describe, expect, it } from 'bun:test';
import { CHUNK_SIZE, toChunkCoord, toLocalCoord } from '../src/world/coords';

describe('coords', () => {
  it('maps positive coordinates', () => {
    expect(toChunkCoord(0)).toBe(0);
    expect(toChunkCoord(CHUNK_SIZE + 3)).toBe(1);
    expect(toLocalCoord(CHUNK_SIZE + 3)).toBe(3);
  });

  it('maps negative coordinates', () => {
    expect(toChunkCoord(-1)).toBe(-1);
    expect(toLocalCoord(-1)).toBe(CHUNK_SIZE - 1);
    expect(toChunkCoord(-CHUNK_SIZE)).toBe(-1);
    expect(toChunkCoord(-CHUNK_SIZE - 1)).toBe(-2);
  });
});

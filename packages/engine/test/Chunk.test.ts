import { describe, expect, it } from 'bun:test';
import { AIR } from '../src/world/BlockRegistry';
import { Chunk } from '../src/world/Chunk';
import { CHUNK_SIZE, CHUNK_VOLUME } from '../src/world/coords';

describe('Chunk', () => {
  it('starts as uniform air', () => {
    const chunk = new Chunk(0, 0, 0);
    expect(chunk.get(5, 5, 5)).toBe(AIR);
    expect(chunk.uniformBlock).toBe(AIR);
  });

  it('stores and reads back blocks', () => {
    const chunk = new Chunk(0, 0, 0);
    chunk.set(1, 2, 3, 7);
    expect(chunk.get(1, 2, 3)).toBe(7);
    expect(chunk.get(3, 2, 1)).toBe(AIR);
    expect(chunk.uniformBlock).toBeUndefined();
  });

  it('fills every block and becomes uniform again', () => {
    const chunk = new Chunk(0, 0, 0);
    chunk.set(1, 1, 1, 3);
    chunk.fill(7);
    expect(chunk.uniformBlock).toBe(7);
    expect(chunk.get(CHUNK_SIZE - 1, 0, 9)).toBe(7);
  });

  it('keeps the fill value when a uniform chunk is edited', () => {
    const chunk = new Chunk(0, 0, 0);
    chunk.fill(7);
    chunk.set(0, 0, 0, AIR);
    expect(chunk.get(0, 0, 0)).toBe(AIR);
    expect(chunk.get(1, 0, 0)).toBe(7);
  });

  it('marks itself dirty on change', () => {
    const chunk = new Chunk(0, 0, 0);
    chunk.dirty = false;
    chunk.set(0, 0, 0, 1);
    expect(chunk.dirty).toBe(true);
  });

  it('maps the corners to the ends of the array', () => {
    const max = CHUNK_SIZE - 1;
    expect(Chunk.index(0, 0, 0)).toBe(0);
    expect(Chunk.index(max, max, max)).toBe(CHUNK_VOLUME - 1);
  });
});

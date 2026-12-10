import { describe, expect, it } from 'bun:test';
import { AIR, BlockRegistry } from '../src/world/BlockRegistry';

describe('BlockRegistry', () => {
  it('registers air as id 0', () => {
    const registry = new BlockRegistry();
    expect(registry.get(AIR).name).toBe('air');
  });

  it('hands out sequential ids', () => {
    const registry = new BlockRegistry();
    const stone = registry.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
    const dirt = registry.register({ name: 'dirt', color: [0.4, 0.3, 0.2] });
    expect(stone).toBe(1);
    expect(dirt).toBe(2);
    expect(registry.getByName('dirt').id).toBe(dirt);
  });

  it('rejects duplicate names', () => {
    const registry = new BlockRegistry();
    registry.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
    expect(() => registry.register({ name: 'stone', color: [1, 1, 1] })).toThrow();
  });

  it('knows which blocks are opaque', () => {
    const registry = new BlockRegistry();
    const stone = registry.register({ name: 'stone', color: [0.5, 0.5, 0.5] });
    const glass = registry.register({ name: 'glass', color: [1, 1, 1], transparent: true });
    expect(registry.isOpaque(AIR)).toBe(false);
    expect(registry.isOpaque(stone)).toBe(true);
    expect(registry.isOpaque(glass)).toBe(false);
  });
});

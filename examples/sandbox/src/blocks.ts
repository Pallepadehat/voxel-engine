import type { BlockRegistry } from '@voxel/engine';

export function registerBlocks(registry: BlockRegistry) {
  return {
    stone: registry.register({ name: 'stone', color: [0.47, 0.47, 0.5] }),
    dirt: registry.register({ name: 'dirt', color: [0.45, 0.32, 0.2] }),
    grass: registry.register({ name: 'grass', color: [0.36, 0.62, 0.26] }),
    sand: registry.register({ name: 'sand', color: [0.86, 0.8, 0.56] }),
    water: registry.register({
      name: 'water',
      color: [0.2, 0.42, 0.75],
      solid: false,
      transparent: true,
    }),
  };
}

export type GameBlocks = ReturnType<typeof registerBlocks>;

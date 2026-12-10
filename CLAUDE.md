# voxel-engine

Bun-workspaces monorepo: `packages/engine` (`@voxel/engine`, the reusable library) and `examples/*` (games built on it).

- Tooling: Bun (install, test, bundle, dev server), TypeScript 7 for type-checking only, Biome for lint and format.
- `@voxel/engine` resolves to `packages/engine/src` through `paths` in `tsconfig.base.json`, so there's no build step in dev. `exports` points to `dist/` for publishing.
- Engine `src/` is browser-only (`types: []`). Bun types are only available in `packages/engine/test` (its own tsconfig).
- Dependency direction: core → render → meshing/particles → world, physics → world/models, and render/meshing → models. `world/`, `physics/`, `particles/`, `models/` and `meshing/` must never import DOM/WebGL code.
- No game-specific logic in the engine. Games extend it with `BlockRegistry`, `WorldGenerator` and `System`.
- Before finishing: `bun run lint && bun run typecheck && bun test`.
- Units: voxel coordinates are integers; every other position, speed and distance in the public API is in meters. `World.voxelSize` converts (`world.toVoxel(m)`). The target game uses 0.1 m voxels.
- Performance at small voxel sizes depends on: uniform chunks not allocating (`Chunk.fill`), greedy meshing, and time-budgeted streaming and meshing. Keep these when changing world, meshing or render code.
- `games/*` is git-ignored (private games; each can be its own nested git repo). Games are standalone projects, NOT workspace packages (so they never appear in bun.lock). They import `@voxel/engine` from source through tsconfig `paths`. Run their scripts from inside the game folder.

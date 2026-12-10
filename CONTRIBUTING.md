# Contributing

Thanks for wanting to help! 🧱 Bug reports, ideas, docs and code are all welcome.

## Before you start

- **Bugs and small fixes:** open a pull request directly.
- **New features or bigger changes:** please [open an issue](https://github.com/Pallepadehat/voxel-engine/issues/new/choose) first, so we can agree on the approach before you spend time on it.

## Setup

You need [Bun](https://bun.sh) 1.2 or newer.

```bash
git clone https://github.com/Pallepadehat/voxel-engine.git
cd voxel-engine
bun install
bun run dev    # sandbox at http://localhost:3000
```

The sandbox imports the engine straight from `packages/engine/src`, so engine changes reload instantly with no build step.

## Before opening a pull request

```bash
bun run format      # auto-fix formatting and lint
bun run lint
bun run typecheck
bun test
```

CI runs the same checks. Pull requests must pass them.

## Guidelines

### Architecture

- **Dependencies point one way:** `core → render → meshing → world`. Code in `world/` must never import DOM or WebGL code.
- **The engine stays generic.** No game-specific logic in `packages/engine`. If a feature only makes sense for one game, it belongs in that game. Games extend the engine with `BlockRegistry`, `WorldGenerator` and `System`.
- **Public API = `packages/engine/src/index.ts`.** Export anything games should use from there.

### Units

Voxel coordinates are integers. Every other position, speed and distance in the public API is in **meters**.

### Performance

The engine targets small voxels, so the hot paths matter:

- Don't allocate per voxel. Reuse buffers in loops.
- Keep uniform chunks uniform (`Chunk.fill`) where possible.
- Long work (generation, meshing) must respect the per-frame time budgets.

### Code style

- TypeScript `strict`. Use `import type` for type-only imports (enforced by `verbatimModuleSyntax`).
- Biome handles formatting. Don't argue with it 🙂
- File names: `PascalCase.ts` for files exporting a class, `camelCase.ts` otherwise.
- Write JSDoc for public APIs, and comments that explain **why**, not what.

### Tests

Add or update tests in `packages/engine/test` for any logic change. World, chunk and meshing code is pure and easy to test. Please keep it that way.

### Commits

Write clear commit messages in the imperative mood, for example `Add voxel raycasting` or `Fix chunk seams at negative coordinates`.

## Reporting bugs

Use the [bug report template](https://github.com/Pallepadehat/voxel-engine/issues/new?template=bug_report.yml). Include your browser, OS and steps to reproduce. A screenshot or console output helps a lot.

## Security

Please don't report security issues publicly. See [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).

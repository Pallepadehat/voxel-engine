# voxel-engine

A small, modular voxel engine for the web, written in TypeScript and WebGL2.

> 🚧 Early development. The API will change.

## Packages

| Path                                   | Description                                 |
| -------------------------------------- | ------------------------------------------- |
| [`packages/engine`](packages/engine)   | `@voxel/engine`: the reusable engine        |
| [`examples/sandbox`](examples/sandbox) | A creative-mode sandbox built on the engine |

## Getting started

Requires [Bun](https://bun.sh) ≥ 1.2.

```bash
bun install
bun run dev        # start the sandbox with hot reload
```

## Scripts

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `bun run dev`       | Runs the sandbox example                     |
| `bun test`          | Runs the engine's unit tests                 |
| `bun run typecheck` | Type-checks every package                    |
| `bun run lint`      | Lints and checks formatting with Biome       |
| `bun run format`    | Auto-fixes lint and formatting               |
| `bun run build`     | Builds the engine (`dist/`) and the examples |

## Architecture

```
core → render → meshing → world
```

- **world**: blocks, chunks and the world. Pure data with no DOM or GPU, so it's fully unit-testable.
- **meshing**: turns chunks into triangle meshes.
- **render**: WebGL2 renderer, camera and shaders.
- **core**: `Engine`, the fixed-timestep loop, events and the `System` plugin interface.

Games plug in through three extension points: a `BlockRegistry`, a `WorldGenerator`, and `System`s.

## License

[MIT](LICENSE)

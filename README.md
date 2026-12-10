<div align="center">

# voxel-engine

**A small, modular voxel engine for the web, written in TypeScript and WebGL2.**

Built for small voxels and big destruction.

[![CI](https://github.com/Pallepadehat/voxel-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/Pallepadehat/voxel-engine/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/runtime-Bun-f9f1e1?logo=bun&logoColor=black)

</div>

> [!WARNING]
> **Early development.** The API changes often and nothing is published to npm yet.
> Star or watch the repo to follow along.

## Features

- **Small voxels, big worlds.** Voxel size is configurable (e.g. 10 cm). Everything else uses meters.
- **Greedy meshing.** Neighbouring faces merge into large quads, so a flat floor of 1,024 faces becomes 1 quad.
- **Memory-friendly chunks.** Chunks that are all air or all one block don't allocate storage.
- **Infinite streaming.** Chunks load and unload around the camera, nearest first, within a per-frame time budget.
- **Raw WebGL2.** No three.js, no magic. One draw call per chunk and readable shaders.
- **Good-looking by default.** Sun with soft shadow-mapped shadows, per-vertex ambient occlusion, a procedural sky with clouds, and filmic tone mapping. Tweak it all through `renderer.lighting`.
- **Structural collapse.** `findDetachedGroups` finds pieces that lost their support; `engine.bodies` drops them and settles them back into the grid.
- **Built to be extended.** Games plug in through three small interfaces and never touch engine internals.
- **Gameplay building blocks.** Voxel raycasting, swept collision with step-up, physical debris particles (including glowing fire and rising smoke), and voxel models for props and held items.
- **Tested.** World, chunk and meshing logic has no DOM or GPU dependency and runs under `bun test`.

## Quick start

You need [Bun](https://bun.sh) 1.2 or newer and a browser with WebGL2.

```bash
git clone https://github.com/Pallepadehat/voxel-engine.git
cd voxel-engine
bun install
bun run dev
```

Open the URL it prints and **click the canvas** to look around.

| Key                                                 | Action            |
| --------------------------------------------------- | ----------------- |
| Mouse                                               | Look              |
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Fly               |
| <kbd>Space</kbd> / <kbd>C</kbd>                     | Up / down         |
| <kbd>Shift</kbd>                                    | Fly faster        |
| <kbd>Esc</kbd>                                      | Release the mouse |

## Using the engine

A game is three things: **blocks**, a **world generator**, and **systems**.

```ts
import { BlockRegistry, CHUNK_SIZE, type Chunk, Engine, type WorldGenerator } from '@voxel/engine';

// 1. Blocks: register the materials your game uses.
const blocks = new BlockRegistry();
const grass = blocks.register({ name: 'grass', color: [0.36, 0.62, 0.26] });
const glass = blocks.register({ name: 'glass', color: [0.8, 0.9, 1], transparent: true });

// 2. World generator: fill each chunk as it streams in.
class FlatWorld implements WorldGenerator {
  generate(chunk: Chunk): void {
    if (chunk.cy < 0) chunk.fill(grass); // everything below y = 0 is solid
  }
}

// 3. Engine: wire it to a canvas.
const engine = new Engine({
  canvas: document.querySelector('canvas')!,
  blocks,
  generator: new FlatWorld(),
  voxelSize: 0.1, // 10 cm voxels
  viewDistance: 48, // meters
});

// Systems add behaviour: controllers, physics, AI, UI and so on.
engine.use({
  name: 'spin',
  frame: (dt, { camera }) => {
    camera.yaw += dt * 0.2;
  },
});

engine.camera.position.set([0, 2, 0]); // meters
engine.start();
```

See [`examples/sandbox`](examples/sandbox) for a complete example with noise terrain and a fly camera.

### Extension points

| Interface        | Purpose                                                                               |
| ---------------- | ------------------------------------------------------------------------------------- |
| `BlockRegistry`  | Defines block types: name, color, solid, transparent                                  |
| `WorldGenerator` | `generate(chunk)` fills a new chunk with blocks                                       |
| `System`         | Hooks into the loop: `init`, `update` (fixed 60 Hz), `frame` (every frame), `dispose` |

### Units

Voxel coordinates are integers. **Every other position, speed and distance is in meters.**
Use `world.toVoxel(meters)` to convert.

## Architecture

```
packages/engine/src
├── core/        Engine, fixed-timestep GameLoop, typed EventBus, System
├── world/       BlockRegistry, Chunk, World, ChunkStreamer, coordinates
├── generation/  WorldGenerator interface
├── meshing/     Greedy mesher (chunks) and model mesher
├── models/      VoxelModel and ModelInstance: props, pickups, held items
├── physics/     Collision, character movement, support checks, falling bodies
├── particles/   Debris particle simulation
├── render/      WebGL2 renderer: lighting, shadows, sky, camera, shaders
├── input/       Keyboard, mouse and pointer lock
└── math/        Seeded random
```

Dependencies point one way: **core → render → meshing → world**.
`world/` never touches the DOM or GPU, which keeps it fast to test and possible to run in a worker or on a server later.

## Repository layout

| Path                                   | Description                          |
| -------------------------------------- | ------------------------------------ |
| [`packages/engine`](packages/engine)   | `@voxel/engine`, the reusable engine |
| [`examples/sandbox`](examples/sandbox) | Fly around streamed noise terrain    |

## Scripts

| Command             | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `bun run dev`       | Runs the sandbox with hot reload                              |
| `bun test`          | Runs the unit tests                                           |
| `bun run typecheck` | Type-checks every package                                     |
| `bun run lint`      | Lints and checks formatting with [Biome](https://biomejs.dev) |
| `bun run format`    | Auto-fixes lint and formatting                                |
| `bun run build`     | Builds the engine (`dist/`) and the examples                  |

## Roadmap

- [x] Chunked world with streaming
- [x] Greedy meshing, uniform-chunk compression
- [x] Configurable voxel size (meters as the unit)
- [x] Voxel raycasting and block editing
- [ ] Web workers for generation and meshing
- [x] Collision with step-up for characters
- [ ] Materials with health and destruction
- [x] Debris particles
- [x] Voxel models for props and first-person items
- [x] Structural integrity: unsupported parts collapse
- [x] Falling voxel bodies (vertical, voxel-exact landing)
- [ ] Full rigid-body physics: rotation, toppling, bodies hitting bodies
- [x] Sun shadows, ambient occlusion, sky and tone mapping
- [ ] Ray-traced lighting (voxel ray marching for shadows, AO and bounce light)
- [ ] Textures
- [ ] Saving and loading worlds
- [ ] Multiplayer

## Contributing

Contributions are welcome! Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started, and please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © Pallepadehat

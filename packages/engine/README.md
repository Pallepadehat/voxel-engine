# @voxel/engine

A small, modular voxel engine for the web, written in TypeScript and WebGL2.

> **Early development.** Not published to npm yet, and the API changes often.

```ts
import { BlockRegistry, type Chunk, Engine, type WorldGenerator } from '@voxel/engine';

const blocks = new BlockRegistry();
const stone = blocks.register({ name: 'stone', color: [0.5, 0.5, 0.52] });

class FlatWorld implements WorldGenerator {
  generate(chunk: Chunk): void {
    if (chunk.cy < 0) chunk.fill(stone);
  }
}

const engine = new Engine({
  canvas: document.querySelector('canvas')!,
  blocks,
  generator: new FlatWorld(),
  voxelSize: 0.1, // meters per voxel
});

engine.camera.position.set([0, 2, 0]);
engine.start();
```

See the [main README](https://github.com/Pallepadehat/voxel-engine#readme) for features, architecture and the roadmap.

## License

MIT

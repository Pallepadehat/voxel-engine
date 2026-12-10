# Sandbox

A minimal game built on `@voxel/engine`: endless noise terrain made of 10 cm voxels, with a fly camera.

```bash
bun run dev   # from the repository root
```

Click the canvas to look around. **WASD** to fly, **Space**/**C** for up/down, **Shift** to go faster.

| File                                                 | What it shows                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------- |
| [`src/main.ts`](src/main.ts)                         | Creating and starting the engine                                                |
| [`src/blocks.ts`](src/blocks.ts)                     | Registering block types                                                         |
| [`src/TerrainGenerator.ts`](src/TerrainGenerator.ts) | A `WorldGenerator` with layered noise and fast paths for empty and solid chunks |
| [`src/FlyController.ts`](src/FlyController.ts)       | A `System` that reads input and moves the camera                                |

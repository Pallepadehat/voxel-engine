# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Lighting: a sun with soft shadow-mapped shadows, sky and ground ambient light, and filmic (ACES) tone mapping, configured through `renderer.lighting` (`Lighting`).
- Per-vertex ambient occlusion in the greedy mesher and the model mesher. Faces only merge when their corner shading matches.
- Procedural sky (`SkyRenderer`): gradient, sun disc and glow, and drifting clouds. Fog fades into its horizon.
- `findDetachedGroups`: after voxels are removed, finds the pieces no longer connected to an anchor (e.g. the ground).
- `VoxelBodies` (`engine.bodies`): detached pieces fall as bodies, land voxel-exactly, and settle back into the world (optionally dropping cells, e.g. to shatter them).
- Particles: `gravityScale` and `drag` per particle (smoke rises, fire floats), and colors above 1 glow unlit.
- `ModelRenderer.remove` frees a model's mesh when its last instance is removed.
- Chunked voxel world with `BlockRegistry`, `Chunk` and `World`, plus typed world events.
- `ChunkStreamer`: loads and unloads chunks around the camera, nearest first, within a time budget.
- Greedy mesher that merges neighbouring faces into large quads.
- Uniform chunks: all-air and all-solid chunks don't allocate block storage.
- Configurable `voxelSize`. All public positions and distances are in meters.
- WebGL2 renderer with distance fog and per-voxel color variation.
- `Engine` with a fixed-timestep game loop, input handling and a `System` plugin interface.
- Sandbox example: streamed noise terrain with a fly camera.
- `raycast`: voxel traversal (Amanatides & Woo) returning the hit voxel, face normal and distance.
- `moveBox` / `moveCharacter`: swept AABB collision that never tunnels through thin walls, with automatic step-up for characters.
- `ParticleSystem`: physical debris cubes that bounce off voxels, drawn in one instanced draw call.
- Mouse buttons in `Input` (`isMouseDown`, `wasMousePressed`).
- Chunks touched by block edits are remeshed immediately, ahead of streaming work.
- `System.frame` receives the interpolation `alpha` for smooth movement at any refresh rate.
- `VoxelModel` and `ModelInstance`: small voxel objects outside the world grid (props, pickups, held items), with their own voxel size and pivot.
- `ModelRenderer` (`renderer.models`): draws model instances on a `world` layer, or a `view` layer that follows the camera and draws on top, for first-person tools.
- `meshVoxelModel`: culled-face mesher for models, with per-voxel shade variation.
- Mouse wheel in `Input` (`input.wheel`).

### Changed

- Vertex format is now position (3) + color (3) + ambient occlusion (1).
- `FaceDirection` no longer has a fake `shade`; real lighting replaces it.
- `RendererOptions.skyColor` sets the horizon (and fog) color; the zenith is derived from it.
- `ChunkMesh` is now the generic `GpuMesh`, shared by chunks and models.
- `Renderer` takes the `ParticleSystem`; fog settings moved to `renderer.fog` and are shared by all renderers.

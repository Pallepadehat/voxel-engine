# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Chunked voxel world with `BlockRegistry`, `Chunk` and `World`, plus typed world events.
- `ChunkStreamer`: loads and unloads chunks around the camera, nearest first, within a time budget.
- Greedy mesher that merges neighbouring faces into large quads.
- Uniform chunks: all-air and all-solid chunks don't allocate block storage.
- Configurable `voxelSize`. All public positions and distances are in meters.
- WebGL2 renderer with distance fog and per-voxel color variation.
- `Engine` with a fixed-timestep game loop, input handling and a `System` plugin interface.
- Sandbox example: streamed noise terrain with a fly camera.

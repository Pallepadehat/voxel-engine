// Public API of @voxel/engine. Games import ONLY from here.

export { Engine, type EngineOptions } from './core/Engine';
export { EventBus } from './core/EventBus';
export { GameLoop, type LoopCallbacks } from './core/GameLoop';
export type { System } from './core/System';
export type { WorldGenerator } from './generation/WorldGenerator';
export { Input } from './input/Input';
export { mulberry32 } from './math/random';
export { meshChunk } from './meshing/greedyMesher';
export type { MeshData } from './meshing/MeshData';
export { meshVoxelModel } from './meshing/modelMesher';
export { ModelInstance, type ModelLayer } from './models/ModelInstance';
export { VoxelModel, type VoxelModelOptions } from './models/VoxelModel';
export { type ParticleSpawn, ParticleSystem } from './particles/ParticleSystem';
export {
  type Box,
  type CharacterMoveOptions,
  isSolidVoxel,
  type MoveResult,
  moveBox,
  moveCharacter,
  sweepAxis,
} from './physics/collision';
export {
  type DetachedGroup,
  findDetachedGroups,
  type SupportOptions,
} from './physics/connectivity';
export {
  type SettleFilter,
  VoxelBodies,
  type VoxelBody,
  type VoxelBodyEvents,
} from './physics/VoxelBodies';
export { Camera } from './render/Camera';
export type { Fog } from './render/Fog';
export { Lighting } from './render/Lighting';
export { ModelRenderer } from './render/ModelRenderer';
export { type Color, Renderer, type RendererOptions } from './render/Renderer';
export {
  AIR,
  type Block,
  type BlockDefinition,
  type BlockId,
  BlockRegistry,
  type RGB,
} from './world/BlockRegistry';
export { Chunk } from './world/Chunk';
export { ChunkStreamer, type ChunkStreamerOptions } from './world/ChunkStreamer';
export { CHUNK_SIZE, toChunkCoord, toLocalCoord } from './world/coords';
export { type RaycastHit, raycast, type Vec3 } from './world/raycast';
export { World, type WorldEvents, type WorldOptions } from './world/World';

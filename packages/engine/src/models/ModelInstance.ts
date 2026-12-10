import type { VoxelModel } from './VoxelModel';

/**
 * - `world`: placed in the world, in meters.
 * - `view`: placed relative to the camera (x right, y up, looking down -z) and drawn on top
 *   of everything, so first-person held items never clip into walls.
 */
export type ModelLayer = 'world' | 'view';

/** One placed copy of a model. Many instances can share a model (and its GPU mesh). */
export class ModelInstance {
  readonly model: VoxelModel;
  readonly position = new Float32Array(3);
  /** Rotation in radians, applied in this order: yaw (around Y), pitch (X), roll (Z). */
  yaw = 0;
  pitch = 0;
  roll = 0;
  scale = 1;
  visible = true;
  layer: ModelLayer;

  constructor(model: VoxelModel, layer: ModelLayer = 'world') {
    this.model = model;
    this.layer = layer;
  }
}

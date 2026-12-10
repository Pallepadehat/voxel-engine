import type { WorldGenerator } from '../generation/WorldGenerator';
import { Input } from '../input/Input';
import { ParticleSystem } from '../particles/ParticleSystem';
import { VoxelBodies } from '../physics/VoxelBodies';
import { Camera } from '../render/Camera';
import { Renderer, type RendererOptions } from '../render/Renderer';
import type { BlockRegistry } from '../world/BlockRegistry';
import { ChunkStreamer } from '../world/ChunkStreamer';
import { CHUNK_SIZE } from '../world/coords';
import { World } from '../world/World';
import { GameLoop } from './GameLoop';
import type { System } from './System';

export interface EngineOptions extends RendererOptions {
  canvas: HTMLCanvasElement;
  blocks: BlockRegistry;
  generator: WorldGenerator;
  /** Edge length of one voxel, in meters. Default: 1 */
  voxelSize?: number;
  /** How far you can see horizontally, in meters. Default: 64 */
  viewDistance?: number;
  /** How far chunks are loaded above and below the camera, in meters. Default: 32 */
  verticalViewDistance?: number;
  /** Max particles alive at once. Default: 4000 */
  maxParticles?: number;
}

/**
 * Wires world, renderer, input and the game loop together. Games extend it via systems.
 * All positions and distances in the public API are in meters.
 */
export class Engine {
  readonly canvas: HTMLCanvasElement;
  readonly blocks: BlockRegistry;
  readonly world: World;
  readonly camera = new Camera();
  readonly input: Input;
  readonly particles: ParticleSystem;
  /** Falling pieces of the world. Detach groups found by `findDetachedGroups`. */
  readonly bodies: VoxelBodies;
  readonly renderer: Renderer;

  private readonly streamer: ChunkStreamer;
  private readonly loop: GameLoop;
  private readonly systems: System[] = [];

  constructor(options: EngineOptions) {
    const voxelSize = options.voxelSize ?? 1;
    const viewDistance = options.viewDistance ?? 64;
    const verticalViewDistance = options.verticalViewDistance ?? 32;
    const chunkMeters = CHUNK_SIZE * voxelSize;

    this.canvas = options.canvas;
    this.blocks = options.blocks;
    this.world = new World(options.blocks, { voxelSize });
    this.input = new Input(options.canvas);
    this.particles = new ParticleSystem(options.maxParticles ?? 4000);
    this.renderer = new Renderer(options.canvas, this.world, this.particles, options);
    this.bodies = new VoxelBodies(this.world);
    this.bodies.events.on('spawned', (body) => this.renderer.models.add(body.instance));
    this.bodies.events.on('removed', (body) => this.renderer.models.remove(body.instance));
    this.streamer = new ChunkStreamer(this.world, options.generator, {
      radius: Math.ceil(viewDistance / chunkMeters),
      verticalRadius: Math.ceil(verticalViewDistance / chunkMeters),
    });
    this.loop = new GameLoop({
      update: (dt) => this.update(dt),
      render: (dt, alpha) => this.render(dt, alpha),
    });

    // Small voxels need a close near plane so you can walk right up to a wall.
    this.camera.near = Math.min(0.1, voxelSize / 2);
    this.camera.far = viewDistance * 1.25;
    this.renderer.fog.start = viewDistance * 0.6;
    this.renderer.fog.end = viewDistance;
  }

  use(system: System): this {
    this.systems.push(system);
    system.init?.(this);
    return this;
  }

  start(): void {
    this.loop.start();
  }

  stop(): void {
    this.loop.stop();
  }

  dispose(): void {
    this.stop();
    for (const system of this.systems) system.dispose?.(this);
    this.input.dispose();
    this.renderer.dispose();
  }

  private update(dt: number): void {
    for (const system of this.systems) system.update?.(dt, this);
    this.streamer.update(this.camera.position);
    this.bodies.update(dt);
    this.particles.update(dt, this.world);
    this.input.endUpdate();
  }

  private render(dt: number, alpha: number): void {
    for (const system of this.systems) system.frame?.(dt, this, alpha);
    this.renderer.render(this.camera);
    this.input.endFrame();
  }
}

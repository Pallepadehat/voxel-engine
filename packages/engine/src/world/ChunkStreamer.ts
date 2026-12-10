import type { WorldGenerator } from '../generation/WorldGenerator';
import { Chunk } from './Chunk';
import { type ChunkKey, chunkKey, toChunkCoord } from './coords';
import type { World } from './World';

export interface ChunkStreamerOptions {
  /** Horizontal radius, in chunks. */
  radius: number;
  /** Vertical radius, in chunks. Default: 3 */
  verticalRadius?: number;
  /** Max milliseconds spent generating chunks per update, to avoid frame hitches. Default: 4 */
  budgetMs?: number;
}

interface ChunkCoord {
  cx: number;
  cy: number;
  cz: number;
}

/** Loads chunks around a point and unloads the ones that fall out of range. */
export class ChunkStreamer {
  private readonly world: World;
  private readonly generator: WorldGenerator;
  private readonly radius: number;
  private readonly verticalRadius: number;
  private readonly budgetMs: number;

  /** Chunk the streaming area is centred on. Work is only re-planned when it changes. */
  private center: ChunkKey | undefined;
  /** Chunks still to generate, farthest first, so `pop()` yields the nearest. */
  private queue: ChunkCoord[] = [];

  constructor(world: World, generator: WorldGenerator, options: ChunkStreamerOptions) {
    this.world = world;
    this.generator = generator;
    this.radius = options.radius;
    this.verticalRadius = options.verticalRadius ?? 3;
    this.budgetMs = options.budgetMs ?? 4;
  }

  /** `position` is in meters. */
  update(position: ArrayLike<number>): void {
    const { world } = this;
    const px = toChunkCoord(world.toVoxel(position[0]));
    const py = toChunkCoord(world.toVoxel(position[1]));
    const pz = toChunkCoord(world.toVoxel(position[2]));

    const center = chunkKey(px, py, pz);
    if (center !== this.center) {
      this.center = center;
      this.unloadFarChunks(px, py, pz);
      this.queue = this.findMissingChunks(px, py, pz);
    }
    this.generateQueued();
  }

  private unloadFarChunks(px: number, py: number, pz: number): void {
    // +1 margin so chunks on the border don't flicker in and out.
    const r = this.radius + 1;
    for (const chunk of this.world.chunks()) {
      const dx = chunk.cx - px;
      const dz = chunk.cz - pz;
      const tooFar = dx * dx + dz * dz > r * r;
      const tooHighOrLow = Math.abs(chunk.cy - py) > this.verticalRadius + 1;
      if (tooFar || tooHighOrLow) this.world.removeChunk(chunk);
    }
  }

  private findMissingChunks(px: number, py: number, pz: number): ChunkCoord[] {
    const r = this.radius;
    const vr = this.verticalRadius;
    const missing: (ChunkCoord & { distance: number })[] = [];

    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const horizontal = dx * dx + dz * dz;
        if (horizontal > r * r) continue;
        for (let dy = -vr; dy <= vr; dy++) {
          const cx = px + dx;
          const cy = py + dy;
          const cz = pz + dz;
          if (this.world.hasChunk(cx, cy, cz)) continue;
          missing.push({ cx, cy, cz, distance: horizontal + dy * dy });
        }
      }
    }

    return missing.sort((a, b) => b.distance - a.distance);
  }

  private generateQueued(): void {
    const deadline = performance.now() + this.budgetMs;
    while (performance.now() < deadline) {
      const next = this.queue.pop();
      if (!next) return;
      if (this.world.hasChunk(next.cx, next.cy, next.cz)) continue;

      const chunk = new Chunk(next.cx, next.cy, next.cz);
      this.generator.generate(chunk);
      this.world.addChunk(chunk);
    }
  }
}

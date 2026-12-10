import {
  AIR,
  type BlockId,
  CHUNK_SIZE,
  type Chunk,
  mulberry32,
  type WorldGenerator,
} from '@voxel/engine';
import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';
import type { GameBlocks } from './blocks';

export interface TerrainOptions {
  /** Must match the engine's voxelSize. */
  voxelSize: number;
  seed?: number;
}

// Terrain shape, in meters.
const BASE_HEIGHT = 3;
const HILL_HEIGHT = 6;
const HILL_SCALE = 64;
const SEA_LEVEL = 1.5;
const GRASS_DEPTH = 0.2;
const DIRT_DEPTH = 1;

const MAX_CACHED_COLUMNS = 4096;

interface Column {
  /** Surface height per (x, z), in voxels. */
  heights: Int32Array;
  min: number;
  max: number;
}

/** Rolling hills with beaches and lakes, from layered simplex noise. */
export class TerrainGenerator implements WorldGenerator {
  private readonly blocks: GameBlocks;
  private readonly noise: NoiseFunction2D;
  private readonly voxelSize: number;
  private readonly seaLevel: number;
  private readonly grassDepth: number;
  private readonly dirtDepth: number;
  /** Heightmaps are shared by every chunk in a vertical column, so compute each once. */
  private readonly columns = new Map<string, Column>();

  constructor(blocks: GameBlocks, options: TerrainOptions) {
    this.blocks = blocks;
    this.voxelSize = options.voxelSize;
    this.noise = createNoise2D(mulberry32(options.seed ?? 1337));
    this.seaLevel = this.toVoxels(SEA_LEVEL);
    this.grassDepth = Math.max(1, this.toVoxels(GRASS_DEPTH));
    this.dirtDepth = Math.max(this.grassDepth + 1, this.toVoxels(DIRT_DEPTH));
  }

  generate(chunk: Chunk): void {
    const { heights, min, max } = this.column(chunk.cx, chunk.cz);
    const bottom = chunk.cy * CHUNK_SIZE;
    const top = bottom + CHUNK_SIZE;

    // Fast paths: most chunks are entirely sky or entirely rock.
    if (bottom >= Math.max(max, this.seaLevel)) return;
    if (top <= min - this.dirtDepth) {
      chunk.fill(this.blocks.stone);
      return;
    }

    for (let z = 0; z < CHUNK_SIZE; z++) {
      for (let x = 0; x < CHUNK_SIZE; x++) {
        const height = heights[x + z * CHUNK_SIZE];
        for (let y = 0; y < CHUNK_SIZE; y++) {
          const id = this.blockAt(bottom + y, height);
          if (id !== AIR) chunk.set(x, y, z, id);
        }
      }
    }
  }

  private column(cx: number, cz: number): Column {
    const key = `${cx},${cz}`;
    const cached = this.columns.get(key);
    if (cached) return cached;

    const heights = new Int32Array(CHUNK_SIZE * CHUNK_SIZE);
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (let z = 0; z < CHUNK_SIZE; z++) {
      for (let x = 0; x < CHUNK_SIZE; x++) {
        const worldX = (cx * CHUNK_SIZE + x) * this.voxelSize;
        const worldZ = (cz * CHUNK_SIZE + z) * this.voxelSize;
        const height = this.toVoxels(this.heightAt(worldX, worldZ));
        heights[x + z * CHUNK_SIZE] = height;
        min = Math.min(min, height);
        max = Math.max(max, height);
      }
    }

    if (this.columns.size >= MAX_CACHED_COLUMNS) this.columns.clear();
    const column = { heights, min, max };
    this.columns.set(key, column);
    return column;
  }

  /** Fractal noise: several octaves of simplex noise layered together. Meters in, meters out. */
  private heightAt(x: number, z: number): number {
    let height = 0;
    let amplitude = 1;
    let frequency = 1 / HILL_SCALE;
    for (let octave = 0; octave < 5; octave++) {
      height += this.noise(x * frequency, z * frequency) * amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }
    return BASE_HEIGHT + height * HILL_HEIGHT;
  }

  /** `y` and `height` in voxels. */
  private blockAt(y: number, height: number): BlockId {
    const { stone, dirt, grass, sand, water } = this.blocks;
    if (y >= height) return y < this.seaLevel ? water : AIR;

    const depth = height - 1 - y; // 0 = the surface voxel
    const beach = height <= this.seaLevel + this.grassDepth;
    if (depth < this.grassDepth) return beach ? sand : grass;
    if (depth < this.dirtDepth) return beach ? sand : dirt;
    return stone;
  }

  private toVoxels(meters: number): number {
    return Math.floor(meters / this.voxelSize + 1e-6);
  }
}

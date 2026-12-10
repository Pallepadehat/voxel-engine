import type { RGB } from '../world/BlockRegistry';

export interface VoxelModelOptions {
  /** Grid size in voxels: [x, y, z]. */
  size: readonly [number, number, number];
  /** Edge length of one voxel, in meters. Can be finer than the world's (e.g. 0.02 for tools). */
  voxelSize: number;
  /** Point the model rotates around and is positioned by, in voxel units. Default: bottom centre. */
  pivot?: readonly [number, number, number];
}

type Coord = readonly [number, number, number];

/**
 * A small voxel object that lives outside the world grid: tools, props, pickups, characters.
 * Colors come from a palette; index 0 means empty.
 *
 * Models are meshed once on first draw, so finish editing before adding them to the renderer.
 */
export class VoxelModel {
  readonly size: Coord;
  readonly voxelSize: number;
  readonly pivot: Coord;
  readonly palette: RGB[] = [];
  private readonly data: Uint8Array;

  constructor({ size, voxelSize, pivot }: VoxelModelOptions) {
    this.size = size;
    this.voxelSize = voxelSize;
    this.pivot = pivot ?? [size[0] / 2, 0, size[2] / 2];
    this.data = new Uint8Array(size[0] * size[1] * size[2]);
  }

  /** Adds a color to the palette. Returns its index for `set` and `box`. */
  color(rgb: RGB): number {
    if (this.palette.length >= 255) throw new Error('Palette is full (255 colors)');
    this.palette.push(rgb);
    return this.palette.length;
  }

  /** Palette index at a voxel, or 0 if empty or out of bounds. */
  get(x: number, y: number, z: number): number {
    const [sx, sy, sz] = this.size;
    if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return 0;
    return this.data[x + sx * (y + sy * z)];
  }

  set(x: number, y: number, z: number, color: number): this {
    const [sx, sy, sz] = this.size;
    if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return this;
    this.data[x + sx * (y + sy * z)] = color;
    return this;
  }

  /** Fills a box. `min` is inclusive, `max` exclusive. Use color 0 to carve. */
  box(min: Coord, max: Coord, color: number): this {
    for (let z = min[2]; z < max[2]; z++) {
      for (let y = min[1]; y < max[1]; y++) {
        for (let x = min[0]; x < max[0]; x++) this.set(x, y, z, color);
      }
    }
    return this;
  }
}

import type { World } from '../world/World';

export interface ParticleSpawn {
  /** Meters. */
  position: ArrayLike<number>;
  /** Meters per second. */
  velocity: ArrayLike<number>;
  /** RGB in 0..1. Values above 1 glow (unlit): fire, sparks, flashes. */
  color: ArrayLike<number>;
  /** Cube edge length, in meters. */
  size: number;
  /** Seconds until it disappears. */
  life: number;
  /** Multiplies gravity: 0 floats, negative rises (smoke, embers). Default 1. */
  gravityScale?: number;
  /** Fraction of velocity lost per second, 0..1. Default 0. */
  drag?: number;
}

/**
 * Small physical cubes: debris, chips, sparks. They fall, bounce off solid voxels and slide
 * to a stop. Stored as flat typed arrays (no object per particle) so thousands stay cheap,
 * and kept packed: live particles are always indices 0..count-1.
 */
export class ParticleSystem {
  readonly capacity: number;
  /** Meters per second². */
  gravity = -18;
  /** Fraction of speed kept when bouncing. */
  bounce = 0.3;
  /** Fraction of horizontal speed kept per ground bounce. */
  groundFriction = 0.55;

  readonly positions: Float32Array;
  readonly velocities: Float32Array;
  readonly colors: Float32Array;
  readonly sizes: Float32Array;
  readonly lives: Float32Array;
  readonly gravityScales: Float32Array;
  readonly drags: Float32Array;

  private live = 0;
  /** When full, new particles replace old ones in round-robin order. */
  private nextReplace = 0;

  constructor(capacity = 4000) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.velocities = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);
    this.lives = new Float32Array(capacity);
    this.gravityScales = new Float32Array(capacity);
    this.drags = new Float32Array(capacity);
  }

  /** Number of live particles. */
  get count(): number {
    return this.live;
  }

  spawn(particle: ParticleSpawn): void {
    let i: number;
    if (this.live < this.capacity) {
      i = this.live++;
    } else {
      i = this.nextReplace;
      this.nextReplace = (i + 1) % this.capacity;
    }

    for (let a = 0; a < 3; a++) {
      this.positions[i * 3 + a] = particle.position[a];
      this.velocities[i * 3 + a] = particle.velocity[a];
      this.colors[i * 3 + a] = particle.color[a];
    }
    this.sizes[i] = particle.size;
    this.lives[i] = particle.life;
    this.gravityScales[i] = particle.gravityScale ?? 1;
    this.drags[i] = particle.drag ?? 0;
  }

  clear(): void {
    this.live = 0;
  }

  /** Advances the simulation. Pass a world to make particles collide with it. */
  update(dt: number, world?: World): void {
    let i = 0;
    while (i < this.live) {
      this.lives[i] -= dt;
      if (this.lives[i] <= 0) {
        // Fill the gap with the last particle to keep the arrays packed.
        this.copy(this.live - 1, i);
        this.live--;
        continue;
      }
      this.integrate(i, dt, world);
      i++;
    }
  }

  private integrate(i: number, dt: number, world: World | undefined): void {
    const p = i * 3;
    const pos = this.positions;
    const vel = this.velocities;
    vel[p + 1] += this.gravity * this.gravityScales[i] * dt;
    const drag = this.drags[i];
    if (drag > 0) {
      const keep = Math.max(0, 1 - drag * dt);
      vel[p] *= keep;
      vel[p + 1] *= keep;
      vel[p + 2] *= keep;
    }

    for (let axis = 0; axis < 3; axis++) {
      const next = pos[p + axis] + vel[p + axis] * dt;
      if (world && this.solidAt(world, p, axis, next)) {
        vel[p + axis] *= -this.bounce;
        if (axis === 1) {
          vel[p] *= this.groundFriction;
          vel[p + 2] *= this.groundFriction;
          if (Math.abs(vel[p + 1]) < 0.5) vel[p + 1] = 0; // come to rest
        }
      } else {
        pos[p + axis] = next;
      }
    }
  }

  private solidAt(world: World, p: number, axis: number, value: number): boolean {
    const pos = this.positions;
    const x = axis === 0 ? value : pos[p];
    const y = axis === 1 ? value : pos[p + 1];
    const z = axis === 2 ? value : pos[p + 2];
    const id = world.getBlock(world.toVoxel(x), world.toVoxel(y), world.toVoxel(z));
    return world.blocks.isSolid(id);
  }

  private copy(from: number, to: number): void {
    if (from === to) return;
    this.positions.copyWithin(to * 3, from * 3, from * 3 + 3);
    this.velocities.copyWithin(to * 3, from * 3, from * 3 + 3);
    this.colors.copyWithin(to * 3, from * 3, from * 3 + 3);
    this.sizes[to] = this.sizes[from];
    this.lives[to] = this.lives[from];
    this.gravityScales[to] = this.gravityScales[from];
    this.drags[to] = this.drags[from];
  }
}

import { meshChunk } from '../meshing/greedyMesher';
import { AIR } from '../world/BlockRegistry';
import type { Chunk } from '../world/Chunk';
import {
  CHUNK_MASK,
  CHUNK_SIZE,
  type ChunkKey,
  chunkKey,
  toChunkCoord,
  toLocalCoord,
} from '../world/coords';
import type { World } from '../world/World';
import type { Camera } from './Camera';
import { GpuMesh } from './GpuMesh';
import type { LightingUniforms } from './LightingUniforms';
import { Shader } from './Shader';
import type { ShadowMap } from './ShadowMap';
import { VOXEL_FRAGMENT, VOXEL_VERTEX } from './shaders/voxel';

interface ChunkGpuMesh {
  readonly gpu: GpuMesh;
  /** Chunk origin, in voxels. */
  readonly origin: Float32Array;
  /** Chunk → world transform (meters), for the shadow pass. */
  readonly model: Float32Array;
}

/** Keeps GPU meshes in sync with the world and draws them. */
export class WorldRenderer {
  /** Max milliseconds spent rebuilding streamed-in chunks per frame. */
  remeshBudgetMs = 4;
  /** Random per-voxel brightness variation (0 = flat colors). */
  colorVariation = 0.06;

  private readonly gl: WebGL2RenderingContext;
  private readonly world: World;
  private readonly shader: Shader;
  private readonly meshes = new Map<ChunkKey, ChunkGpuMesh>();
  /** Chunks touched by block edits. Rebuilt first, outside the budget, so edits show instantly. */
  private readonly edited = new Set<ChunkKey>();
  private readonly unsubscribers: (() => void)[];

  constructor(gl: WebGL2RenderingContext, world: World) {
    this.gl = gl;
    this.world = world;
    this.shader = new Shader(gl, VOXEL_VERTEX, VOXEL_FRAGMENT);
    this.unsubscribers = [
      world.events.on('chunkRemoved', (chunk) => this.disposeMesh(chunk.key)),
      world.events.on('blockChanged', ({ x, y, z }) => this.markEdited(x, y, z)),
    ];
  }

  get meshCount(): number {
    return this.meshes.size;
  }

  /** Rebuilds meshes for changed chunks. Call once per frame, before drawing. */
  update(): void {
    this.rebuildEditedMeshes();
    this.rebuildStreamedMeshes();
  }

  /** Draws chunks that can cast a shadow into the shadow map's area. */
  drawShadows(shadowMap: ShadowMap): void {
    const size = this.world.voxelSize;
    const half = (CHUNK_SIZE * size) / 2;
    const radius = half * Math.sqrt(3); // half the cube diagonal
    for (const mesh of this.meshes.values()) {
      const cx = mesh.origin[0] * size + half;
      const cy = mesh.origin[1] * size + half;
      const cz = mesh.origin[2] * size + half;
      if (!shadowMap.mayCast(cx, cy, cz, radius)) continue;
      shadowMap.shader.setMat4('u_model', mesh.model);
      mesh.gpu.draw();
    }
  }

  draw(camera: Camera, lighting: LightingUniforms): void {
    const { shader } = this;
    shader.use();
    shader.setMat4('u_viewProjection', camera.viewProjection);
    shader.setVec3('u_cameraPosition', camera.position);
    shader.setFloat('u_voxelSize', this.world.voxelSize);
    shader.setFloat('u_colorVariation', this.colorVariation);
    lighting.apply(shader);

    for (const mesh of this.meshes.values()) {
      shader.setVec3('u_chunkOrigin', mesh.origin);
      mesh.gpu.draw();
    }
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    for (const key of this.meshes.keys()) this.disposeMesh(key);
    this.shader.dispose();
  }

  /** The edited voxel's chunk, plus the neighbour it touches if it sits on a chunk edge. */
  private markEdited(x: number, y: number, z: number): void {
    const cx = toChunkCoord(x);
    const cy = toChunkCoord(y);
    const cz = toChunkCoord(z);
    this.edited.add(chunkKey(cx, cy, cz));
    const lx = toLocalCoord(x);
    const ly = toLocalCoord(y);
    const lz = toLocalCoord(z);
    if (lx === 0) this.edited.add(chunkKey(cx - 1, cy, cz));
    if (lx === CHUNK_MASK) this.edited.add(chunkKey(cx + 1, cy, cz));
    if (ly === 0) this.edited.add(chunkKey(cx, cy - 1, cz));
    if (ly === CHUNK_MASK) this.edited.add(chunkKey(cx, cy + 1, cz));
    if (lz === 0) this.edited.add(chunkKey(cx, cy, cz - 1));
    if (lz === CHUNK_MASK) this.edited.add(chunkKey(cx, cy, cz + 1));
  }

  private rebuildEditedMeshes(): void {
    for (const key of this.edited) {
      const chunk = this.world.getChunkByKey(key);
      if (chunk?.dirty && this.world.hasAllNeighbours(chunk)) this.rebuild(chunk);
    }
    this.edited.clear();
  }

  private rebuildStreamedMeshes(): void {
    const deadline = performance.now() + this.remeshBudgetMs;

    for (const chunk of this.world.chunks()) {
      if (!chunk.dirty) continue;

      // Empty chunks never need a mesh. Cheap, so they don't count against the budget.
      if (chunk.uniformBlock === AIR) {
        chunk.dirty = false;
        this.disposeMesh(chunk.key);
        continue;
      }

      // Wait until all neighbours exist: border faces depend on them, and it stops us
      // meshing the same chunk several times while the area streams in.
      if (!this.world.hasAllNeighbours(chunk)) continue;
      if (performance.now() >= deadline) return;
      this.rebuild(chunk);
    }
  }

  private rebuild(chunk: Chunk): void {
    chunk.dirty = false;
    const data = meshChunk(chunk, this.world);
    let mesh = this.meshes.get(chunk.key);
    if (!mesh) {
      if (data.indices.length === 0) return; // fully buried: nothing to draw
      const size = this.world.voxelSize;
      const x = chunk.cx * CHUNK_SIZE;
      const y = chunk.cy * CHUNK_SIZE;
      const z = chunk.cz * CHUNK_SIZE;
      mesh = {
        gpu: new GpuMesh(this.gl),
        origin: new Float32Array([x, y, z]),
        // biome-ignore format: matrix
        model: new Float32Array([
          size, 0, 0, 0,
          0, size, 0, 0,
          0, 0, size, 0,
          x * size, y * size, z * size, 1,
        ]),
      };
      this.meshes.set(chunk.key, mesh);
    }
    mesh.gpu.upload(data);
  }

  private disposeMesh(key: ChunkKey): void {
    this.meshes.get(key)?.gpu.dispose();
    this.meshes.delete(key);
  }
}

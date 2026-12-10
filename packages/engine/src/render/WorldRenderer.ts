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
import type { Fog } from './Fog';
import { GpuMesh } from './GpuMesh';
import { Shader } from './Shader';
import { VOXEL_FRAGMENT, VOXEL_VERTEX } from './shaders/voxel';

interface ChunkGpuMesh {
  readonly gpu: GpuMesh;
  /** Chunk origin, in voxels. */
  readonly origin: Float32Array;
}

/** Keeps GPU meshes in sync with the world and draws them. */
export class WorldRenderer {
  /** Max milliseconds spent rebuilding streamed-in chunks per frame. */
  remeshBudgetMs = 4;
  /** Random per-voxel brightness variation (0 = flat colors). */
  colorVariation = 0.06;

  private readonly gl: WebGL2RenderingContext;
  private readonly world: World;
  private readonly fog: Fog;
  private readonly shader: Shader;
  private readonly meshes = new Map<ChunkKey, ChunkGpuMesh>();
  /** Chunks touched by block edits. Rebuilt first, outside the budget, so edits show instantly. */
  private readonly edited = new Set<ChunkKey>();
  private readonly unsubscribers: (() => void)[];

  constructor(gl: WebGL2RenderingContext, world: World, fog: Fog) {
    this.gl = gl;
    this.world = world;
    this.fog = fog;
    this.shader = new Shader(gl, VOXEL_VERTEX, VOXEL_FRAGMENT);
    this.unsubscribers = [
      world.events.on('chunkRemoved', (chunk) => this.disposeMesh(chunk.key)),
      world.events.on('blockChanged', ({ x, y, z }) => this.markEdited(x, y, z)),
    ];
  }

  get meshCount(): number {
    return this.meshes.size;
  }

  draw(camera: Camera): void {
    this.rebuildEditedMeshes();
    this.rebuildStreamedMeshes();

    const { shader, fog } = this;
    shader.use();
    shader.setMat4('u_viewProjection', camera.viewProjection);
    shader.setVec3('u_cameraPosition', camera.position);
    shader.setFloat('u_voxelSize', this.world.voxelSize);
    shader.setFloat('u_colorVariation', this.colorVariation);
    shader.setVec3('u_fogColor', fog.color);
    shader.setVec2('u_fogRange', fog.start, fog.end);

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
      mesh = {
        gpu: new GpuMesh(this.gl),
        origin: new Float32Array([
          chunk.cx * CHUNK_SIZE,
          chunk.cy * CHUNK_SIZE,
          chunk.cz * CHUNK_SIZE,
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

import { meshChunk } from '../meshing/greedyMesher';
import { AIR } from '../world/BlockRegistry';
import type { ChunkKey } from '../world/coords';
import type { World } from '../world/World';
import type { Camera } from './Camera';
import { ChunkMesh } from './ChunkMesh';
import { Shader } from './Shader';
import { VOXEL_FRAGMENT, VOXEL_VERTEX } from './shaders/voxel';

/** Keeps GPU meshes in sync with the world and draws them. */
export class WorldRenderer {
  /** Max milliseconds spent rebuilding meshes per frame. Higher = faster loading, more stutter. */
  remeshBudgetMs = 4;
  /** Random per-voxel brightness variation (0 = flat colors). */
  colorVariation = 0.06;
  readonly fogColor = new Float32Array([0.53, 0.75, 0.95]);
  /** Fog distances, in meters. */
  fogStart = 100;
  fogEnd = 200;

  private readonly gl: WebGL2RenderingContext;
  private readonly world: World;
  private readonly shader: Shader;
  private readonly meshes = new Map<ChunkKey, ChunkMesh>();
  private readonly unsubscribe: () => void;

  constructor(gl: WebGL2RenderingContext, world: World) {
    this.gl = gl;
    this.world = world;
    this.shader = new Shader(gl, VOXEL_VERTEX, VOXEL_FRAGMENT);
    this.unsubscribe = world.events.on('chunkRemoved', (chunk) => this.disposeMesh(chunk.key));
  }

  get meshCount(): number {
    return this.meshes.size;
  }

  draw(camera: Camera): void {
    this.rebuildDirtyMeshes();

    const { shader } = this;
    shader.use();
    shader.setMat4('u_viewProjection', camera.viewProjection);
    shader.setVec3('u_cameraPosition', camera.position);
    shader.setFloat('u_voxelSize', this.world.voxelSize);
    shader.setFloat('u_colorVariation', this.colorVariation);
    shader.setVec3('u_fogColor', this.fogColor);
    shader.setVec2('u_fogRange', this.fogStart, this.fogEnd);

    for (const mesh of this.meshes.values()) {
      shader.setVec3('u_chunkOrigin', mesh.origin);
      mesh.draw();
    }
  }

  dispose(): void {
    this.unsubscribe();
    for (const key of this.meshes.keys()) this.disposeMesh(key);
    this.shader.dispose();
  }

  private rebuildDirtyMeshes(): void {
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

      chunk.dirty = false;
      const data = meshChunk(chunk, this.world);
      let mesh = this.meshes.get(chunk.key);
      if (!mesh) {
        if (data.indices.length === 0) continue; // fully buried: nothing to draw
        mesh = new ChunkMesh(this.gl, chunk);
        this.meshes.set(chunk.key, mesh);
      }
      mesh.upload(data);
    }
  }

  private disposeMesh(key: ChunkKey): void {
    this.meshes.get(key)?.dispose();
    this.meshes.delete(key);
  }
}

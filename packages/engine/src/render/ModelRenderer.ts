import { mat4 } from 'gl-matrix';
import { meshVoxelModel } from '../meshing/modelMesher';
import type { ModelInstance, ModelLayer } from '../models/ModelInstance';
import type { VoxelModel } from '../models/VoxelModel';
import type { Camera } from './Camera';
import { GpuMesh } from './GpuMesh';
import type { LightingUniforms } from './LightingUniforms';
import { Shader } from './Shader';
import type { ShadowMap } from './ShadowMap';
import { MODEL_FRAGMENT, MODEL_VERTEX } from './shaders/model';

interface CachedMesh {
  readonly gpu: GpuMesh;
  /** Instances using it. The mesh is freed when this drops to 0. */
  users: number;
  /** Bounding radius around the pivot, in meters (before instance scale). */
  readonly radius: number;
}

/**
 * Draws voxel model instances, lit and shadowed like the world.
 * Each model is meshed once and shared by all its instances.
 */
export class ModelRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly shader: Shader;
  private readonly meshes = new Map<VoxelModel, CachedMesh>();
  private readonly instances = new Set<ModelInstance>();
  private readonly matrix = new Float32Array(16);
  private readonly cameraToWorld = new Float32Array(16);

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.shader = new Shader(gl, MODEL_VERTEX, MODEL_FRAGMENT);
  }

  get count(): number {
    return this.instances.size;
  }

  add(instance: ModelInstance): ModelInstance {
    if (this.instances.has(instance)) return instance;
    this.instances.add(instance);
    const cached = this.meshes.get(instance.model);
    if (cached) {
      cached.users++;
    } else {
      const [sx, sy, sz] = instance.model.size;
      // Full diagonal: safe even when the pivot sits in a corner.
      const radius = Math.hypot(sx, sy, sz) * instance.model.voxelSize;
      this.meshes.set(instance.model, {
        gpu: new GpuMesh(this.gl, meshVoxelModel(instance.model)),
        users: 1,
        radius,
      });
    }
    return instance;
  }

  remove(instance: ModelInstance): void {
    if (!this.instances.delete(instance)) return;
    const cached = this.meshes.get(instance.model);
    if (cached && --cached.users === 0) {
      cached.gpu.dispose();
      this.meshes.delete(instance.model);
    }
  }

  /** Draws world-layer instances into the shadow map. */
  drawShadows(shadowMap: ShadowMap): void {
    for (const instance of this.instances) {
      if (!instance.visible || instance.layer !== 'world') continue;
      const cached = this.meshes.get(instance.model);
      if (!cached) continue;
      const [x, y, z] = instance.position;
      if (!shadowMap.mayCast(x, y, z, cached.radius * instance.scale)) continue;
      this.modelMatrix(instance);
      shadowMap.shader.setMat4('u_model', this.matrix);
      cached.gpu.draw();
    }
  }

  /** Draws every visible instance on one layer. */
  draw(camera: Camera, lighting: LightingUniforms, layer: ModelLayer): void {
    const { shader, matrix } = this;
    let started = false;
    if (layer === 'view') mat4.invert(this.cameraToWorld, camera.view);

    for (const instance of this.instances) {
      if (!instance.visible || instance.layer !== layer) continue;
      const cached = this.meshes.get(instance.model);
      if (!cached) continue;
      if (!started) {
        started = true;
        shader.use();
        lighting.apply(shader);
        shader.setMat4('u_viewProjection', camera.viewProjection);
        shader.setVec3('u_cameraPosition', camera.position);
        shader.setFloat('u_fogAmount', layer === 'world' ? 1 : 0);
      }

      this.modelMatrix(instance);
      // View-layer instances are placed relative to the camera: move them into the world
      // so they're lit (and shadowed) like everything else.
      if (layer === 'view') mat4.multiply(matrix, this.cameraToWorld, matrix);
      shader.setMat4('u_model', matrix);
      cached.gpu.draw();
    }
  }

  dispose(): void {
    for (const cached of this.meshes.values()) cached.gpu.dispose();
    this.meshes.clear();
    this.instances.clear();
    this.shader.dispose();
  }

  private modelMatrix(instance: ModelInstance): void {
    const { matrix } = this;
    mat4.fromTranslation(matrix, instance.position);
    mat4.rotateY(matrix, matrix, instance.yaw);
    mat4.rotateX(matrix, matrix, instance.pitch);
    mat4.rotateZ(matrix, matrix, instance.roll);
    if (instance.scale !== 1) {
      mat4.scale(matrix, matrix, [instance.scale, instance.scale, instance.scale]);
    }
  }
}

import { mat4 } from 'gl-matrix';
import { meshVoxelModel } from '../meshing/modelMesher';
import type { ModelInstance, ModelLayer } from '../models/ModelInstance';
import type { VoxelModel } from '../models/VoxelModel';
import type { Camera } from './Camera';
import type { Fog } from './Fog';
import { GpuMesh } from './GpuMesh';
import { Shader } from './Shader';
import { MODEL_FRAGMENT, MODEL_VERTEX } from './shaders/model';

const ORIGIN = new Float32Array(3);
const NO_FOG = { start: 1e6, end: 2e6 };

/** Draws voxel model instances. Each model is meshed once and shared by all its instances. */
export class ModelRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly shader: Shader;
  private readonly meshes = new Map<VoxelModel, GpuMesh>();
  private readonly instances = new Set<ModelInstance>();
  private readonly matrix = new Float32Array(16);

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.shader = new Shader(gl, MODEL_VERTEX, MODEL_FRAGMENT);
  }

  add(instance: ModelInstance): ModelInstance {
    this.instances.add(instance);
    return instance;
  }

  remove(instance: ModelInstance): void {
    this.instances.delete(instance);
  }

  /** Draws every visible instance on one layer. */
  draw(camera: Camera, fog: Fog, layer: ModelLayer): void {
    const { shader, matrix } = this;
    let started = false;

    for (const instance of this.instances) {
      if (!instance.visible || instance.layer !== layer) continue;
      if (!started) {
        started = true;
        shader.use();
        shader.setVec3('u_fogColor', fog.color);
        if (layer === 'world') {
          shader.setMat4('u_viewProjection', camera.viewProjection);
          shader.setVec3('u_cameraPosition', camera.position);
          shader.setVec2('u_fogRange', fog.start, fog.end);
        } else {
          // View layer: positions are already relative to the camera.
          shader.setMat4('u_viewProjection', camera.projection);
          shader.setVec3('u_cameraPosition', ORIGIN);
          shader.setVec2('u_fogRange', NO_FOG.start, NO_FOG.end);
        }
      }

      mat4.fromTranslation(matrix, instance.position);
      mat4.rotateY(matrix, matrix, instance.yaw);
      mat4.rotateX(matrix, matrix, instance.pitch);
      mat4.rotateZ(matrix, matrix, instance.roll);
      if (instance.scale !== 1) {
        mat4.scale(matrix, matrix, [instance.scale, instance.scale, instance.scale]);
      }
      shader.setMat4('u_model', matrix);
      this.meshFor(instance.model).draw();
    }
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) mesh.dispose();
    this.meshes.clear();
    this.shader.dispose();
  }

  private meshFor(model: VoxelModel): GpuMesh {
    let mesh = this.meshes.get(model);
    if (!mesh) {
      mesh = new GpuMesh(this.gl, meshVoxelModel(model));
      this.meshes.set(model, mesh);
    }
    return mesh;
  }
}

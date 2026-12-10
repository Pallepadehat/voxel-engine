import { mat4 } from 'gl-matrix';

const UP = new Float32Array([0, 1, 0]);
const MAX_PITCH = Math.PI / 2 - 0.01;
const target = new Float32Array(3);

export class Camera {
  readonly position = new Float32Array(3);
  /** Rotation around Y, in radians. 0 looks down -Z. */
  yaw = 0;
  /** Up/down rotation, in radians. Clamped so the view never flips. */
  pitch = 0;

  fov = Math.PI / 3;
  aspect = 1;
  near = 0.1;
  far = 1000;

  readonly view = new Float32Array(16);
  readonly projection = new Float32Array(16);
  readonly viewProjection = new Float32Array(16);

  /** Unit vector the camera is looking along. */
  getForward(out = new Float32Array(3)): Float32Array {
    const cosPitch = Math.cos(this.pitch);
    out[0] = -Math.sin(this.yaw) * cosPitch;
    out[1] = Math.sin(this.pitch);
    out[2] = -Math.cos(this.yaw) * cosPitch;
    return out;
  }

  /** Called by the renderer once per frame. */
  updateMatrices(): void {
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
    this.getForward(target);
    target[0] += this.position[0];
    target[1] += this.position[1];
    target[2] += this.position[2];

    mat4.perspective(this.projection, this.fov, this.aspect, this.near, this.far);
    mat4.lookAt(this.view, this.position, target, UP);
    mat4.multiply(this.viewProjection, this.projection, this.view);
  }
}

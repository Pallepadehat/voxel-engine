import type { Engine, System } from '@voxel/engine';

/** Creative-mode flying: WASD to move, Space/C for up/down, Shift to go faster. */
export class FlyController implements System {
  readonly name = 'fly-controller';
  /** Meters per second. */
  speed = 6;
  boostMultiplier = 4;
  sensitivity = 0.0025;

  init({ canvas, input }: Engine): void {
    canvas.addEventListener('click', () => input.lockPointer());
  }

  frame(_dt: number, { camera, input }: Engine): void {
    camera.yaw -= input.mouseDX * this.sensitivity;
    camera.pitch -= input.mouseDY * this.sensitivity;
  }

  update(dt: number, { camera, input }: Engine): void {
    const forwardX = -Math.sin(camera.yaw);
    const forwardZ = -Math.cos(camera.yaw);

    let x = 0;
    let y = 0;
    let z = 0;
    if (input.isDown('KeyW')) {
      x += forwardX;
      z += forwardZ;
    }
    if (input.isDown('KeyS')) {
      x -= forwardX;
      z -= forwardZ;
    }
    if (input.isDown('KeyD')) {
      x -= forwardZ;
      z += forwardX;
    }
    if (input.isDown('KeyA')) {
      x += forwardZ;
      z -= forwardX;
    }
    if (input.isDown('Space')) y += 1;
    if (input.isDown('KeyC')) y -= 1;

    const length = Math.hypot(x, y, z);
    if (length === 0) return;

    const boost = input.isDown('ShiftLeft') ? this.boostMultiplier : 1;
    const step = (this.speed * boost * dt) / length;
    camera.position[0] += x * step;
    camera.position[1] += y * step;
    camera.position[2] += z * step;
  }
}

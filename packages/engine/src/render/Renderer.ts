import type { World } from '../world/World';
import type { Camera } from './Camera';
import { WorldRenderer } from './WorldRenderer';

export type Color = readonly [r: number, g: number, b: number];

export interface RendererOptions {
  /** Background and fog color. */
  skyColor?: Color;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  readonly worldRenderer: WorldRenderer;
  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, world: World, options: RendererOptions = {}) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is not supported in this browser');

    this.gl = gl;
    this.canvas = canvas;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    this.worldRenderer = new WorldRenderer(gl, world);
    this.setSkyColor(options.skyColor ?? [0.53, 0.75, 0.95]);
  }

  setSkyColor([r, g, b]: Color): void {
    this.gl.clearColor(r, g, b, 1);
    this.worldRenderer.fogColor.set([r, g, b]); // fog fades into the sky
  }

  render(camera: Camera): void {
    this.resizeToDisplay(camera);
    camera.updateMatrices();
    this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
    this.worldRenderer.draw(camera);
  }

  dispose(): void {
    this.worldRenderer.dispose();
  }

  private resizeToDisplay(camera: Camera): void {
    const dpr = Math.min(window.devicePixelRatio, 2);
    const width = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
    camera.aspect = width / height;
  }
}

import type { ParticleSystem } from '../particles/ParticleSystem';
import type { World } from '../world/World';
import type { Camera } from './Camera';
import type { Fog } from './Fog';
import { ModelRenderer } from './ModelRenderer';
import { ParticleRenderer } from './ParticleRenderer';
import { WorldRenderer } from './WorldRenderer';

export type Color = readonly [r: number, g: number, b: number];

export interface RendererOptions {
  /** Background and fog color. */
  skyColor?: Color;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  readonly fog: Fog = { color: new Float32Array(3), start: 100, end: 200 };
  readonly worldRenderer: WorldRenderer;
  readonly particleRenderer: ParticleRenderer;
  /** Voxel models: props, pickups, held items. Add `ModelInstance`s here to draw them. */
  readonly models: ModelRenderer;

  private readonly canvas: HTMLCanvasElement;
  private readonly particles: ParticleSystem;

  constructor(
    canvas: HTMLCanvasElement,
    world: World,
    particles: ParticleSystem,
    options: RendererOptions = {},
  ) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is not supported in this browser');

    this.gl = gl;
    this.canvas = canvas;
    this.particles = particles;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    this.worldRenderer = new WorldRenderer(gl, world, this.fog);
    this.particleRenderer = new ParticleRenderer(gl, particles.capacity);
    this.models = new ModelRenderer(gl);
    this.setSkyColor(options.skyColor ?? [0.53, 0.75, 0.95]);
  }

  setSkyColor([r, g, b]: Color): void {
    this.gl.clearColor(r, g, b, 1);
    this.fog.color.set([r, g, b]); // fog fades into the sky
  }

  render(camera: Camera): void {
    this.resizeToDisplay(camera);
    camera.updateMatrices();
    this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
    this.worldRenderer.draw(camera);
    this.particleRenderer.draw(camera, this.particles, this.fog);
    this.models.draw(camera, this.fog, 'world');
    // View-layer models (held items) draw on top of everything else.
    this.gl.clear(this.gl.DEPTH_BUFFER_BIT);
    this.models.draw(camera, this.fog, 'view');
  }

  dispose(): void {
    this.worldRenderer.dispose();
    this.particleRenderer.dispose();
    this.models.dispose();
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

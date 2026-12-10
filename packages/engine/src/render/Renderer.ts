import type { ParticleSystem } from '../particles/ParticleSystem';
import type { World } from '../world/World';
import type { Camera } from './Camera';
import type { Fog } from './Fog';
import { Lighting } from './Lighting';
import { LightingUniforms } from './LightingUniforms';
import { ModelRenderer } from './ModelRenderer';
import { ParticleRenderer } from './ParticleRenderer';
import { ShadowMap } from './ShadowMap';
import { SkyRenderer } from './SkyRenderer';
import { WorldRenderer } from './WorldRenderer';

export type Color = readonly [r: number, g: number, b: number];

export interface RendererOptions {
  /** Horizon and fog color. The sky gradient is derived from it. */
  skyColor?: Color;
  /** Shadow map resolution. Higher is sharper and slower. Default: 2048 */
  shadowMapSize?: number;
}

/**
 * Draws a frame: sun shadows, sky, world, particles, then models.
 * Tweak the look through `lighting` (sun, sky, exposure, shadows) and `fog`.
 */
export class Renderer {
  readonly gl: WebGL2RenderingContext;
  readonly fog: Fog = { color: new Float32Array(3), start: 100, end: 200 };
  readonly lighting = new Lighting();
  readonly worldRenderer: WorldRenderer;
  readonly particleRenderer: ParticleRenderer;
  /** Voxel models: props, pickups, held items. Add `ModelInstance`s here to draw them. */
  readonly models: ModelRenderer;
  readonly shadowMap: ShadowMap;

  private readonly canvas: HTMLCanvasElement;
  private readonly particles: ParticleSystem;
  private readonly sky: SkyRenderer;
  private readonly uniforms: LightingUniforms;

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

    this.worldRenderer = new WorldRenderer(gl, world);
    this.particleRenderer = new ParticleRenderer(gl, particles.capacity);
    this.models = new ModelRenderer(gl);
    this.shadowMap = new ShadowMap(gl, options.shadowMapSize);
    this.sky = new SkyRenderer(gl);
    this.uniforms = new LightingUniforms(this.lighting, this.shadowMap, this.fog);
    this.setSkyColor(options.skyColor ?? [0.68, 0.84, 0.98]);
  }

  setSkyColor(color: Color): void {
    this.lighting.setSkyColor(color);
    this.fog.color.set(color); // fog fades into the horizon
  }

  render(camera: Camera): void {
    const { gl, lighting } = this;
    camera.updateMatrices();
    this.worldRenderer.update();
    this.uniforms.update();

    if (lighting.shadows) {
      this.shadowMap.update(camera, lighting);
      this.shadowMap.begin();
      this.worldRenderer.drawShadows(this.shadowMap);
      this.models.drawShadows(this.shadowMap);
      this.shadowMap.end();
    }

    this.resizeToDisplay(camera);
    camera.updateMatrices(); // the aspect ratio may have changed
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.sky.draw(camera, lighting);

    this.shadowMap.bindTexture();
    this.worldRenderer.draw(camera, this.uniforms);
    this.particleRenderer.draw(camera, this.particles, this.uniforms);
    this.models.draw(camera, this.uniforms, 'world');
    // View-layer models (held items) draw on top of everything else.
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.models.draw(camera, this.uniforms, 'view');
  }

  dispose(): void {
    this.worldRenderer.dispose();
    this.particleRenderer.dispose();
    this.models.dispose();
    this.shadowMap.dispose();
    this.sky.dispose();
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

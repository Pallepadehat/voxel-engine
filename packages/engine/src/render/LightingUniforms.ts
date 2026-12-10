import type { RGB } from '../world/BlockRegistry';
import type { Fog } from './Fog';
import type { Lighting } from './Lighting';
import type { Shader } from './Shader';
import { SHADOW_TEXTURE_UNIT, type ShadowMap } from './ShadowMap';

/** Uploads the uniforms declared in `LIGHTING_GLSL`. Values are prepared once per frame. */
export class LightingUniforms {
  private readonly lighting: Lighting;
  private readonly shadowMap: ShadowMap;
  private readonly fog: Fog;
  private readonly sun = new Float32Array(3);
  private readonly sky = new Float32Array(3);
  private readonly ground = new Float32Array(3);

  constructor(lighting: Lighting, shadowMap: ShadowMap, fog: Fog) {
    this.lighting = lighting;
    this.shadowMap = shadowMap;
    this.fog = fog;
  }

  /** Converts colors to linear light. Call once per frame. */
  update(): void {
    const { lighting } = this;
    toLinear(this.sun, lighting.sunColor, lighting.sunIntensity);
    toLinear(this.sky, lighting.skyLight, lighting.skyIntensity);
    toLinear(this.ground, lighting.groundLight, lighting.groundIntensity);
  }

  apply(shader: Shader): void {
    const { lighting, shadowMap, fog } = this;
    shader.setVec3('u_sunDirection', lighting.sunDirection);
    shader.setVec3('u_sunLight', this.sun);
    shader.setVec3('u_skyLight', this.sky);
    shader.setVec3('u_groundLight', this.ground);
    shader.setFloat('u_exposure', lighting.exposure);
    shader.setInt('u_shadowMap', SHADOW_TEXTURE_UNIT);
    shader.setMat4('u_shadowMatrix', shadowMap.matrix);
    shader.setVec3Values(
      'u_shadowParams',
      lighting.shadows ? 1 : 0,
      shadowMap.texelSize * 1.5,
      1 / shadowMap.size,
    );
    shader.setVec3('u_fogColor', fog.color);
    shader.setVec2('u_fogRange', fog.start, fog.end);
  }
}

function toLinear(out: Float32Array, color: RGB, intensity: number): void {
  for (let i = 0; i < 3; i++) out[i] = color[i] ** 2.2 * intensity;
}

import type { RGB } from '../world/BlockRegistry';

/**
 * Sun, sky and exposure settings shared by every renderer. Colors are written the way they
 * look on screen (sRGB); the shaders convert them to linear light for the math.
 */
export class Lighting {
  /** Unit vector pointing toward the sun. Set it with `setSun`. */
  readonly sunDirection = new Float32Array([0, 1, 0]);
  sunColor: RGB = [1, 0.94, 0.84];
  sunIntensity = 1.15;

  /** Ambient light from the sky, hitting faces that point up. */
  skyLight: RGB = [0.68, 0.8, 1];
  skyIntensity = 0.62;
  /** Ambient light bounced off the ground, hitting faces that point down. */
  groundLight: RGB = [0.6, 0.52, 0.42];
  groundIntensity = 0.25;

  /** Brightness before tone mapping. */
  exposure = 0.92;

  /** The sky gradient. Fog fades into `horizonColor`. */
  zenithColor: RGB = [0.3, 0.52, 0.9];
  horizonColor: RGB = [0.68, 0.84, 0.98];
  clouds = true;
  /** 0 = clear sky, 1 = overcast. */
  cloudCover = 0.45;

  shadows = true;
  /** Shadows are drawn this many meters around the camera; beyond it, everything is lit. */
  shadowDistance = 32;

  constructor() {
    this.setSun(2.2, 0.75);
  }

  /**
   * Places the sun. `azimuth`: radians around the vertical axis (0 = toward -z).
   * `elevation`: radians above the horizon.
   */
  setSun(azimuth: number, elevation: number): void {
    const flat = Math.cos(elevation);
    this.sunDirection[0] = -Math.sin(azimuth) * flat;
    this.sunDirection[1] = Math.sin(elevation);
    this.sunDirection[2] = -Math.cos(azimuth) * flat;
  }

  /** Sets the horizon (and fog) color, and derives a deeper zenith from it. */
  setSkyColor([r, g, b]: RGB): void {
    this.horizonColor = [r, g, b];
    this.zenithColor = [r * 0.45, g * 0.62, Math.min(1, b * 0.94)];
  }
}

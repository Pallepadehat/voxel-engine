import type { Engine } from './Engine';

/**
 * Systems are how games plug behaviour into the engine:
 * player controllers, tools, physics, AI, UI and so on.
 */
export interface System {
  readonly name: string;
  init?(engine: Engine): void;
  /** Fixed timestep (60 Hz). Gameplay and physics go here. */
  update?(dt: number, engine: Engine): void;
  /**
   * Once per rendered frame. Camera look and visual-only work go here.
   * `alpha` (0..1) is how far we are between the last fixed update and the next one:
   * use it to interpolate positions so movement looks smooth on high-refresh screens.
   */
  frame?(dt: number, engine: Engine, alpha: number): void;
  dispose?(engine: Engine): void;
}

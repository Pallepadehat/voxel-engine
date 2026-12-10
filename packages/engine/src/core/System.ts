import type { Engine } from './Engine';

/**
 * Systems are how games plug behaviour into the engine:
 * player controllers, physics, AI, UI and so on.
 */
export interface System {
  readonly name: string;
  init?(engine: Engine): void;
  /** Fixed timestep (60 Hz). Gameplay and physics go here. */
  update?(dt: number, engine: Engine): void;
  /** Once per rendered frame. Camera look and visual-only work go here. */
  frame?(dt: number, engine: Engine): void;
  dispose?(engine: Engine): void;
}

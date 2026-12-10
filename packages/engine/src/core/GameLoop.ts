export interface LoopCallbacks {
  /** Fixed timestep: deterministic gameplay and physics. */
  update(dt: number): void;
  /** Once per display frame. `alpha` = progress (0..1) toward the next fixed update. */
  render(frameDt: number, alpha: number): void;
}

/** Fixed-timestep loop ("Fix Your Timestep!", Glenn Fiedler). */
export class GameLoop {
  private readonly callbacks: LoopCallbacks;
  private readonly step: number;
  private accumulator = 0;
  private lastTime = 0;
  private frameId = 0;
  private running = false;

  constructor(callbacks: LoopCallbacks, stepSeconds = 1 / 60) {
    this.callbacks = callbacks;
    this.step = stepSeconds;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    // Clamp so a background tab doesn't trigger thousands of catch-up updates.
    const frameDt = Math.min((now - this.lastTime) / 1000, 0.25);
    this.lastTime = now;
    this.accumulator += frameDt;

    while (this.accumulator >= this.step) {
      this.callbacks.update(this.step);
      this.accumulator -= this.step;
    }

    this.callbacks.render(frameDt, this.accumulator / this.step);
    this.frameId = requestAnimationFrame(this.tick);
  };
}

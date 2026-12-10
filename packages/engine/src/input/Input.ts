/** Keyboard + mouse state, polled by systems. */
export class Input {
  /** Mouse movement since the last frame (only while the pointer is locked). */
  mouseDX = 0;
  mouseDY = 0;

  private readonly element: HTMLElement;
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly abort = new AbortController();

  constructor(element: HTMLElement) {
    this.element = element;
    const { signal } = this.abort;

    window.addEventListener(
      'keydown',
      (e) => {
        if (!e.repeat) this.pressed.add(e.code);
        this.held.add(e.code);
      },
      { signal },
    );
    window.addEventListener('keyup', (e) => this.held.delete(e.code), { signal });
    window.addEventListener('blur', () => this.held.clear(), { signal });
    document.addEventListener(
      'mousemove',
      (e) => {
        if (!this.pointerLocked) return;
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      },
      { signal },
    );
  }

  /** Key is currently held. Uses `KeyboardEvent.code`, e.g. "KeyW", "Space". */
  isDown(code: string): boolean {
    return this.held.has(code);
  }

  /** Key went down since the last fixed update. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  get pointerLocked(): boolean {
    return document.pointerLockElement === this.element;
  }

  lockPointer(): void {
    // Older browsers return undefined instead of a promise.
    this.element.requestPointerLock()?.catch(() => undefined);
  }

  /** @internal Called by the engine after each fixed update. */
  endUpdate(): void {
    this.pressed.clear();
  }

  /** @internal Called by the engine after each rendered frame. */
  endFrame(): void {
    this.mouseDX = 0;
    this.mouseDY = 0;
  }

  dispose(): void {
    this.abort.abort(); // removes every listener at once
  }
}

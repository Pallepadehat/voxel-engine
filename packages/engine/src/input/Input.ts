/** Keyboard + mouse state, polled by systems. */
export class Input {
  /** Mouse movement since the last frame (only while the pointer is locked). */
  mouseDX = 0;
  mouseDY = 0;
  /**
   * Mouse wheel notches since the last fixed update: positive = scrolled down, negative = up.
   * Only counted while the pointer is locked or over the element.
   */
  wheel = 0;

  private readonly element: HTMLElement;
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly buttonsHeld = new Set<number>();
  private readonly buttonsPressed = new Set<number>();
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
    window.addEventListener(
      'blur',
      () => {
        this.held.clear();
        this.buttonsHeld.clear();
      },
      { signal },
    );
    document.addEventListener(
      'mousemove',
      (e) => {
        if (!this.pointerLocked) return;
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      },
      { signal },
    );
    // While the pointer is locked, mouse events target the document, not the element.
    document.addEventListener(
      'mousedown',
      (e) => {
        if (!this.pointerLocked && e.target !== element) return;
        this.buttonsHeld.add(e.button);
        this.buttonsPressed.add(e.button);
      },
      { signal },
    );
    window.addEventListener('mouseup', (e) => this.buttonsHeld.delete(e.button), { signal });
    document.addEventListener(
      'wheel',
      (e) => {
        if (!this.pointerLocked && e.target !== element) return;
        if (e.deltaY !== 0) this.wheel += Math.sign(e.deltaY);
      },
      { signal, passive: true },
    );
    element.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }

  /** Key is currently held. Uses `KeyboardEvent.code`, e.g. "KeyW", "Space". */
  isDown(code: string): boolean {
    return this.held.has(code);
  }

  /** Key went down since the last fixed update. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Mouse button is held. 0 = left, 1 = middle, 2 = right. */
  isMouseDown(button = 0): boolean {
    return this.buttonsHeld.has(button);
  }

  /** Mouse button went down since the last fixed update. */
  wasMousePressed(button = 0): boolean {
    return this.buttonsPressed.has(button);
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
    this.buttonsPressed.clear();
    this.wheel = 0;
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

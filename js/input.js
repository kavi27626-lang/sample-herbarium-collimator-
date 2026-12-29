/**
 * Handles keyboard input state and exposes clean movement queries.
 */
class InputHandler {
  constructor() {
    this.keys = new Set();
    this.onPauseToggle = null;
    this.onRotateCW = null;
    this.onRotateCCW = null;
    this.onSelectNext = null;
    this.onSlideNode = null;

    window.addEventListener("keydown", (event) => this.handleKeyDown(event));
    window.addEventListener("keyup", (event) => this.handleKeyUp(event));
    window.addEventListener("blur", () => this.keys.clear());
  }

  handleKeyDown(event) {
    const code = event.code;

    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)
    ) {
      event.preventDefault();
    }

    if ((code === "KeyP" || code === "Escape") && !event.repeat) {
      if (typeof this.onPauseToggle === "function") {
        this.onPauseToggle();
      }
      return;
    }

    if ((code === "KeyE" || code === "Space") && !event.repeat) {
      if (typeof this.onRotateCW === "function") {
        this.onRotateCW();
      }
      return;
    }

    if (code === "KeyQ" && !event.repeat) {
      if (typeof this.onRotateCCW === "function") {
        this.onRotateCCW();
      }
      return;
    }

    if (code === "Tab" && !event.repeat) {
      event.preventDefault();
      if (typeof this.onSelectNext === "function") {
        this.onSelectNext();
      }
      return;
    }

    if (!event.repeat && typeof this.onSlideNode === "function") {
      if (code === "KeyI") { this.onSlideNode(0, -1); return; }
      if (code === "KeyK") { this.onSlideNode(0, 1); return; }
      if (code === "KeyJ") { this.onSlideNode(-1, 0); return; }
      if (code === "KeyL") { this.onSlideNode(1, 0); return; }
    }

    this.keys.add(code);
  }

  handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  getMovementVector() {
    let x = 0;
    let y = 0;

    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) x -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) x += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) y -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) y += 1;

    // Normalize diagonal movement so speed remains consistent
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }

    return { x, y };
  }
}

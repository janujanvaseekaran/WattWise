const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyQ: 'rewind',
  KeyE: 'interact',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyR: 'restart',
  KeyV: 'devvision',
  Escape: 'pause',
  Space: 'confirm',
  Enter: 'confirm',
};

const PREVENT = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'KeyQ',
  'KeyE',
  'KeyR',
  'Tab',
]);

/**
 * Keyboard state with edge detection.
 * `held` is continuous state; `pressed` holds one-shot presses that are
 * consumed exactly once by the simulation (important because a single frame
 * can run several fixed steps).
 */
export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.attached = false;
    this.target = null;
    this._onKeyDown = this.handleKeyDown.bind(this);
    this._onKeyUp = this.handleKeyUp.bind(this);
    this._onBlur = this.releaseAll.bind(this);
  }

  attach(target = window) {
    if (this.attached) return;
    this.target = target;
    target.addEventListener('keydown', this._onKeyDown, { passive: false });
    target.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.attached = true;
  }

  detach() {
    if (!this.attached) return;
    this.target.removeEventListener('keydown', this._onKeyDown);
    this.target.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.releaseAll();
    this.attached = false;
    this.target = null;
  }

  handleKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (PREVENT.has(event.code)) event.preventDefault();
    if (!event.repeat && !this.held.has(action)) this.pressed.add(action);
    this.held.add(action);
  }

  handleKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) this.held.delete(action);
  }

  releaseAll() {
    this.held.clear();
    this.pressed.clear();
  }

  isDown(action) {
    return this.held.has(action);
  }

  /** Returns true once per physical press. */
  consume(action) {
    if (!this.pressed.has(action)) return false;
    this.pressed.delete(action);
    return true;
  }

  /** Drop unconsumed edge events at the end of a rendered frame. */
  endFrame() {
    this.pressed.clear();
  }

  /* ------------------------------------------------- virtual (touch) input */

  /** Hold or release an action from the on-screen controls. */
  setVirtual(action, down) {
    if (!action) return;
    if (down) {
      if (!this.held.has(action)) this.pressed.add(action);
      this.held.add(action);
    } else {
      this.held.delete(action);
    }
  }

  /** Fire a one-shot action from the on-screen controls. */
  tap(action) {
    if (action) this.pressed.add(action);
  }

  /**
   * Drive movement from the demo director. Passing null releases everything,
   * so a player's held keys can never fight the scripted run.
   */
  setDemoActions(actions) {
    const dirs = ['up', 'down', 'left', 'right'];
    for (const dir of dirs) {
      const active = actions ? actions.has(dir) : false;
      if (active) {
        if (!this.held.has(dir)) this.pressed.add(dir);
        this.held.add(dir);
      } else {
        this.held.delete(dir);
      }
    }
    this.held.delete('dash');
  }
}

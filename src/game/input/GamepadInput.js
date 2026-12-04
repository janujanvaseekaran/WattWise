const DEADZONE = 0.34;

/** Standard Gamepad API button indices (PS5 DualSense and Xbox share them). */
const BUTTON = {
  A: 0, // Cross / A
  B: 1, // Circle / B
  X: 2, // Square / X
  Y: 3, // Triangle / Y
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
};

function classify(id) {
  const name = (id || '').toLowerCase();
  if (name.includes('dualsense')) return { kind: 'PS5', label: 'DualSense' };
  if (name.includes('dualshock') || name.includes('playstation') || name.includes('054c')) {
    return { kind: 'PLAYSTATION', label: 'PlayStation Controller' };
  }
  if (name.includes('xbox') || name.includes('xinput') || name.includes('045e')) {
    return { kind: 'XBOX', label: 'Xbox Controller' };
  }
  return { kind: 'GAMEPAD', label: 'Gamepad' };
}

/**
 * Native Gamepad API bridge.
 *
 * It polls the first connected pad and feeds the exact same Input state machine
 * the keyboard and touch controls use, so controller play needs no changes to
 * gameplay code. Edges are detected here because the API only exposes levels.
 */
export class GamepadInput {
  constructor() {
    this.index = null;
    this.connected = false;
    this.label = '';
    this.kind = '';
    this.prev = [];
    this.lastPadId = '';
  }

  get supported() {
    return typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
  }

  findPad() {
    if (!this.supported) return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    for (const pad of pads) {
      if (pad && pad.connected) return pad;
    }
    return null;
  }

  /** Read one frame of controller state into the shared Input object. */
  poll(input) {
    const pad = this.findPad();
    if (!pad) {
      if (this.connected) {
        this.connected = false;
        this.index = null;
        this.prev = [];
        this.label = '';
        this.kind = '';
        // release anything the pad was holding so an unplug cannot pin movement
        for (const dir of ['up', 'down', 'left', 'right']) input.setVirtual(dir, false);
      }
      return;
    }

    if (pad.index !== this.index || pad.id !== this.lastPadId) {
      this.index = pad.index;
      this.lastPadId = pad.id;
      const meta = classify(pad.id);
      this.connected = true;
      this.label = meta.label;
      this.kind = meta.kind;
      this.prev = [];
    }

    const pressed = (index) => Boolean(pad.buttons[index] && pad.buttons[index].pressed);
    const edge = (index) => pressed(index) && !this.prev[index];

    // analog stick + d-pad -> movement actions
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    const left = ax < -DEADZONE || pressed(BUTTON.LEFT);
    const right = ax > DEADZONE || pressed(BUTTON.RIGHT);
    const up = ay < -DEADZONE || pressed(BUTTON.UP);
    const down = ay > DEADZONE || pressed(BUTTON.DOWN);
    input.setVirtual('left', left);
    input.setVirtual('right', right);
    input.setVirtual('up', up);
    input.setVirtual('down', down);

    if (edge(BUTTON.X) || edge(BUTTON.LB)) input.tap('rewind');
    if (edge(BUTTON.A)) {
      input.tap('interact');
      input.tap('confirm');
    }
    if (edge(BUTTON.B) || edge(BUTTON.RB) || edge(BUTTON.RT)) input.tap('dash');
    if (edge(BUTTON.Y)) input.tap('devvision');
    if (edge(BUTTON.START)) input.tap('pause');
    if (edge(BUTTON.BACK)) input.tap('restart');

    this.prev = Array.from(pad.buttons || [], (button) => Boolean(button && button.pressed));
  }

  status() {
    return {
      connected: this.connected,
      label: this.label,
      kind: this.kind,
    };
  }

  /** Best-effort haptics; silently ignored where the pad has no actuator. */
  pulse(strong = 0.5, weak = 0.8, duration = 160) {
    const pad = this.findPad();
    if (!pad) return;
    try {
      if (pad.vibrationActuator && pad.vibrationActuator.playEffect) {
        pad.vibrationActuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          strongMagnitude: strong,
          weakMagnitude: weak,
        });
      } else if (typeof pad.hapticActuators !== 'undefined' && pad.hapticActuators[0]) {
        pad.hapticActuators[0].pulse(strong, duration);
      }
    } catch {
      // Haptics are optional polish; never let them break the loop.
    }
  }
}

export default GamepadInput;

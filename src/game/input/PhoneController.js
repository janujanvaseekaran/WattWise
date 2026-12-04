const WATCHDOG_MS = 700;
const DIRECTIONS = ['up', 'down', 'left', 'right'];
const ACTIONS = ['rewind', 'interact', 'dash'];

/**
 * Desktop half of the wireless phone controller.
 *
 * It listens on the dev-server relay (Server-Sent Events) and feeds the phone's
 * pad state into the same Input state machine the keyboard, touch controls and
 * gamepad use, so gameplay code stays untouched. Button edges arrive as
 * monotonic press counters, which survive packets that land between frames.
 * If the phone goes silent (screen lock, Wi-Fi drop, tab closed) every held
 * direction is released, so the player never keeps walking on a dead link.
 */
export class PhoneController {
  constructor() {
    this.session = '';
    this.source = null;
    this.input = null;
    this.latest = null;
    this.lastPacket = 0;
    this.linked = false;
    this.heldDirs = new Set();
    this.seenPresses = { rewind: 0, interact: 0, dash: 0 };
  }

  get supported() {
    return typeof window !== 'undefined' && typeof window.EventSource === 'function';
  }

  /** Open the desktop end of a session. Returns false when unavailable. */
  connect(session) {
    this.disconnect();
    if (!this.supported || !session) return false;
    this.session = session;
    const source = new EventSource(`/__phone/stream?session=${encodeURIComponent(session)}`);
    source.onmessage = (event) => {
      let packet = null;
      try {
        packet = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!packet || typeof packet !== 'object') return;
      this.latest = packet;
      this.lastPacket = performance.now();
    };
    source.onerror = () => {
      this.linked = false;
    };
    this.source = source;
    return true;
  }

  disconnect() {
    if (this.source) this.source.close();
    this.source = null;
    this.session = '';
    this.latest = null;
    this.lastPacket = 0;
    this.linked = false;
    this.release();
    this.seenPresses = { rewind: 0, interact: 0, dash: 0 };
  }

  /** Called once per rendered frame, next to the gamepad poll. */
  poll(input) {
    this.input = input;
    if (!this.source) return;

    if (performance.now() - this.lastPacket > WATCHDOG_MS) {
      this.linked = false;
      this.release();
      return;
    }
    if (!this.latest) return;
    this.linked = true;

    const dirs = this.latest.dirs || {};
    for (const dir of DIRECTIONS) {
      if (dirs[dir]) {
        input.setVirtual(dir, true);
        this.heldDirs.add(dir);
      } else if (this.heldDirs.delete(dir)) {
        input.setVirtual(dir, false);
      }
    }

    const presses = this.latest.presses || {};
    for (const action of ACTIONS) {
      const count = Number(presses[action]) || 0;
      if (count > this.seenPresses[action]) {
        this.seenPresses[action] = count;
        input.tap(action);
      }
    }
  }

  release() {
    if (this.input) {
      for (const dir of this.heldDirs) this.input.setVirtual(dir, false);
    }
    this.heldDirs.clear();
  }

  status() {
    return { linked: this.linked, session: this.session };
  }
}

export default PhoneController;

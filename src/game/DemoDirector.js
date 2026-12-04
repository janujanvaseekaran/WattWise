import { PHASE } from './constants.js';
import { dist } from './math.js';

const DEMO_SECONDS = 30;
const ARRIVE = 14;

/**
 * 30-second Quick Demo.
 *
 * A deterministic bot drives the real simulation through the signature loop —
 * press a plate, rewind, let the echo hold it, press the second plate, walk out
 * — using the same pathfinder the drones use and the same Input state machine
 * a player uses. Nothing is scripted as canned animation: the demo plays the
 * actual game.
 */
export class DemoDirector {
  constructor(engine) {
    this.engine = engine;
    this.active = false;
    this.phase = 'idle';
    this.t = 0;
    this.phaseTime = 0;
    this.caption = '';
    this.path = [];
    this.pathIndex = 0;
    this.repath = 0;
  }

  get total() {
    return DEMO_SECONDS;
  }

  get progress() {
    return Math.min(1, this.t / DEMO_SECONDS);
  }

  get stamp() {
    return `T+${String(Math.floor(this.t)).padStart(2, '0')}s`;
  }

  begin() {
    this.active = true;
    this.phase = 'toA';
    this.t = 0;
    this.phaseTime = 0;
    this.path = [];
    this.pathIndex = 0;
    this.repath = 0;
    this.caption = 'Engineer crosses the chamber to PLATE A';
  }

  cancel() {
    this.active = false;
    this.phase = 'idle';
    this.caption = '';
    this.engine?.input?.setDemoActions(null);
  }

  complete() {
    this.active = false;
    this.phase = 'complete';
    this.caption = 'Containment restored — demo complete.';
    this.engine?.input?.setDemoActions(null);
  }

  update(dt) {
    if (!this.active) return;
    if (this.engine.phase !== PHASE.PLAYING) return;

    this.t += dt;
    this.phaseTime += dt;
    if (this.t >= DEMO_SECONDS) {
      this.engine.abortDemo();
      return;
    }

    const level = this.engine.level;
    const [plateA, plateB] = level.plates;

    switch (this.phase) {
      case 'toA': {
        this.caption = `${this.stamp} · Engineer crosses the chamber to PLATE A`;
        if (this.navigate(dt, plateA)) {
          this.phase = 'holdA';
          this.phaseTime = 0;
        }
        break;
      }

      case 'holdA': {
        this.stop();
        this.caption = `${this.stamp} · PLATE A energised — recording the timeline`;
        if (this.phaseTime > 1 && this.engine.time.canRewind) {
          this.engine.rewind();
          this.phase = 'rewindBeat';
          this.phaseTime = 0;
          this.path = [];
        }
        break;
      }

      case 'rewindBeat': {
        this.stop();
        this.caption = `${this.stamp} · REWIND — the timeline folds and an echo replays your path`;
        if (this.phaseTime > 1.5) {
          this.phase = 'watchEcho';
          this.phaseTime = 0;
        }
        break;
      }

      case 'watchEcho': {
        this.stop();
        this.caption = `${this.stamp} · Echo holds PLATE A while the engineer returns to the present`;
        if (this.phaseTime > 1.8) {
          this.phase = 'toB';
          this.phaseTime = 0;
          this.path = [];
        }
        break;
      }

      case 'toB': {
        if (level.plates.every((plate) => plate.pressed)) {
          this.phase = 'gateHold';
          this.phaseTime = 0;
          this.path = [];
          break;
        }
        this.caption = `${this.stamp} · Engineer takes PLATE B while the echo holds PLATE A`;
        if (this.navigate(dt, plateB)) {
          this.phase = 'gateHold';
          this.phaseTime = 0;
          this.path = [];
        }
        break;
      }

      case 'gateHold': {
        this.stop();
        this.caption = `${this.stamp} · Both plates live — the containment gate unlocks`;
        if (this.phaseTime > 1.6) {
          this.phase = 'toExit';
          this.phaseTime = 0;
        }
        break;
      }

      case 'toExit': {
        this.caption = `${this.stamp} · Both plates live — the gate opens and the exit is clear`;
        if (level.door.open) {
          const z = level.exitZone;
          this.navigate(dt, { x: z.x + z.w / 2, y: z.y + z.h / 2 });
        } else {
          this.navigate(dt, plateB);
        }
        break;
      }

      default:
        break;
    }
  }

  /** Walk toward a world point; true once the player arrives. */
  navigate(dt, point) {
    const engine = this.engine;
    const player = engine.level.player;
    this.repath -= dt;

    if (this.repath <= 0 || this.path.length === 0) {
      this.path = engine.pathfinder.findPath(player.x, player.y, point.x, point.y);
      this.pathIndex = 0;
      this.repath = 0.45;
    }

    while (
      this.pathIndex < this.path.length &&
      dist(player.x, player.y, this.path[this.pathIndex].x, this.path[this.pathIndex].y) < ARRIVE
    ) {
      this.pathIndex += 1;
    }

    const node = this.path[this.pathIndex] || point;
    const dx = node.x - player.x;
    const dy = node.y - player.y;
    if (Math.hypot(dx, dy) < ARRIVE) {
      this.stop();
      return true;
    }

    const actions = new Set();
    if (dx > 4) actions.add('right');
    else if (dx < -4) actions.add('left');
    if (dy > 4) actions.add('down');
    else if (dy < -4) actions.add('up');
    engine.input.setDemoActions(actions);
    return false;
  }

  stop() {
    this.engine.input.setDemoActions(new Set());
  }
}

export default DemoDirector;

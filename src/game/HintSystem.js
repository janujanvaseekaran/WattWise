import { dist } from './math.js';

/**
 * Contextual advisory system.
 *
 * It reads the live simulation (drone states, plate occupancy, echo budget,
 * vitals) and produces one prioritised line of guidance plus a world-space
 * marker. Hints never change gameplay state — they only explain what the
 * simulation is already doing and what the next useful action is.
 */
const REFRESH = 0.3;

export class HintSystem {
  constructor() {
    this.timer = 0;
    this.advisory = null;
    this.marker = null;
  }

  reset() {
    this.timer = 0;
    this.advisory = null;
    this.marker = null;
  }

  /** Called once per fixed step; throttled so text does not flicker. */
  update(dt, engine) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = REFRESH;

    const result = this.evaluate(engine);
    this.advisory = result ? { text: result.text, tone: result.tone } : null;
    this.marker = result && result.marker ? result.marker : null;
    engine.advisory = this.advisory;
    engine.hint = this.marker;
  }

  evaluate(engine) {
    const level = engine.level;
    const player = level.player;
    if (!player || engine.demoActive) return null;

    const plates = level.plates;
    const unpressed = plates.filter((plate) => !plate.pressed);
    const heldLabels = plates.filter((plate) => plate.pressed).map((plate) => plate.label);
    const clones = level.clones.length;
    const chasing = level.drones.filter((drone) => drone.state === 'chase');
    const nearestChase = chasing.reduce(
      (best, drone) => (!best || dist(drone.x, drone.y, player.x, player.y) < best.d ? { d: dist(drone.x, drone.y, player.x, player.y), drone } : best),
      null,
    );

    // 1. Gate already open — only the exit matters.
    if (level.door.open) {
      const z = level.exitZone;
      return {
        text: 'Containment gate open — reach the exit bay to stabilise the sector.',
        tone: 'success',
        marker: { x: z.x + z.w / 2, y: z.y + z.h / 2, kind: 'exit' },
      };
    }

    // 2. A drone is actively hunting the player.
    if (nearestChase && nearestChase.d < 300) {
      return {
        text: 'Drone locked on — break line of sight behind the reactor, then dash clear.',
        tone: 'alert',
        marker: { x: nearestChase.drone.x, y: nearestChase.drone.y, kind: 'threat' },
      };
    }

    // 3. Vitals critical.
    if (player.health <= 32) {
      return {
        text: 'Vitals critical — retreat from the patrol routes and let the drone search elsewhere.',
        tone: 'warn',
        marker: null,
      };
    }

    // 4. Standing on a plate is the exact moment to rewind.
    const standingOn = plates.find((plate) => plate.isOccupiedBy(player));
    if (standingOn && clones === 0) {
      const marker = { x: standingOn.x, y: standingOn.y, kind: 'echo' };
      if (!engine.time.isLongEnough) {
        return {
          text: `Hold ${standingOn.label} a moment — the recording needs a little more time before it can be archived.`,
          tone: 'info',
          marker,
        };
      }
      return {
        text: `${standingOn.label} energised — press Q now to rewind and leave an echo holding it.`,
        tone: 'echo',
        marker,
      };
    }

    // 5. Optional core within reach.
    const core = level.cores.find(
      (item) => !item.collected && player.distanceTo(item.x, item.y) < 110,
    );
    if (core) {
      return {
        text: 'Auxiliary core in range — press E to recover it and raise reactor integrity.',
        tone: 'info',
        marker: { x: core.x, y: core.y, kind: 'core' },
      };
    }

    // 6. Plates remain — explain the cooperation step.
    if (unpressed.length > 0) {
      const target = this.nearest(player, unpressed);
      if (clones === 0) {
        return {
          text: `${target.label} must stay pressed — step onto it, then rewind to clone yourself.`,
          tone: 'info',
          marker: { x: target.x, y: target.y, kind: 'plate' },
        };
      }

      const held = heldLabels.length ? `${heldLabels.join(' + ')} held` : 'echoes deployed';
      if (unpressed.length === 1) {
        return {
          text: `${held}. Reach ${target.label} yourself — it is the last circuit.`,
          tone: 'echo',
          marker: { x: target.x, y: target.y, kind: 'plate' },
        };
      }
      return {
        text: `${held}. ${target.label} still needs you — rewind again once it is pressed.`,
        tone: 'echo',
        marker: { x: target.x, y: target.y, kind: 'plate' },
      };
    }

    // 7. Rewind refused for a concrete reason.
    if (engine.time.blockReason) {
      return {
        text: engine.time.blockReason,
        tone: 'warn',
        marker: null,
      };
    }

    // 8. Idle nudge.
    if (!player.moving && engine.idleTime > 6) {
      return {
        text: 'Sequence tip: plate, rewind, repeat — each echo holds the switch you already touched.',
        tone: 'info',
        marker: null,
      };
    }

    return null;
  }

  nearest(player, plates) {
    let best = plates[0];
    let bestDist = Infinity;
    for (const plate of plates) {
      const d = player.distanceTo(plate.x, plate.y);
      if (d < bestDist) {
        best = plate;
        bestDist = d;
      }
    }
    return best;
  }
}

export default HintSystem;

import { Entity } from './Entity.js';
import { damp, clamp } from '../math.js';

/**
 * Abstract interactive world object.
 * Adds activation state and the interaction contract (`interact`) that the
 * engine dispatches to whatever the player is standing next to.
 */
export class InteractiveObject extends Entity {
  constructor(options = {}) {
    super({ layer: 1, ...options });
    this.active = false;
    this.highlight = 0;
    this.interactable = false;
  }

  reset() {
    this.active = false;
    this.highlight = 0;
  }

  setActive(value) {
    this.active = Boolean(value);
  }

  /** Default: nothing happens. Subclasses override. */
  interact(_ctx) {
    return false;
  }

  update(dt, _ctx) {
    this.highlight = damp(this.highlight, this.active ? 1 : 0, 12, dt);
  }

  /** Small helper so every object eases its glow the same way. */
  glowLevel(dt, target, speed = 10) {
    return clamp(damp(this.highlight, target, speed, dt), 0, 1);
  }
}

export default InteractiveObject;

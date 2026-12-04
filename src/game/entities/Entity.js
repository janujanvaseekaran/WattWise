import { overlap } from '../math.js';

let NEXT_ID = 1;

/**
 * Abstract base for everything that lives in the world.
 * Provides identity, an axis-aligned bounding box and the polymorphic
 * update/draw contract the engine drives every step.
 */
export class Entity {
  constructor({ x = 0, y = 0, w = 24, h = 24, layer = 1 } = {}) {
    this.id = NEXT_ID++;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.layer = layer;
    this.alive = true;
  }

  get left() {
    return this.x - this.w / 2;
  }

  get right() {
    return this.x + this.w / 2;
  }

  get top() {
    return this.y - this.h / 2;
  }

  get bottom() {
    return this.y + this.h / 2;
  }

  get rect() {
    return { left: this.left, right: this.right, top: this.top, bottom: this.bottom };
  }

  intersects(other) {
    return overlap(this, other);
  }

  /** Distance from this entity's centre to a point. */
  distanceTo(px, py) {
    return Math.hypot(px - this.x, py - this.y);
  }

  // --- contract implemented by subclasses -------------------------------
  update(_dt, _ctx) {}

  draw(_ctx, _time) {}

  reset() {}
}

export default Entity;

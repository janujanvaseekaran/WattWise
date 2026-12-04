import { WORLD } from '../constants.js';
import { clamp, damp } from '../math.js';

/**
 * Smooth cinematic camera.
 * The logical world is a fixed 1280x720 space; the camera adds a subtle
 * follow, velocity look-ahead, zoom punch on temporal events and screen-space
 * shake. It never changes simulation coordinates — only how they are projected.
 */
export class Camera {
  constructor() {
    this.x = WORLD.width / 2;
    this.y = WORLD.height / 2;
    this.zoom = 1.012;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.width = 1;
    this.height = 1;
    this.fit = 1;
    this.shakeX = 0;
    this.shakeY = 0;
    this.ready = false;
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.fit = Math.min(this.width / WORLD.width, this.height / WORLD.height);
  }

  update(dt, { focus, velocity, zoomKick = 0, shake = 0 }) {
    const vx = velocity ? velocity.x : 0;
    const vy = velocity ? velocity.y : 0;
    const speed = Math.hypot(vx, vy);

    const targetX = focus.x + clamp(vx * 0.14, -38, 38);
    const targetY = focus.y + clamp(vy * 0.14, -38, 38);

    const targetZoom = 1.012 + clamp(speed / 1400, 0, 0.016) + zoomKick;
    this.zoom = damp(this.zoom, targetZoom, 2.8, dt);

    const s = this.fit * this.zoom;
    const halfW = this.width / s / 2;
    const halfH = this.height / s / 2;
    const minX = Math.min(halfW, WORLD.width / 2);
    const maxX = Math.max(WORLD.width - halfW, WORLD.width / 2);
    const minY = Math.min(halfH, WORLD.height / 2);
    const maxY = Math.max(WORLD.height - halfH, WORLD.height / 2);

    const cx = clamp(targetX, minX, maxX);
    const cy = clamp(targetY, minY, maxY);

    if (!this.ready) {
      this.x = cx;
      this.y = cy;
      this.ready = true;
    } else {
      this.x = damp(this.x, cx, 4.4, dt);
      this.y = damp(this.y, cy, 4.4, dt);
    }
    this.x = clamp(this.x, minX, maxX);
    this.y = clamp(this.y, minY, maxY);

    this.scale = s;
    this.offsetX = this.width / 2 - this.x * s;
    this.offsetY = this.height / 2 - this.y * s;

    if (shake > 0) {
      this.shakeX = (Math.random() - 0.5) * shake;
      this.shakeY = (Math.random() - 0.5) * shake;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  apply(ctx) {
    ctx.setTransform(this.scale, 0, 0, this.scale, this.offsetX + this.shakeX, this.offsetY + this.shakeY);
  }

  toScreen(x, y) {
    return {
      x: x * this.scale + this.offsetX + this.shakeX,
      y: y * this.scale + this.offsetY + this.shakeY,
    };
  }

  reset() {
    this.ready = false;
  }
}

export default Camera;

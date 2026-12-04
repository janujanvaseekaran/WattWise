import { InteractiveObject } from './InteractiveObject.js';
import { PALETTE } from '../constants.js';
import { roundRectPath, clamp } from '../math.js';

/**
 * Floor plate that reports whether any temporal actor (the player or an echo)
 * is standing on it. Two of them must read `pressed` in the same simulation
 * tick to unlock the containment gate.
 */
export class PressurePlate extends InteractiveObject {
  constructor({ x, y, id, label }) {
    super({ x, y, w: 58, h: 58, layer: 1 });
    this.plateId = id;
    this.label = label || id;
    this.pressed = false;
    this.pressGlow = 0;
    this.pressCount = 0;
  }

  reset() {
    super.reset();
    this.pressed = false;
    this.pressGlow = 0;
    this.pressCount = 0;
  }

  /** Generous hit test: the actor must be meaningfully on the plate. */
  isOccupiedBy(actor) {
    if (!actor) return false;
    return Math.abs(actor.x - this.x) < this.w / 2 + 9 && Math.abs(actor.y - this.y) < this.h / 2 + 9;
  }

  update(dt, ctx) {
    const actors = [ctx.level.player, ...ctx.level.clones];
    const occupied = actors.some((actor) => this.isOccupiedBy(actor));

    if (occupied && !this.pressed) {
      this.pressCount += 1;
      ctx.particles.burst(this.x, this.y, 16, {
        color: PALETTE.emerald,
        speed: 110,
        life: 0.55,
        size: 2.6,
        drag: 2.6,
        gravity: -40,
      });
      ctx.emit('plate:down', { id: this.plateId });
    } else if (!occupied && this.pressed) {
      ctx.emit('plate:up', { id: this.plateId });
    }

    this.pressed = occupied;
    this.active = occupied;
    this.pressGlow = clamp(this.pressGlow + (occupied ? dt * 6 : -dt * 5), 0, 1);
  }

  draw(ctx, time) {
    const { x, y } = this;
    const glow = this.pressGlow;
    const color = glow > 0.5 ? PALETTE.emerald : PALETTE.amber;
    const half = this.w / 2;

    ctx.save();

    // base plate
    roundRectPath(ctx, x - half, y - half, this.w, this.h, 8);
    ctx.fillStyle = '#0a121b';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = `rgba(${glow > 0.5 ? '37, 255, 160' : '255, 180, 39'}, ${0.35 + glow * 0.5})`;
    ctx.stroke();

    // inner pad
    roundRectPath(ctx, x - half + 8, y - half + 8, this.w - 16, this.h - 16, 5);
    ctx.fillStyle = glow > 0.5 ? `rgba(37, 255, 160, ${0.1 + glow * 0.16})` : 'rgba(255, 180, 39, 0.06)';
    ctx.fill();
    ctx.strokeStyle = `rgba(${glow > 0.5 ? '37, 255, 160' : '255, 180, 39'}, ${0.25 + glow * 0.45})`;
    ctx.lineWidth = 1;
    ctx.stroke();

    // corner brackets
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const b = 9;
    const corners = [
      [-half + 4, -half + 4, 1, 1],
      [half - 4, -half + 4, -1, 1],
      [-half + 4, half - 4, 1, -1],
      [half - 4, half - 4, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + cx + sx * b, y + cy);
      ctx.lineTo(x + cx, y + cy);
      ctx.lineTo(x + cx, y + cy + sy * b);
      ctx.stroke();
    }

    // energy column when pressed
    if (glow > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      const col = ctx.createLinearGradient(x, y - 10, x, y - 96);
      col.addColorStop(0, `rgba(37, 255, 160, ${0.32 * glow})`);
      col.addColorStop(1, 'rgba(37, 255, 160, 0)');
      ctx.fillStyle = col;
      ctx.fillRect(x - 14, y - 96, 28, 86);

      const pulse = (time * 0.9) % 1;
      ctx.beginPath();
      ctx.arc(x, y, 10 + pulse * 26, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(37, 255, 160, ${0.5 * (1 - pulse) * glow})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }

    // label
    ctx.fillStyle = `rgba(210, 232, 245, ${0.45 + glow * 0.4})`;
    ctx.font = '600 9px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, x, y + half + 11);

    ctx.restore();
  }
}

export default PressurePlate;

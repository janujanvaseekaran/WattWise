import { InteractiveObject } from './InteractiveObject.js';
import { PALETTE } from '../constants.js';
import { clamp } from '../math.js';

/**
 * Auxiliary reactor core: an optional objective the player collects with E.
 * Recovering cores raises reactor integrity, rewarding exploration without
 * gating the critical path.
 */
export class EnergyCore extends InteractiveObject {
  constructor({ x, y, id }) {
    super({ x, y, w: 28, h: 28, layer: 2 });
    this.coreId = id;
    this.collected = false;
    this.bob = Math.random() * Math.PI * 2;
    this.spin = 0;
  }

  reset() {
    super.reset();
    this.collected = false;
  }

  update(dt, ctx) {
    this.spin += dt * 1.7;
    this.bob += dt * 2.1;
    const player = ctx.level.player;
    this.inRange = player ? player.distanceTo(this.x, this.y) < 82 : false;
    this.active = this.inRange && !this.collected;
  }

  interact(ctx) {
    if (this.collected) return false;
    this.collected = true;
    this.active = false;
    ctx.particles.burst(this.x, this.y, 26, {
      color: PALETTE.amber,
      speed: 170,
      life: 0.7,
      size: 3,
      drag: 2,
      gravity: -30,
    });
    ctx.emit('core:collect', { id: this.coreId, x: this.x, y: this.y });
    return true;
  }

  draw(ctx, time) {
    if (this.collected) return;
    const floatY = Math.sin(this.bob) * 4;
    const x = this.x;
    const y = this.y + floatY;
    const pulse = 0.65 + Math.sin(time * 3.4 + this.bob) * 0.35;

    ctx.save();

    // pedestal
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 16, 14, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 180, 39, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // glow
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 40);
    glow.addColorStop(0, `rgba(255, 180, 39, ${0.4 * pulse})`);
    glow.addColorStop(0.5, `rgba(255, 180, 39, ${0.12 * pulse})`);
    glow.addColorStop(1, 'rgba(255, 180, 39, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // crystal
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.spin * 0.4);
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(9, -3);
    ctx.lineTo(6, 11);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-9, -3);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, -13, 0, 11);
    grad.addColorStop(0, '#fff0c8');
    grad.addColorStop(0.45, PALETTE.amber);
    grad.addColorStop(1, '#a35d00');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 236, 190, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // orbiting shard
    const orbit = this.spin * 1.5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(orbit) * 17, y + Math.sin(orbit) * 7, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe6ab';
    ctx.fill();

    // interact prompt
    if (this.inRange) {
      const a = clamp(0.55 + Math.sin(time * 5) * 0.25, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(6, 12, 20, 0.9)';
      ctx.strokeStyle = 'rgba(255, 180, 39, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y - 30, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.amber;
      ctx.font = '700 9px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('E', x, y - 29);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}

export default EnergyCore;

import { InteractiveObject } from './InteractiveObject.js';
import { PALETTE } from '../constants.js';
import { clamp, damp, roundRectPath } from '../math.js';

/**
 * Sliding containment gate.
 * Once unlocked it latches open for the rest of the timeline, so the player
 * never has to keep both plates held to walk through.
 */
export class Door extends InteractiveObject {
  constructor({ x, y, w, h, id, label }) {
    super({ x, y, w, h, layer: 2 });
    this.doorId = id;
    this.label = label || 'CONTAINMENT GATE';
    this.open = false;
    this.openProgress = 0;
  }

  reset() {
    super.reset();
    this.open = false;
    this.openProgress = 0;
  }

  /** Solid only while the gate is effectively closed. */
  get blocksMovement() {
    return !this.open;
  }

  get solidRect() {
    if (!this.blocksMovement) return null;
    return { x: this.left, y: this.top, w: this.w, h: this.h };
  }

  unlock(ctx) {
    if (this.open) return;
    this.open = true;
    this.active = true;
    if (ctx) {
      ctx.particles.burst(this.x, this.y, 34, {
        color: PALETTE.emerald,
        speed: 200,
        life: 0.8,
        size: 3,
        drag: 2.2,
      });
      ctx.emit('door:open', { id: this.doorId });
    }
  }

  update(dt, _ctx) {
    this.openProgress = damp(this.openProgress, this.open ? 1 : 0, 9, dt);
  }

  draw(ctx, time) {
    const { x, y, w, h } = this;
    const openPct = clamp(this.openProgress, 0, 1);
    const halfH = h / 2;
    const slide = openPct * (halfH - 4);
    const color = this.open ? PALETTE.emerald : PALETTE.crimson;

    ctx.save();

    // recessed frame
    roundRectPath(ctx, x - w / 2 - 5, y - halfH - 5, w + 10, h + 10, 6);
    ctx.fillStyle = 'rgba(6, 10, 16, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 190, 220, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // two sliding leaves
    ctx.save();
    roundRectPath(ctx, x - w / 2 - 5, y - halfH - 5, w + 10, h + 10, 6);
    ctx.clip();

    for (const dir of [-1, 1]) {
      const leafH = halfH - 2;
      const top = dir < 0 ? y - halfH - slide : y - slide;
      roundRectPath(ctx, x - w / 2, top, w, leafH, 3);
      const grad = ctx.createLinearGradient(x - w / 2, top, x + w / 2, top + leafH);
      grad.addColorStop(0, '#1b2735');
      grad.addColorStop(0.5, '#0f1722');
      grad.addColorStop(1, '#1b2735');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = `rgba(${this.open ? '37, 255, 160' : '255, 51, 85'}, 0.45)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // hazard chevrons
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - w / 2, top, w, leafH);
      ctx.clip();
      ctx.strokeStyle = `rgba(${this.open ? '37, 255, 160' : '255, 51, 85'}, 0.22)`;
      ctx.lineWidth = 3;
      for (let i = -leafH; i < w + leafH; i += 10) {
        ctx.beginPath();
        ctx.moveTo(x - w / 2 + i, top);
        ctx.lineTo(x - w / 2 + i + leafH, top + leafH);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // energy curtain in the aperture while the leaves part
    const gap = slide * 2;
    if (gap > 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const curtain = ctx.createLinearGradient(0, y - gap / 2, 0, y + gap / 2);
      curtain.addColorStop(0, 'rgba(37, 255, 160, 0)');
      curtain.addColorStop(0.5, `rgba(37, 255, 160, ${0.16 + Math.sin(time * 7) * 0.06})`);
      curtain.addColorStop(1, 'rgba(37, 255, 160, 0)');
      ctx.fillStyle = curtain;
      ctx.fillRect(x - w / 2, y - gap / 2, w, gap);

      const scan = ((time * 180) % gap) - gap / 2;
      ctx.fillStyle = 'rgba(210, 255, 235, 0.5)';
      ctx.fillRect(x - w / 2, y + scan, w, 1.4);
      ctx.restore();
    }

    // light spill on the floor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const spill = ctx.createRadialGradient(x, y + halfH, 2, x, y + halfH, 70);
    spill.addColorStop(0, this.open ? 'rgba(37, 255, 160, 0.22)' : 'rgba(255, 51, 85, 0.14)');
    spill.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.ellipse(x, y + halfH + 6, 70, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // status lights
    const blink = 0.55 + Math.sin(time * (this.open ? 3 : 6)) * 0.45;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.arc(x, y - 26 + i * 52, 3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = blink;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // vertical status bar beside the frame
    ctx.fillStyle = 'rgba(6, 12, 18, 0.85)';
    ctx.fillRect(x + w / 2 + 8, y - halfH, 4, h);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(x + w / 2 + 8, y + halfH - h * (this.open ? 1 : 0.35), 4, h * (this.open ? 1 : 0.35));
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(200, 226, 240, 0.5)';
    ctx.font = '600 8px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(this.open ? 'OPEN' : 'SEALED', 0, 0);
    ctx.restore();

    ctx.restore();
  }
}

export default Door;

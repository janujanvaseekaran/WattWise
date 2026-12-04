import { Entity } from './Entity.js';
import { roundRectPath } from '../math.js';

/**
 * A holographic echo of a past timeline.
 * It owns an immutable recording (an array of frames) and replays it at one
 * frame per fixed step, then holds its final pose so pressure plates stay
 * pressed after the recording ends.
 */
export class TemporalClone extends Entity {
  constructor({ frames, color, index, label }) {
    const first = frames[0] || { x: 0, y: 0 };
    super({ x: first.x, y: first.y, w: 24, h: 24, layer: 3 });
    this.frames = frames;
    this.color = color;
    this.index = index;
    this.label = label || String(index + 1);
    this.playhead = 0;
    this.facing = { x: 0, y: 1 };
    this.dashing = false;
    this.finished = false;
    this.pulse = Math.random() * Math.PI * 2;
    this.applyFrame();
  }

  get progress() {
    if (this.frames.length <= 1) return 1;
    return Math.min(1, this.playhead / (this.frames.length - 1));
  }

  get duration() {
    return this.frames.length / 60;
  }

  applyFrame() {
    if (this.frames.length === 0) return;
    const frame = this.frames[Math.min(this.playhead, this.frames.length - 1)];
    if (!frame) return;
    this.x = frame.x;
    this.y = frame.y;
    this.facing = { x: frame.fx, y: frame.fy };
    this.dashing = Boolean(frame.d);
    this.finished = this.playhead >= this.frames.length - 1;
  }

  reset() {
    this.playhead = 0;
    this.finished = false;
    this.applyFrame();
  }

  update(_dt, ctx) {
    if (this.finished) {
      this.applyFrame();
      return;
    }
    this.playhead += 1;
    this.applyFrame();

    // holographic motes shed while the recording plays
    if (this.playhead % 7 === 0 && ctx && ctx.particles) {
      ctx.particles.emit({
        x: this.x + (Math.random() - 0.5) * 12,
        y: this.y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 22,
        vy: -18 - Math.random() * 24,
        life: 0.6,
        size: 2.2,
        color: this.color,
        drag: 1.4,
        glow: true,
      });
    }
  }

  draw(ctx, time) {
    const jitterX = Math.sin(time * 21 + this.index * 2.1) * 1.15;
    const jitterY = Math.cos(time * 17 + this.index * 1.7) * 0.85;
    const x = this.x + jitterX;
    const y = this.y + jitterY;

    ctx.save();

    // halo
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
    glow.addColorStop(0, `${this.color}55`);
    glow.addColorStop(0.5, `${this.color}18`);
    glow.addColorStop(1, `${this.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // translucent body
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = `${this.color}26`;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = this.color;
    ctx.stroke();

    // scanlines clipped to the body
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 10.4, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = `${this.color}99`;
    ctx.lineWidth = 1;
    for (let i = -12; i <= 12; i += 3) {
      const yy = y + i + ((time * 26 + this.index * 6) % 3);
      ctx.beginPath();
      ctx.moveTo(x - 12, yy);
      ctx.lineTo(x + 12, yy);
      ctx.stroke();
    }
    ctx.restore();

    // inner core
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;

    // progress arc: how far through its recording the echo is
    ctx.beginPath();
    ctx.arc(x, y, 15.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.progress);
    ctx.strokeStyle = `${this.color}aa`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // tag
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = this.color;
    ctx.font = '600 9px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`E${this.label}`, x, y - 22);
    ctx.restore();
  }
}

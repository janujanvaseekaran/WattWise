import { InteractiveObject } from './InteractiveObject.js';
import { PALETTE } from '../constants.js';
import { clamp, damp, roundRectPath } from '../math.js';

/**
 * The facility reactor: the level's dramatic centrepiece and its state meter.
 * Integrity climbs as the player restores systems and hits 100% on victory.
 */
export class Reactor extends InteractiveObject {
  constructor({ x, y, w = 200, h = 160, initialStability = 34 }) {
    super({ x, y, w, h, layer: 2 });
    this.initialStability = initialStability;
    this.stability = initialStability;
    this.targetStability = initialStability;
    this.displayStability = initialStability;
    this.alarm = 1;
  }

  reset() {
    super.reset();
    this.stability = this.initialStability;
    this.targetStability = this.initialStability;
    this.displayStability = this.initialStability;
    this.alarm = 1;
  }

  addStability(amount) {
    this.targetStability = clamp(this.targetStability + amount, 0, 100);
    this.stability = this.targetStability;
  }

  setStability(value) {
    this.targetStability = clamp(value, 0, 100);
    this.stability = this.targetStability;
  }

  update(dt, _ctx) {
    this.displayStability = damp(this.displayStability, this.targetStability, 2.4, dt);
    this.alarm = clamp(1 - this.displayStability / 100, 0, 1);
  }

  draw(ctx, time) {
    const { x, y, w, h } = this;
    const left = x - w / 2;
    const top = y - h / 2;
    const s = this.displayStability / 100;
    const hot = this.alarm;
    const coreColor = s > 0.85 ? PALETTE.emerald : s > 0.5 ? PALETTE.amber : PALETTE.crimson;

    ctx.save();

    // base plinth
    roundRectPath(ctx, left, top, w, h, 12);
    const base = ctx.createLinearGradient(left, top, left, top + h);
    base.addColorStop(0, '#1a2533');
    base.addColorStop(0.45, '#0e1620');
    base.addColorStop(1, '#070c12');
    ctx.fillStyle = base;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 170, 205, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // bolts
    ctx.fillStyle = 'rgba(140, 190, 220, 0.3)';
    for (const [bx, by] of [
      [left + 12, top + 12],
      [left + w - 12, top + 12],
      [left + 12, top + h - 12],
      [left + w - 12, top + h - 12],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // containment well
    const cx = x;
    const cy = y + 6;
    const wellW = 84;
    const wellH = 96;
    roundRectPath(ctx, cx - wellW / 2, cy - wellH / 2, wellW, wellH, 10);
    ctx.fillStyle = 'rgba(3, 6, 10, 0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 190, 220, 0.16)';
    ctx.stroke();

    // core glow
    ctx.save();
    roundRectPath(ctx, cx - wellW / 2 + 3, cy - wellH / 2 + 3, wellW - 6, wellH - 6, 8);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.75 + Math.sin(time * (2 + hot * 4)) * 0.25;
    const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 66);
    coreGlow.addColorStop(0, `${coreColor}cc`);
    coreGlow.addColorStop(0.4, `${coreColor}44`);
    coreGlow.addColorStop(1, `${coreColor}00`);
    ctx.fillStyle = coreGlow;
    ctx.fillRect(cx - 60, cy - 60, 120, 120);

    // energy column
    const colH = wellH * (0.25 + s * 0.72);
    const col = ctx.createLinearGradient(0, cy + wellH / 2, 0, cy + wellH / 2 - colH);
    col.addColorStop(0, `${coreColor}00`);
    col.addColorStop(0.35, `${coreColor}aa`);
    col.addColorStop(1, '#ffffffcc');
    ctx.fillStyle = col;
    ctx.globalAlpha = pulse;
    ctx.fillRect(cx - 13, cy + wellH / 2 - colH, 26, colH);
    ctx.globalAlpha = 1;

    // travelling bands
    for (let i = 0; i < 3; i += 1) {
      const p = ((time * (0.35 + i * 0.12) + i * 0.33) % 1);
      const by = cy + wellH / 2 - p * wellH;
      ctx.fillStyle = `${coreColor}55`;
      ctx.fillRect(cx - wellW / 2 + 4, by, wellW - 8, 2);
    }
    ctx.restore();

    // rotating containment rings
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 3; i += 1) {
      const rot = time * (0.5 + i * 0.25) * (i % 2 === 0 ? 1 : -1);
      ctx.save();
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 34 + i * 6, 12 + i * 4, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `${coreColor}${i === 1 ? '66' : '33'}`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // side gauges
    for (let i = 0; i < 4; i += 1) {
      const gx = left + 16 + i * 7;
      const gh = 30 + ((i * 13) % 22);
      const gy = top + h - 18 - gh;
      ctx.fillStyle = 'rgba(140, 190, 220, 0.12)';
      ctx.fillRect(gx, gy, 3, gh);
      const fillH = gh * clamp(s + ((i % 2 === 0 ? 1 : -1) * 0.08), 0, 1);
      ctx.fillStyle = i % 2 === 0 ? coreColor : `${coreColor}88`;
      ctx.fillRect(gx, gy + gh - fillH, 3, fillH);
    }

    // warning bar
    const blink = Math.sin(time * (hot > 0.5 ? 9 : 3)) > 0 ? 1 : 0.25;
    ctx.globalAlpha = hot > 0.55 ? blink : 0.9;
    ctx.fillStyle = hot > 0.55 ? PALETTE.crimson : PALETTE.emerald;
    ctx.fillRect(left + w - 54, top + 14, 40, 4);
    ctx.globalAlpha = 1;

    // label
    ctx.fillStyle = 'rgba(190, 216, 232, 0.55)';
    ctx.font = '600 8px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('R-01 CONTAINMENT', cx, top + h - 5);
    ctx.fillStyle = `${coreColor}dd`;
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.fillText(`${Math.round(this.displayStability)}%`, left + w - 34, top + 30);

    ctx.restore();
  }
}

export default Reactor;

import { PALETTE, WORLD } from '../constants.js';
import { clamp } from '../math.js';

const TAU = Math.PI * 2;

/**
 * Post-processing: vignette, scanlines, damage feedback, and the temporal
 * shockwave that fires when the player rewinds or stabilises the reactor.
 */
export class PostFX {
  constructor() {
    this.vignette = null;
    this.damage = null;
    this.scan = null;
    this.width = 0;
    this.height = 0;
  }

  resize(ctx, width, height) {
    this.width = width;
    this.height = height;

    const v = document.createElement('canvas');
    v.width = width;
    v.height = height;
    const vg = v.getContext('2d');
    const grad = vg.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.3,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.78,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.6, 'rgba(2, 4, 8, 0.36)');
    grad.addColorStop(1, 'rgba(1, 2, 4, 0.9)');
    vg.fillStyle = grad;
    vg.fillRect(0, 0, width, height);
    this.vignette = v;

    const d = document.createElement('canvas');
    d.width = width;
    d.height = height;
    const dg = d.getContext('2d');
    const red = dg.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.32,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.66,
    );
    red.addColorStop(0, 'rgba(255, 30, 60, 0)');
    red.addColorStop(0.75, 'rgba(255, 30, 60, 0.16)');
    red.addColorStop(1, 'rgba(255, 20, 50, 0.55)');
    dg.fillStyle = red;
    dg.fillRect(0, 0, width, height);
    this.damage = d;

    const line = document.createElement('canvas');
    line.width = 1;
    line.height = 3;
    const lg = line.getContext('2d');
    lg.fillStyle = 'rgba(160, 210, 240, 0.05)';
    lg.fillRect(0, 0, 1, 1);
    this.scan = ctx.createPattern(line, 'repeat');
  }

  /** In-world temporal ripple, drawn inside the camera transform. */
  renderWorldWarp(ctx, engine, time) {
    const rewind = engine.rewindWave || 0;
    const victory = engine.victoryWave || 0;
    const wave = Math.max(rewind, victory);
    if (wave <= 0.001) return;

    const origin = engine.rewindOrigin || { x: WORLD.width / 2, y: WORLD.height / 2 };
    const t = 1 - wave;
    const color = victory > rewind ? '37, 255, 160' : '190, 160, 255';

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // expanding rings
    for (let i = 0; i < 4; i += 1) {
      const p = clamp(t * 1.35 - i * 0.11, 0, 1);
      if (p <= 0 || p >= 1) continue;
      const radius = 30 + p * 620;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, radius, 0, TAU);
      ctx.strokeStyle = `rgba(${color}, ${(1 - p) * 0.6})`;
      ctx.lineWidth = 3 + (1 - p) * 16;
      ctx.stroke();
    }

    // radial streaks
    const streaks = 26;
    for (let i = 0; i < streaks; i += 1) {
      const a = (i / streaks) * TAU + t * 0.8;
      const r0 = 40 + t * 520;
      const r1 = r0 + 60 * (1 - t) + 14;
      ctx.beginPath();
      ctx.moveTo(origin.x + Math.cos(a) * r0, origin.y + Math.sin(a) * r0);
      ctx.lineTo(origin.x + Math.cos(a) * r1, origin.y + Math.sin(a) * r1);
      ctx.strokeStyle = `rgba(${color}, ${(1 - t) * 0.35})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // concentric distortion lattice
    ctx.globalAlpha = (1 - t) * 0.28;
    ctx.strokeStyle = `rgba(${color}, 0.8)`;
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 5; ring += 1) {
      const radius = 60 + ring * 62 + Math.sin(time * 5 + ring) * 6;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, radius, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderScreen(ctx, engine, time, camera, level) {
    const width = this.width;
    const height = this.height;

    // damage edge feedback
    const health = level && level.player ? level.player.health / level.player.maxHealth : 1;
    if (health < 0.62 && this.damage) {
      const intensity = clamp((0.62 - health) / 0.62, 0, 1);
      const pulse = 0.6 + Math.sin(time * 6.5) * 0.4;
      ctx.globalAlpha = intensity * pulse;
      ctx.drawImage(this.damage, 0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    // temporal shockwave screen pass
    const wave = Math.max(engine.rewindWave || 0, engine.victoryWave || 0);
    if (wave > 0.001) {
      const t = 1 - wave;
      const origin = engine.rewindOrigin || { x: WORLD.width / 2, y: WORLD.height / 2 };
      const p = camera.toScreen(origin.x, origin.y);
      const victory = (engine.victoryWave || 0) > (engine.rewindWave || 0);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const flare = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(width, height) * 0.8);
      flare.addColorStop(0, victory ? `rgba(200, 255, 230, ${0.35 * wave})` : `rgba(220, 200, 255, ${0.32 * wave})`);
      flare.addColorStop(0.45, victory ? 'rgba(37, 255, 160, 0.07)' : 'rgba(160, 107, 255, 0.07)');
      flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, width, height);

      // glitch bands
      for (let i = 0; i < 5; i += 1) {
        const seed = Math.sin(i * 12.9898 + t * 6.1) * 0.5 + 0.5;
        const bandY = seed * height;
        const bandH = 2 + seed * 10;
        ctx.globalAlpha = (1 - t) * 0.12;
        ctx.fillStyle = i % 2 ? '#9df3ff' : '#c9b6ff';
        ctx.fillRect(0, bandY, width, bandH);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // victory light rays
    if (engine.phase === 'victory') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(width / 2, height * 0.45);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * TAU + time * 0.16;
        const len = Math.max(width, height);
        const spread = 0.028 + Math.sin(time * 1.6 + i) * 0.01;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - spread) * len, Math.sin(a - spread) * len);
        ctx.lineTo(Math.cos(a + spread) * len, Math.sin(a + spread) * len);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? 'rgba(37, 255, 160, 0.05)' : 'rgba(157, 243, 255, 0.035)';
        ctx.fill();
      }
      ctx.restore();
    }

    // cool cinematic grade: lifts the mid-tones toward teal
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grade = ctx.createLinearGradient(0, 0, 0, height);
    grade.addColorStop(0, 'rgba(24, 78, 110, 0.1)');
    grade.addColorStop(0.55, 'rgba(16, 52, 78, 0.06)');
    grade.addColorStop(1, 'rgba(40, 22, 70, 0.1)');
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // cinematic vignette + scanlines
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0, width, height);
    if (this.scan) {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = this.scan;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    if (engine.flash > 0.001) {
      ctx.globalAlpha = clamp(engine.flash, 0, 1);
      ctx.fillStyle = engine.flashColor || PALETTE.white;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    if (engine.phase === 'paused') {
      ctx.fillStyle = 'rgba(3, 6, 10, 0.35)';
      ctx.fillRect(0, 0, width, height);
    }
  }
}

export default PostFX;

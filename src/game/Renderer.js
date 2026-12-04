import { PALETTE, WORLD } from './constants.js';
import { roundRectPath, clamp } from './math.js';
import { Camera } from './render/Camera.js';
import { Environment } from './render/Environment.js';
import { Atmosphere } from './render/Atmosphere.js';
import { PostFX } from './render/PostFX.js';
import { DevVision } from './render/DevVision.js';

/**
 * Canvas renderer — composition root for everything visual.
 *
 * Layer order per frame:
 *   1. baked metallic environment (floor plates, walls, decals, conduit casings)
 *   2. animated machinery (ceiling cones, turbines, steam, reactor alarm wash)
 *   3. additive neon light pools
 *   4. temporal motion trails
 *   5. world entities (polymorphic draw contract)
 *   6. hints, particles, atmospheric dust
 *   7. world-space temporal shockwave
 *   8. screen-space post FX (grain, vignette, scanlines, flashes)
 */
export class Renderer {
  constructor(canvas, level) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.level = level;
    this.camera = new Camera();
    this.environment = new Environment(level);
    this.atmosphere = new Atmosphere(level);
    this.post = new PostFX();
    this.devVision = new DevVision();
    this.lastWidth = 0;
    this.lastHeight = 0;
    this.lastTime = 0;
    this.trail = [];
    this.resize();
  }

  /* ------------------------------------------------------------- layout */

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.round((rect.width || WORLD.width) * dpr));
    const height = Math.max(2, Math.round((rect.height || WORLD.height) * dpr));

    if (width !== this.lastWidth || height !== this.lastHeight) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.lastWidth = width;
      this.lastHeight = height;
      this.camera.resize(width, height);
      this.post.resize(this.ctx, width, height);
    }
  }

  /** Swap the level without rebuilding the canvas, camera or post stack. */
  setLevel(level) {
    this.level = level;
    this.environment = new Environment(level);
    this.trail = [];
    this.camera.reset();
  }

  /* ------------------------------------------------------------- trails */

  drawPlayerTrail(ctx, time, player) {
    const speed = Math.hypot(player.vx || 0, player.vy || 0);
    const active = speed > 55 || player.isDashing;

    if (active) {
      this.trail.push({ x: player.x, y: player.y, dash: player.isDashing });
      if (this.trail.length > 15) this.trail.shift();
    } else if (this.trail.length) {
      this.trail.shift();
    }

    if (this.trail.length < 2) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.trail.length; i += 1) {
      const node = this.trail[i];
      const t = i / this.trail.length;
      const alpha = t * (node.dash ? 0.34 : 0.16);
      const radius = 4 + t * 7;
      const glow = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, radius * 2.4);
      glow.addColorStop(0, `rgba(157, 243, 255, ${alpha})`);
      glow.addColorStop(1, 'rgba(38, 229, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(node.x, node.y, radius * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // motion streak
    const head = this.trail[this.trail.length - 1];
    const tail = this.trail[0];
    if (head && tail) {
      const streak = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      streak.addColorStop(0, 'rgba(38, 229, 255, 0)');
      streak.addColorStop(1, 'rgba(157, 243, 255, 0.22)');
      ctx.strokeStyle = streak;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- world */

  drawExitPad(ctx, time, open) {
    const z = this.level.exitZone;
    const color = open ? PALETTE.emerald : PALETTE.amber;
    const pulse = 0.5 + Math.sin(time * (open ? 3.2 : 1.6)) * 0.5;

    ctx.save();
    roundRectPath(ctx, z.x, z.y, z.w, z.h, 10);
    ctx.fillStyle = open ? `rgba(37, 255, 160, ${0.06 + pulse * 0.06})` : 'rgba(255, 180, 39, 0.04)';
    ctx.fill();
    ctx.strokeStyle = open ? `rgba(37, 255, 160, ${0.4 + pulse * 0.3})` : 'rgba(255, 180, 39, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // inner scan sweep
    ctx.save();
    roundRectPath(ctx, z.x, z.y, z.w, z.h, 10);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const sweepY = z.y + ((time * (open ? 70 : 26)) % z.h);
    const sweep = ctx.createLinearGradient(0, sweepY - 22, 0, sweepY + 22);
    sweep.addColorStop(0, `${color}00`);
    sweep.addColorStop(0.5, `${color}${open ? '44' : '1c'}`);
    sweep.addColorStop(1, `${color}00`);
    ctx.fillStyle = sweep;
    ctx.fillRect(z.x, sweepY - 22, z.w, 44);
    ctx.restore();

    // corner ticks
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    const b = 16;
    const corners = [
      [z.x + 6, z.y + 6, 1, 1],
      [z.x + z.w - 6, z.y + 6, -1, 1],
      [z.x + 6, z.y + z.h - 6, 1, -1],
      [z.x + z.w - 6, z.y + z.h - 6, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * b, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * b);
      ctx.stroke();
    }

    // chevrons
    const shift = (time * 26) % 22;
    ctx.globalAlpha = open ? 0.85 : 0.35;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const cx = z.x + 46 + i * 26 + shift;
      if (cx > z.x + z.w - 26) continue;
      ctx.beginPath();
      ctx.moveTo(cx - 8, z.y + z.h / 2 - 12);
      ctx.lineTo(cx + 4, z.y + z.h / 2);
      ctx.lineTo(cx - 8, z.y + z.h / 2 + 12);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = open ? 'rgba(37, 255, 160, 0.9)' : 'rgba(255, 180, 39, 0.6)';
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'EXIT OPEN' : 'EXIT SEALED', z.x + z.w / 2, z.y - 10);
    ctx.restore();
  }

  drawHint(ctx, time, hint) {
    if (!hint) return;
    const color =
      hint.kind === 'echo'
        ? PALETTE.violet
        : hint.kind === 'exit'
          ? PALETTE.emerald
          : hint.kind === 'threat'
            ? PALETTE.crimson
            : PALETTE.amber;
    const bob = Math.sin(time * 2.8) * 5;
    const x = hint.x;
    const y = hint.y + bob - 40;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const beam = ctx.createLinearGradient(x, y - 46, x, y + 16);
    beam.addColorStop(0, 'rgba(255, 255, 255, 0)');
    beam.addColorStop(0.6, `${color}33`);
    beam.addColorStop(1, `${color}00`);
    ctx.fillStyle = beam;
    ctx.fillRect(x - 5, y - 46, 10, 62);

    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 16);
    ctx.lineTo(x, y + 23);
    ctx.lineTo(x + 7, y + 16);
    ctx.stroke();
    ctx.restore();
  }

  /* -------------------------------------------------------------- frame */

  render(engine) {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const level = engine.level;
    const time = engine.elapsed;
    const dt = this.lastTime ? clamp(time - this.lastTime, 0.001, 0.05) : 1 / 60;
    this.lastTime = time;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, width, height);

    const player = level.player;
    this.camera.update(dt, {
      focus: player,
      velocity: { x: player.vx || 0, y: player.vy || 0 },
      zoomKick: (engine.rewindWave || 0) * 0.055 + (engine.cinematic || 0) * 0.022,
      shake: engine.shake || 0,
    });
    this.camera.apply(ctx);

    this.environment.drawStatic(ctx);
    this.environment.drawAnimated(ctx, time, level);
    this.environment.drawLightPools(ctx, time, level);

    this.drawPlayerTrail(ctx, time, player);
    this.drawExitPad(ctx, time, level.door.open);

    for (const entity of level.entities()) {
      if (entity) entity.draw(ctx, time);
    }

    this.drawHint(ctx, time, engine.hint);
    if (engine.devVision) this.devVision.draw(ctx, engine);
    engine.particles.draw(ctx);
    this.atmosphere.drawWorld(ctx, time);
    this.post.renderWorldWarp(ctx, engine, time);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.atmosphere.drawScreen(ctx, time, width, height);
    this.post.renderScreen(ctx, engine, time, this.camera, level);
  }
}

export default Renderer;

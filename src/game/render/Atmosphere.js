import { PALETTE, WORLD } from '../constants.js';
import { hash2 } from '../math.js';

const TAU = Math.PI * 2;

/**
 * Atmosphere pass: suspended dust, reactor embers and a subtle film grain.
 * Deterministic and allocation-free per frame — all positions derive from time
 * and a fixed seed table.
 */
export class Atmosphere {
  constructor(level) {
    this.level = level;
    this.motes = [];
    this.embers = [];
    this.grain = null;
    this.grainPattern = null;
    this.buildMotes();
    this.buildGrain();
  }

  buildMotes() {
    for (let i = 0; i < 130; i += 1) {
      const a = hash2(i * 7 + 1, 13);
      const b = hash2(i * 3 + 5, 29);
      const c = hash2(i * 11 + 3, 47);
      this.motes.push({
        x: a * WORLD.width,
        y: b * WORLD.height,
        r: 0.5 + c * 1.7,
        speed: 3 + c * 11,
        drift: (a - 0.5) * 22,
        phase: c * TAU,
        alpha: 0.05 + c * 0.12,
      });
    }
    for (let i = 0; i < 18; i += 1) {
      const a = hash2(i * 5 + 2, 71);
      this.embers.push({ offset: a, speed: 0.16 + a * 0.22, phase: a * TAU, size: 0.8 + a * 1.6 });
    }
  }

  buildGrain() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const g = canvas.getContext('2d');
    const image = g.createImageData(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = Math.random() * 255;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = 16;
    }
    g.putImageData(image, 0, 0);
    this.grain = canvas;
  }

  /** World-space dust and reactor embers, drawn additively. */
  drawWorld(ctx, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const mote of this.motes) {
      const y = ((mote.y - time * mote.speed) % WORLD.height + WORLD.height) % WORLD.height;
      const x = mote.x + Math.sin(time * 0.35 + mote.phase) * mote.drift;
      const twinkle = 0.55 + Math.sin(time * 1.4 + mote.phase * 3) * 0.45;
      ctx.globalAlpha = mote.alpha * twinkle;
      ctx.fillStyle = PALETTE.cyanSoft;
      ctx.beginPath();
      ctx.arc(x, y, mote.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const reactor = this.level.reactor;
    if (reactor) {
      const stability = reactor.displayStability / 100;
      for (const ember of this.embers) {
        const p = (time * ember.speed + ember.offset) % 1;
        const x = reactor.x + (hash2(ember.phase * 100, 3) - 0.5) * 90;
        const y = reactor.y + 40 - p * 150;
        const alpha = (1 - p) * 0.5;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = stability > 0.7 ? PALETTE.emerald : stability > 0.4 ? PALETTE.amber : PALETTE.crimson;
        ctx.beginPath();
        ctx.arc(x + Math.sin(p * 8 + ember.phase) * 6, y, ember.size, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Screen-space film grain. */
  drawScreen(ctx, time, width, height) {
    if (!this.grain) return;
    if (!this.grainPattern) this.grainPattern = ctx.createPattern(this.grain, 'repeat');
    const pattern = this.grainPattern;
    if (!pattern) return;
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.globalCompositeOperation = 'source-over';
    const ox = Math.floor((Math.sin(time * 37.1) * 0.5 + 0.5) * 64);
    const oy = Math.floor((Math.cos(time * 41.7) * 0.5 + 0.5) * 64);
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width + 64, height + 64);
    ctx.restore();
  }
}

export default Atmosphere;

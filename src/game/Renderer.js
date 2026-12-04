import { PALETTE, TILE_FLOOR, TILE_WALL, WORLD } from './constants.js';
import { hash2, roundRectPath, clamp } from './math.js';

const STATIC_SCALE = 2;

/**
 * Canvas renderer.
 * The tile grid, wall lighting, conduits and floor markings are baked once into
 * an offscreen layer; every animated element is drawn per frame on top of it.
 */
export class Renderer {
  constructor(canvas, level) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.level = level;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.staticLayer = null;
    this.vignette = null;
    this.scanPattern = null;
    this.lastWidth = 0;
    this.lastHeight = 0;
    this.buildStatic();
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
      this.buildOverlays(width, height);
    }

    this.scale = Math.min(width / WORLD.width, height / WORLD.height);
    this.offsetX = (width - WORLD.width * this.scale) / 2;
    this.offsetY = (height - WORLD.height * this.scale) / 2;
  }

  buildOverlays(width, height) {
    const v = document.createElement('canvas');
    v.width = width;
    v.height = height;
    const vg = v.getContext('2d');
    const grad = vg.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.28,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.78,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.62, 'rgba(2, 4, 8, 0.34)');
    grad.addColorStop(1, 'rgba(1, 2, 4, 0.88)');
    vg.fillStyle = grad;
    vg.fillRect(0, 0, width, height);
    this.vignette = v;

    const line = document.createElement('canvas');
    line.width = 1;
    line.height = 3;
    const lg = line.getContext('2d');
    lg.fillStyle = 'rgba(160, 210, 240, 0.035)';
    lg.fillRect(0, 0, 1, 1);
    this.scanPattern = this.ctx.createPattern(line, 'repeat');
  }

  /* -------------------------------------------------------- static bake */

  buildStatic() {
    const canvas = document.createElement('canvas');
    canvas.width = WORLD.width * STATIC_SCALE;
    canvas.height = WORLD.height * STATIC_SCALE;
    const g = canvas.getContext('2d');
    g.scale(STATIC_SCALE, STATIC_SCALE);

    g.fillStyle = '#04060b';
    g.fillRect(0, 0, WORLD.width, WORLD.height);

    this.drawFloor(g);
    this.drawWalls(g);
    this.drawMarkings(g);
    this.drawConduits(g);

    this.staticLayer = canvas;
  }

  hasFloorNeighbour(tx, ty) {
    return (
      this.level.isFloor(tx - 1, ty) ||
      this.level.isFloor(tx + 1, ty) ||
      this.level.isFloor(tx, ty - 1) ||
      this.level.isFloor(tx, ty + 1)
    );
  }

  drawFloor(g) {
    const tile = WORLD.tile;
    for (let ty = 0; ty < this.level.rows; ty += 1) {
      for (let tx = 0; tx < this.level.cols; tx += 1) {
        if (this.level.grid[ty][tx] !== TILE_FLOOR) continue;
        const px = tx * tile;
        const py = ty * tile;
        const n = hash2(tx, ty);

        const r = 9 + Math.round(n * 5);
        const gg = 14 + Math.round(n * 6);
        const b = 21 + Math.round(n * 8);
        g.fillStyle = `rgb(${r}, ${gg}, ${b})`;
        g.fillRect(px, py, tile, tile);

        g.strokeStyle = 'rgba(120, 170, 205, 0.05)';
        g.lineWidth = 1;
        g.strokeRect(px + 2.5, py + 2.5, tile - 5, tile - 5);

        if (n > 0.76) {
          g.fillStyle = 'rgba(150, 200, 230, 0.11)';
          for (const [ox, oy] of [
            [6, 6],
            [tile - 6, 6],
            [6, tile - 6],
            [tile - 6, tile - 6],
          ]) {
            g.beginPath();
            g.arc(px + ox, py + oy, 1.1, 0, Math.PI * 2);
            g.fill();
          }
        }

        if (n < 0.05) {
          g.strokeStyle = 'rgba(38, 229, 255, 0.09)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(px + 8, py + 26);
          g.lineTo(px + 18, py + 26);
          g.lineTo(px + 18, py + 14);
          g.lineTo(px + 30, py + 14);
          g.stroke();
        }

        if (n > 0.5 && n < 0.55) {
          g.strokeStyle = 'rgba(120, 170, 205, 0.07)';
          for (let i = 8; i < tile; i += 6) {
            g.beginPath();
            g.moveTo(px + i, py + 10);
            g.lineTo(px + i, py + tile - 10);
            g.stroke();
          }
        }
      }
    }

    // soft light pooling around the reactor
    const glow = g.createRadialGradient(700, 190, 20, 700, 190, 320);
    glow.addColorStop(0, 'rgba(38, 229, 255, 0.06)');
    glow.addColorStop(1, 'rgba(38, 229, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  drawWalls(g) {
    const tile = WORLD.tile;
    for (let ty = 0; ty < this.level.rows; ty += 1) {
      for (let tx = 0; tx < this.level.cols; tx += 1) {
        if (this.level.grid[ty][tx] !== TILE_WALL) continue;
        if (!this.hasFloorNeighbour(tx, ty)) continue;

        const px = tx * tile;
        const py = ty * tile;
        const n = hash2(tx * 7 + 3, ty * 13 + 5);

        const grad = g.createLinearGradient(px, py, px, py + tile);
        grad.addColorStop(0, `rgb(${26 + n * 8}, ${36 + n * 10}, ${50 + n * 12})`);
        grad.addColorStop(0.55, '#131c28');
        grad.addColorStop(1, '#0a1017');
        g.fillStyle = grad;
        g.fillRect(px, py, tile, tile);

        g.strokeStyle = 'rgba(120, 170, 205, 0.09)';
        g.lineWidth = 1;
        g.strokeRect(px + 1.5, py + 1.5, tile - 3, tile - 3);

        // edge lighting where the wall meets floor
        const edges = [
          { dx: 0, dy: -1, x1: px, y1: py + 1, x2: px + tile, y2: py + 1 },
          { dx: 0, dy: 1, x1: px, y1: py + tile - 1, x2: px + tile, y2: py + tile - 1 },
          { dx: -1, dy: 0, x1: px + 1, y1: py, x2: px + 1, y2: py + tile },
          { dx: 1, dy: 0, x1: px + tile - 1, y1: py, x2: px + tile - 1, y2: py + tile },
        ];
        for (const e of edges) {
          if (!this.level.isFloor(tx + e.dx, ty + e.dy)) continue;
          g.beginPath();
          g.moveTo(e.x1, e.y1);
          g.lineTo(e.x2, e.y2);
          g.strokeStyle = 'rgba(70, 122, 160, 0.75)';
          g.lineWidth = 2.5;
          g.stroke();
          g.beginPath();
          g.moveTo(e.x1, e.y1);
          g.lineTo(e.x2, e.y2);
          g.strokeStyle = 'rgba(38, 229, 255, 0.22)';
          g.lineWidth = 1;
          g.stroke();
        }

        // panel detail
        g.fillStyle = 'rgba(140, 190, 220, 0.06)';
        g.fillRect(px + 8, py + 8, tile - 16, 3);
      }
    }
  }

  drawMarkings(g) {
    const markings = this.level.definition.markings || [];
    for (const m of markings) {
      if (m.type === 'ring') {
        g.save();
        g.setLineDash([10, 12]);
        g.strokeStyle = 'rgba(38, 229, 255, 0.16)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.strokeStyle = 'rgba(38, 229, 255, 0.08)';
        g.beginPath();
        g.arc(m.x, m.y, m.r - 12, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      } else if (m.type === 'hazard') {
        g.save();
        g.beginPath();
        g.rect(m.x, m.y, m.w, m.h);
        g.clip();
        g.fillStyle = 'rgba(255, 180, 39, 0.055)';
        g.fillRect(m.x, m.y, m.w, m.h);
        g.strokeStyle = 'rgba(255, 180, 39, 0.14)';
        g.lineWidth = 8;
        for (let i = -m.h; i < m.w + m.h; i += 20) {
          g.beginPath();
          g.moveTo(m.x + i, m.y + m.h);
          g.lineTo(m.x + i + m.h, m.y);
          g.stroke();
        }
        g.restore();
      } else if (m.type === 'label') {
        g.save();
        g.fillStyle = 'rgba(150, 200, 230, 0.13)';
        g.font = '700 16px ui-monospace, Menlo, monospace';
        g.textAlign = 'center';
        g.fillText(m.text, m.x, m.y);
        g.restore();
      }
    }
  }

  drawConduits(g) {
    const conduits = this.level.definition.conduits || [];
    for (const c of conduits) {
      if (!c.points || c.points.length < 2) continue;
      g.save();
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(c.points[0][0], c.points[0][1]);
      for (let i = 1; i < c.points.length; i += 1) g.lineTo(c.points[i][0], c.points[i][1]);
      g.strokeStyle = 'rgba(6, 12, 18, 0.9)';
      g.lineWidth = 9;
      g.stroke();
      g.strokeStyle = 'rgba(38, 229, 255, 0.13)';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = 'rgba(38, 229, 255, 0.32)';
      g.lineWidth = 1.4;
      g.stroke();
      g.restore();
    }
  }

  /* --------------------------------------------------------- per frame */

  drawConduitPulses(ctx, time) {
    const conduits = this.level.definition.conduits || [];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < conduits.length; i += 1) {
      const c = conduits[i];
      if (!c.points || c.points.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(c.points[0][0], c.points[0][1]);
      for (let k = 1; k < c.points.length; k += 1) ctx.lineTo(c.points[k][0], c.points[k][1]);
      ctx.setLineDash([16, 120]);
      ctx.lineDashOffset = -(time * 74 + i * 60);
      ctx.strokeStyle = 'rgba(157, 243, 255, 0.5)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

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
      hint.kind === 'echo' ? PALETTE.violet : hint.kind === 'exit' ? PALETTE.emerald : PALETTE.amber;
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

    // downward chevron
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

  render(engine) {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const level = engine.level;
    const time = engine.elapsed;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, width, height);

    const shake = engine.shake || 0;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const s = this.scale;
    ctx.setTransform(s, 0, 0, s, this.offsetX + sx * s, this.offsetY + sy * s);

    if (this.staticLayer) {
      ctx.drawImage(this.staticLayer, 0, 0, WORLD.width, WORLD.height);
    }

    this.drawConduitPulses(ctx, time);
    this.drawExitPad(ctx, time, level.door.open);

    const entities = level.entities();
    for (const entity of entities) {
      if (!entity) continue;
      entity.draw(ctx, time);
    }

    this.drawHint(ctx, time, engine.hint);
    engine.particles.draw(ctx);

    // atmosphere
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0, width, height);
    if (this.scanPattern) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = this.scanPattern;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    if (engine.flash > 0.001) {
      ctx.globalAlpha = clamp(engine.flash, 0, 1);
      ctx.fillStyle = engine.flashColor || '#eaf7ff';
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    if (engine.phase === 'paused') {
      ctx.fillStyle = 'rgba(3, 6, 10, 0.35)';
      ctx.fillRect(0, 0, width, height);
    }
  }
}

export default Renderer;

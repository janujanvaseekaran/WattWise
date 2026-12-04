import { PALETTE, TILE_FLOOR, WORLD } from '../constants.js';
import { hash2, roundRectPath } from '../math.js';

const BAKE_SCALE = 2;
const TAU = Math.PI * 2;

/**
 * Procedural metallic facility environment.
 *
 * Everything that never moves is baked once into an offscreen layer at 2x:
 * brushed-metal floor plates, bevels, rivets, grates, wall faces, ambient
 * occlusion, painted floor decals and the conduit casings. The per-frame pass
 * only draws animated machinery: ceiling light cones, wall turbines, steam
 * vents and the coloured light pools that give the level its neon mood.
 */
export class Environment {
  constructor(level) {
    this.level = level;
    this.staticLayer = null;
    this.lamps = [];
    this.turbines = [];
    this.vents = [];
    this.lampSprites = [];
    this.glowSprites = {};
    this.steamSprite = null;
    this.buildProps();
    this.bake();
    this.buildSprites();
  }

  /* --------------------------------------------------------- sprite pool */

  makeGlow(color, size = 128) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const g = canvas.getContext('2d');
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `${color}ff`);
    grad.addColorStop(0.32, `${color}77`);
    grad.addColorStop(0.68, `${color}22`);
    grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return canvas;
  }

  buildSprites() {
    const colors = [PALETTE.cyan, PALETTE.violet, PALETTE.amber, PALETTE.emerald, PALETTE.crimson];
    for (const color of colors) this.glowSprites[color] = this.makeGlow(color);
    this.steamSprite = this.makeGlow('#c8e8ff', 64);

    const w = 176;
    const h = 200;
    for (const lamp of this.lamps) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d');
      g.globalCompositeOperation = 'lighter';

      const cone = g.createLinearGradient(88, 0, 88, 132);
      cone.addColorStop(0, 'rgba(200, 240, 255, 0.2)');
      cone.addColorStop(0.5, 'rgba(130, 205, 255, 0.07)');
      cone.addColorStop(1, 'rgba(90, 170, 255, 0)');
      g.fillStyle = cone;
      g.beginPath();
      g.moveTo(77, 0);
      g.lineTo(99, 0);
      g.lineTo(146, 132);
      g.lineTo(30, 132);
      g.closePath();
      g.fill();

      const pool = g.createRadialGradient(88, 62, 3, 88, 62, 96);
      pool.addColorStop(0, 'rgba(185, 235, 255, 0.16)');
      pool.addColorStop(1, 'rgba(120, 200, 255, 0)');
      g.fillStyle = pool;
      g.beginPath();
      g.ellipse(88, 62, 88, 50, 0, 0, TAU);
      g.fill();

      this.lampSprites.push(canvas);
    }
  }

  /* ------------------------------------------------------------- props */

  buildProps() {
    const tile = WORLD.tile;
    const rooms = this.level.definition.rooms || [];

    for (let r = 0; r < rooms.length; r += 1) {
      const room = rooms[r];
      if (room.w < 3 || room.h < 2) continue;

      const count = Math.max(1, Math.round(room.w / 4.5));
      for (let i = 0; i < count; i += 1) {
        const x = (room.x + ((i + 0.5) * room.w) / count) * tile;
        const y = room.y * tile + 7;
        const seed = hash2(room.x + i * 13, room.y + r * 7);
        this.lamps.push({ x, y, seed, phase: seed * 9, flicker: seed > 0.72 });
      }

      if (room.h >= 3 && room.w >= 4) {
        this.turbines.push({
          x: (room.x + room.w / 2) * tile,
          y: room.y * tile - tile / 2,
          speed: 1.4 + hash2(room.x, room.y) * 2.4,
          seed: hash2(room.y + 5, room.x + 9),
          r: 12.5,
        });
      }

      if (room.w >= 4 && room.h >= 3) {
        this.vents.push({
          x: (room.x + 0.6) * tile,
          y: (room.y + room.h - 0.7) * tile,
          seed: hash2(room.x + 7, room.y + 3),
        });
        if (room.w >= 6) {
          this.vents.push({
            x: (room.x + room.w - 0.7) * tile,
            y: (room.y + 0.8) * tile,
            seed: hash2(room.x + 3, room.y + 9),
          });
        }
      }
    }
  }

  /* -------------------------------------------------------------- bake */

  bake() {
    const canvas = document.createElement('canvas');
    canvas.width = WORLD.width * BAKE_SCALE;
    canvas.height = WORLD.height * BAKE_SCALE;
    const g = canvas.getContext('2d');
    g.scale(BAKE_SCALE, BAKE_SCALE);

    g.fillStyle = '#020408';
    g.fillRect(0, 0, WORLD.width, WORLD.height);

    this.drawFloor(g);
    this.drawWalls(g);
    this.drawAmbientOcclusion(g);
    this.drawFloorDecals(g);
    this.drawConduits(g);
    this.drawWallFixtures(g);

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
        this.drawFloorTile(g, tx, ty, tile);
      }
    }
  }

  drawFloorTile(g, tx, ty, tile) {
    const px = tx * tile;
    const py = ty * tile;
    const n = hash2(tx, ty);
    const v = hash2(tx * 7 + 3, ty * 13 + 5);

    // brushed metal plate
    const base = g.createLinearGradient(px, py, px + tile * 0.7, py + tile);
    base.addColorStop(0, `rgb(${28 + n * 11}, ${38 + n * 13}, ${52 + n * 15})`);
    base.addColorStop(0.5, `rgb(${16 + n * 6}, ${22 + n * 7}, ${32 + n * 9})`);
    base.addColorStop(1, `rgb(${9 + n * 4}, ${14 + n * 4}, ${20 + n * 5})`);
    g.fillStyle = base;
    g.fillRect(px, py, tile, tile);

    // brushed streaks
    g.strokeStyle = 'rgba(150, 195, 225, 0.05)';
    g.lineWidth = 0.6;
    for (let i = 0; i < 7; i += 1) {
      const yy = py + 3 + ((i * 6.5 + n * 26) % (tile - 6));
      g.beginPath();
      g.moveTo(px + 2, yy);
      g.lineTo(px + tile - 2, yy + (v - 0.5) * 1.5);
      g.stroke();
    }

    // bevelled panel edge
    g.strokeStyle = 'rgba(160, 205, 235, 0.14)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(px + 0.5, py + tile - 0.5);
    g.lineTo(px + 0.5, py + 0.5);
    g.lineTo(px + tile - 0.5, py + 0.5);
    g.stroke();
    g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    g.beginPath();
    g.moveTo(px + tile - 0.5, py + 0.5);
    g.lineTo(px + tile - 0.5, py + tile - 0.5);
    g.lineTo(px + 0.5, py + tile - 0.5);
    g.stroke();

    // seams
    g.strokeStyle = 'rgba(2, 4, 8, 0.75)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(px + tile - 1, py);
    g.lineTo(px + tile - 1, py + tile);
    g.moveTo(px, py + tile - 1);
    g.lineTo(px + tile, py + tile - 1);
    g.stroke();

    // corner bolts
    if (n > 0.28) {
      for (const [ox, oy] of [
        [5, 5],
        [tile - 5, 5],
        [5, tile - 5],
        [tile - 5, tile - 5],
      ]) {
        g.beginPath();
        g.arc(px + ox, py + oy, 1.35, 0, TAU);
        g.fillStyle = 'rgba(175, 210, 235, 0.28)';
        g.fill();
        g.beginPath();
        g.arc(px + ox - 0.3, py + oy - 0.3, 0.6, 0, TAU);
        g.fillStyle = 'rgba(240, 252, 255, 0.35)';
        g.fill();
      }
    }

    // surface variety
    if (n > 0.88) {
      this.drawGrate(g, px, py, tile);
    } else if (n > 0.78) {
      this.drawDiamondPlate(g, px, py, tile);
    } else if (n < 0.09) {
      this.drawFloorCrack(g, px, py, tile, n);
    }

    // grime and wear
    const grime = hash2(tx * 3 + 1, ty * 11 + 2);
    if (grime > 0.62) {
      const gr = g.createRadialGradient(
        px + tile * (0.25 + grime * 0.5),
        py + tile * (0.3 + grime * 0.4),
        1,
        px + tile / 2,
        py + tile / 2,
        tile * 0.8,
      );
      gr.addColorStop(0, `rgba(3, 6, 10, ${0.18 + grime * 0.2})`);
      gr.addColorStop(1, 'rgba(3, 6, 10, 0)');
      g.fillStyle = gr;
      g.fillRect(px, py, tile, tile);
    }

    // painted safety chevron on a few tiles
    if (v > 0.955) {
      g.save();
      g.beginPath();
      g.rect(px + 2, py + 2, tile - 4, tile - 4);
      g.clip();
      g.strokeStyle = 'rgba(255, 180, 39, 0.12)';
      g.lineWidth = 5;
      for (let i = -tile; i < tile * 2; i += 14) {
        g.beginPath();
        g.moveTo(px + i, py + tile);
        g.lineTo(px + i + tile, py);
        g.stroke();
      }
      g.restore();
    }
  }

  drawGrate(g, px, py, tile) {
    roundRectPath(g, px + 6, py + 6, tile - 12, tile - 12, 3);
    g.fillStyle = 'rgba(2, 4, 7, 0.9)';
    g.fill();
    g.strokeStyle = 'rgba(140, 185, 215, 0.22)';
    g.lineWidth = 1;
    g.stroke();
    g.strokeStyle = 'rgba(120, 165, 195, 0.16)';
    for (let i = 9; i < tile - 8; i += 4) {
      g.beginPath();
      g.moveTo(px + 8, py + i);
      g.lineTo(px + tile - 8, py + i);
      g.stroke();
    }
  }

  drawDiamondPlate(g, px, py, tile) {
    g.strokeStyle = 'rgba(150, 200, 230, 0.1)';
    g.lineWidth = 1;
    for (let i = 6; i < tile - 4; i += 7) {
      for (let j = 6; j < tile - 4; j += 7) {
        g.beginPath();
        g.moveTo(px + i, py + j);
        g.lineTo(px + i + 3.4, py + j + 1.2);
        g.stroke();
      }
    }
  }

  drawFloorCrack(g, px, py, tile, seed) {
    g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    g.lineWidth = 1.2;
    g.beginPath();
    let cx = px + 6 + seed * 20;
    let cy = py + 4;
    g.moveTo(cx, cy);
    for (let i = 0; i < 5; i += 1) {
      cx += (hash2(i + seed * 100, i * 3) - 0.5) * 14;
      cy += tile / 5;
      g.lineTo(cx, cy);
    }
    g.stroke();
  }

  drawWalls(g) {
    const tile = WORLD.tile;
    for (let ty = 0; ty < this.level.rows; ty += 1) {
      for (let tx = 0; tx < this.level.cols; tx += 1) {
        if (this.level.isFloor(tx, ty)) continue;
        if (!this.hasFloorNeighbour(tx, ty)) continue;

        const px = tx * tile;
        const py = ty * tile;
        const n = hash2(tx * 7 + 3, ty * 13 + 5);

        // wall block
        const grad = g.createLinearGradient(px, py, px, py + tile);
        grad.addColorStop(0, `rgb(${30 + n * 10}, ${42 + n * 12}, ${57 + n * 14})`);
        grad.addColorStop(0.5, '#141d29');
        grad.addColorStop(1, '#080d14');
        g.fillStyle = grad;
        g.fillRect(px, py, tile, tile);

        // inner panel
        g.strokeStyle = 'rgba(130, 175, 210, 0.12)';
        g.lineWidth = 1;
        g.strokeRect(px + 4.5, py + 4.5, tile - 9, tile - 9);

        // brushed vertical grain
        g.strokeStyle = 'rgba(160, 200, 230, 0.04)';
        for (let i = 7; i < tile - 5; i += 3.5) {
          g.beginPath();
          g.moveTo(px + i, py + 6);
          g.lineTo(px + i, py + tile - 6);
          g.stroke();
        }

        // rivet rows
        g.fillStyle = 'rgba(165, 200, 228, 0.3)';
        for (let i = 7; i < tile - 4; i += 11) {
          g.beginPath();
          g.arc(px + i, py + 7, 1.1, 0, TAU);
          g.fill();
          g.beginPath();
          g.arc(px + i, py + tile - 7, 1.1, 0, TAU);
          g.fill();
        }

        // structural face where the wall meets the floor
        const faces = [
          { dx: 0, dy: 1, x: px, y: py + tile, horiz: true },
          { dx: 0, dy: -1, x: px, y: py, horiz: true },
          { dx: -1, dy: 0, x: px, y: py, horiz: false },
          { dx: 1, dy: 0, x: px + tile, y: py, horiz: false },
        ];
        for (const face of faces) {
          if (!this.level.isFloor(tx + face.dx, ty + face.dy)) continue;
          g.save();
          g.translate(face.x, face.y);
          if (!face.horiz) g.rotate(Math.PI / 2);
          const lip = g.createLinearGradient(0, 0, 0, 9);
          lip.addColorStop(0, 'rgba(140, 200, 240, 0.35)');
          lip.addColorStop(0.35, 'rgba(60, 105, 145, 0.5)');
          lip.addColorStop(1, 'rgba(10, 16, 24, 0)');
          g.fillStyle = lip;
          g.fillRect(0, 0, tile, 9);
          g.fillStyle = 'rgba(38, 229, 255, 0.3)';
          g.fillRect(0, 0, tile, 1.6);
          g.fillStyle = 'rgba(220, 250, 255, 0.45)';
          g.fillRect(0, 0, tile, 0.7);
          g.restore();

          // emissive floor strip hugging the wall (spills onto the floor side)
          const dir = face.dy === 1 || face.dx === -1 ? -1 : 1;
          g.save();
          g.translate(face.x, face.y);
          if (!face.horiz) g.rotate(Math.PI / 2);
          g.globalCompositeOperation = 'lighter';
          const strip = g.createLinearGradient(0, dir * 2, 0, dir * 15);
          strip.addColorStop(0, 'rgba(38, 229, 255, 0.26)');
          strip.addColorStop(1, 'rgba(38, 229, 255, 0)');
          g.fillStyle = strip;
          g.fillRect(0, dir > 0 ? 2 : -15, tile, 13);
          g.restore();
        }

        // grime running down the wall
        if (n > 0.5) {
          const streak = g.createLinearGradient(px, py, px, py + tile);
          streak.addColorStop(0, `rgba(0, 0, 0, ${0.25 + n * 0.2})`);
          streak.addColorStop(1, 'rgba(0, 0, 0, 0)');
          g.fillStyle = streak;
          g.fillRect(px + 6 + n * 18, py + 4, 3 + n * 4, tile - 6);
        }

        // vents and access panels
        if (n > 0.84) {
          roundRectPath(g, px + 10, py + 13, tile - 20, tile - 26, 2);
          g.fillStyle = 'rgba(4, 8, 13, 0.9)';
          g.fill();
          g.strokeStyle = 'rgba(130, 175, 210, 0.22)';
          g.stroke();
          g.strokeStyle = 'rgba(130, 175, 210, 0.16)';
          for (let i = 16; i < tile - 12; i += 4) {
            g.beginPath();
            g.moveTo(px + 13, py + i);
            g.lineTo(px + tile - 13, py + i);
            g.stroke();
          }
        }
      }
    }
  }

  drawAmbientOcclusion(g) {
    const tile = WORLD.tile;
    for (let ty = 0; ty < this.level.rows; ty += 1) {
      for (let tx = 0; tx < this.level.cols; tx += 1) {
        if (!this.level.isFloor(tx, ty)) continue;
        const px = tx * tile;
        const py = ty * tile;
        const sides = [
          { dx: 0, dy: -1, x: px, y: py, w: tile, h: 16, vertical: false, flip: false },
          { dx: 0, dy: 1, x: px, y: py + tile, w: tile, h: 16, vertical: false, flip: true },
          { dx: -1, dy: 0, x: px, y: py, w: tile, h: 16, vertical: true, flip: false },
          { dx: 1, dy: 0, x: px + tile, y: py, w: tile, h: 16, vertical: true, flip: true },
        ];
        for (const s of sides) {
          if (this.level.isFloor(tx + s.dx, ty + s.dy)) continue;
          g.save();
          g.translate(s.x, s.y);
          if (s.vertical) g.rotate(s.flip ? -Math.PI / 2 : Math.PI / 2);
          else if (s.flip) g.rotate(Math.PI);
          const shade = g.createLinearGradient(0, 0, 0, s.h);
          shade.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
          shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
          g.fillStyle = shade;
          g.fillRect(0, 0, s.w, s.h);
          g.restore();
        }
      }
    }
  }

  drawFloorDecals(g) {
    const tile = WORLD.tile;
    const rooms = this.level.definition.rooms || [];

    // room boundary paint + stencil
    for (const room of rooms) {
      if (room.w < 3 || room.h < 3) continue;
      const x = room.x * tile + 5;
      const y = room.y * tile + 5;
      const w = room.w * tile - 10;
      const h = room.h * tile - 10;
      g.save();
      g.setLineDash([14, 10]);
      g.strokeStyle = 'rgba(120, 190, 225, 0.1)';
      g.lineWidth = 1.4;
      g.strokeRect(x, y, w, h);
      g.setLineDash([]);
      g.fillStyle = 'rgba(150, 205, 235, 0.16)';
      g.font = '700 10px ui-monospace, Menlo, monospace';
      g.textAlign = 'left';
      g.fillText(room.name, x + 6, y + 13);
      g.restore();
    }

    // corridor chevrons guiding toward the gate
    g.save();
    g.globalAlpha = 0.12;
    g.strokeStyle = PALETTE.cyan;
    g.lineWidth = 6;
    for (let i = 0; i < 4; i += 1) {
      const x = 400 + i * 26;
      g.beginPath();
      g.moveTo(x, 552);
      g.lineTo(x + 16, 566);
      g.lineTo(x, 580);
      g.stroke();
    }
    g.restore();

    // hazard bands flanking the gate
    const gate = this.level.definition.door;
    if (gate) {
      g.save();
      g.translate(gate.x, gate.y);
      g.fillStyle = 'rgba(255, 180, 39, 0.1)';
      for (const side of [-1, 1]) {
        g.fillRect(side * (gate.w / 2 + 14), -gate.h / 2, 10, gate.h);
      }
      g.strokeStyle = 'rgba(20, 16, 8, 0.85)';
      g.lineWidth = 4;
      for (const side of [-1, 1]) {
        for (let i = -gate.h / 2; i < gate.h / 2; i += 12) {
          g.beginPath();
          g.moveTo(side * (gate.w / 2 + 14), i);
          g.lineTo(side * (gate.w / 2 + 24), i + 12);
          g.stroke();
        }
      }
      g.restore();
    }

    // large stencilled sector code
    g.save();
    g.fillStyle = 'rgba(140, 195, 230, 0.07)';
    g.font = '800 58px ui-monospace, Menlo, monospace';
    g.textAlign = 'center';
    g.fillText('R-01', 700, 430);
    g.restore();
  }

  drawConduits(g) {
    const conduits = this.level.definition.conduits || [];
    for (const c of conduits) {
      if (!c.points || c.points.length < 2) continue;
      const path = () => {
        g.beginPath();
        g.moveTo(c.points[0][0], c.points[0][1]);
        for (let i = 1; i < c.points.length; i += 1) g.lineTo(c.points[i][0], c.points[i][1]);
      };
      g.save();
      g.lineJoin = 'round';
      g.lineCap = 'round';

      path();
      g.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      g.lineWidth = 13;
      g.stroke();

      const steel = g.createLinearGradient(0, 0, 0, 8);
      steel.addColorStop(0, '#33465c');
      steel.addColorStop(0.45, '#1a2532');
      steel.addColorStop(1, '#0a1017');
      path();
      g.strokeStyle = steel;
      g.lineWidth = 9;
      g.stroke();

      path();
      g.strokeStyle = 'rgba(180, 220, 245, 0.18)';
      g.lineWidth = 1.2;
      g.stroke();

      // joint collars
      for (const [jx, jy] of c.points) {
        g.beginPath();
        g.arc(jx, jy, 6.5, 0, TAU);
        g.fillStyle = '#243444';
        g.fill();
        g.strokeStyle = 'rgba(170, 210, 240, 0.25)';
        g.lineWidth = 1.2;
        g.stroke();
      }
      g.restore();
    }
  }

  drawWallFixtures(g) {
    // wall-mounted light strips along room tops
    const tile = WORLD.tile;
    for (const lamp of this.lamps) {
      roundRectPath(g, lamp.x - 15, lamp.y - 6, 30, 5, 2);
      g.fillStyle = 'rgba(8, 14, 20, 0.9)';
      g.fill();
      g.strokeStyle = 'rgba(140, 190, 220, 0.25)';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = 'rgba(210, 245, 255, 0.55)';
      g.fillRect(lamp.x - 11, lamp.y - 5, 22, 2);
    }

    // turbine housings
    for (const t of this.turbines) {
      g.beginPath();
      g.arc(t.x, t.y, t.r + 4, 0, TAU);
      g.fillStyle = '#0b131c';
      g.fill();
      g.strokeStyle = 'rgba(140, 190, 220, 0.22)';
      g.lineWidth = 1.4;
      g.stroke();
    }

    // floor vent grills
    for (const vent of this.vents) {
      roundRectPath(g, vent.x - 11, vent.y - 8, 22, 16, 2);
      g.fillStyle = 'rgba(3, 6, 10, 0.9)';
      g.fill();
      g.strokeStyle = 'rgba(140, 185, 215, 0.25)';
      g.lineWidth = 1;
      g.stroke();
      g.strokeStyle = 'rgba(120, 165, 195, 0.2)';
      for (let i = -5; i <= 5; i += 3.5) {
        g.beginPath();
        g.moveTo(vent.x - 8, vent.y + i);
        g.lineTo(vent.x + 8, vent.y + i);
        g.stroke();
      }
    }

    // warning placards near the reactor
    const reactor = this.level.definition.reactor;
    if (reactor) {
      g.save();
      g.translate(reactor.x - reactor.w / 2 - 16, reactor.y - 30);
      g.fillStyle = 'rgba(255, 180, 39, 0.16)';
      g.fillRect(0, 0, 6, 24);
      g.fillStyle = 'rgba(255, 210, 120, 0.3)';
      g.font = '700 8px ui-monospace, Menlo, monospace';
      g.save();
      g.translate(3, 0);
      g.rotate(Math.PI / 2);
      g.textAlign = 'left';
      g.fillText('HIGH VOLTAGE', 6, 3);
      g.restore();
      g.restore();
    }
  }

  /* ---------------------------------------------------------- animated */

  drawStatic(ctx) {
    if (!this.staticLayer) return;
    ctx.drawImage(this.staticLayer, 0, 0, WORLD.width, WORLD.height);
  }

  drawAnimated(ctx, time, level) {
    this.drawCeilingLights(ctx, time);
    this.drawTurbines(ctx, time);
    this.drawSteam(ctx, time);
    this.drawConduitPulses(ctx, time);
    this.drawAlarmWash(ctx, time, level);
  }

  drawCeilingLights(ctx, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.lamps.length; i += 1) {
      const lamp = this.lamps[i];
      const sprite = this.lampSprites[i];
      if (!sprite) continue;
      let intensity = 0.7 + Math.sin(time * 1.7 + lamp.phase) * 0.07;
      if (lamp.flicker) {
        const f = Math.sin(time * 21 + lamp.phase) * Math.sin(time * 6.7 + lamp.phase * 2);
        if (f > 0.7) intensity *= 0.28;
        else if (f < -0.92) intensity *= 0.55;
      }
      ctx.globalAlpha = Math.min(1, Math.max(0, intensity));
      ctx.drawImage(sprite, lamp.x - 88, lamp.y, 176, 200);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawTurbines(ctx, time) {
    for (const t of this.turbines) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.beginPath();
      ctx.arc(0, 0, t.r + 3, 0, TAU);
      ctx.fillStyle = 'rgba(6, 11, 17, 0.95)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 180, 215, 0.3)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const rot = time * t.speed + t.seed * 7;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i += 1) {
        const a = rot + (i / 7) * TAU;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * t.r, Math.sin(a) * t.r);
        ctx.lineTo(Math.cos(a + 0.55) * t.r * 0.6, Math.sin(a + 0.55) * t.r * 0.6);
        ctx.closePath();
        ctx.fillStyle = `rgba(150, 210, 240, ${0.08 + 0.04 * Math.sin(time * 5 + i)})`;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, TAU);
      ctx.fillStyle = 'rgba(157, 243, 255, 0.85)';
      ctx.fill();
      ctx.restore();
    }
  }

  drawSteam(ctx, time) {
    if (!this.steamSprite) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const vent of this.vents) {
      for (let i = 0; i < 3; i += 1) {
        const p = (time * 0.24 + vent.seed + i / 3) % 1;
        const alpha = (1 - p) * (1 - p) * 0.18;
        if (alpha <= 0.004) continue;
        const radius = 9 + p * 26;
        const x = vent.x + Math.sin(p * 5 + vent.seed * 8) * 9;
        const y = vent.y - p * 96;
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.steamSprite, x - radius, y - radius, radius * 2, radius * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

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
      ctx.strokeStyle = 'rgba(157, 243, 255, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /** Red emergency wash that intensifies as reactor integrity drops. */
  drawAlarmWash(ctx, time, level) {
    const reactor = level && level.reactor;
    if (!reactor) return;
    const alarm = Math.max(0, Math.min(1, 1 - reactor.displayStability / 100));
    if (alarm < 0.08) return;
    const pulse = 0.5 + Math.sin(time * (2.4 + alarm * 3)) * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(reactor.x, reactor.y, 40, reactor.x, reactor.y, 520);
    glow.addColorStop(0, `rgba(255, 40, 70, ${0.05 * alarm * pulse})`);
    glow.addColorStop(1, 'rgba(255, 40, 70, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.restore();
  }

  /** Additive neon pools under every emissive prop. */
  drawLightPools(ctx, time, level) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const pool = (x, y, radius, color, alpha) => {
      const sprite = this.glowSprites[color];
      if (!sprite) return;
      const ry = radius * 0.62;
      ctx.globalAlpha = Math.min(1, alpha * 2.2);
      ctx.drawImage(sprite, x - radius, y - ry, radius * 2, ry * 2);
    };

    const reactor = level.reactor;
    if (reactor) {
      const s = reactor.displayStability / 100;
      const color = s > 0.85 ? PALETTE.emerald : s > 0.5 ? PALETTE.amber : PALETTE.crimson;
      const pulse = 0.75 + Math.sin(time * (1.6 + (1 - s) * 3.4)) * 0.25;
      pool(reactor.x, reactor.y + 30, 230, color, 0.13 * pulse);
    }

    for (const plate of level.plates) {
      const color = plate.pressed ? PALETTE.emerald : PALETTE.amber;
      pool(plate.x, plate.y + 6, 84, color, plate.pressed ? 0.16 : 0.07);
    }

    for (const core of level.cores) {
      if (core.collected) continue;
      pool(core.x, core.y + 10, 96, PALETTE.amber, 0.1 + Math.sin(time * 2.6 + core.bob) * 0.03);
    }

    const z = level.exitZone;
    if (z) {
      const color = level.door.open ? PALETTE.emerald : PALETTE.amber;
      pool(z.x + z.w / 2, z.y + z.h / 2, 150, color, level.door.open ? 0.14 : 0.06);
    }

    for (const drone of level.drones) {
      pool(drone.x, drone.y, 62, PALETTE.crimson, drone.state === 'alert' ? 0.16 : 0.07);
    }

    ctx.restore();
  }
}

export default Environment;

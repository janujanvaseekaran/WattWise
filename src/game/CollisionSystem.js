import { WORLD, TILE_WALL } from './constants.js';

const EPS = 0.01;

/**
 * Axis-aligned collision resolution against the level tile grid plus dynamic
 * solid rectangles (closed doors, reactor housing).
 *
 * Movement is split into small substeps and resolved one axis at a time, which
 * makes sliding along walls feel smooth and makes tunnelling impossible at any
 * dash speed.
 */
export class CollisionSystem {
  constructor(level) {
    this.level = level;
  }

  isWallTile(tx, ty) {
    const grid = this.level.grid;
    if (ty < 0 || ty >= grid.length) return true;
    const row = grid[ty];
    if (!row || tx < 0 || tx >= row.length) return true;
    return row[tx] === TILE_WALL;
  }

  /** Is the point inside a wall? */
  pointBlocked(px, py) {
    return this.isWallTile(Math.floor(px / WORLD.tile), Math.floor(py / WORLD.tile));
  }

  /** Do the given world-space bounds touch a wall tile? */
  boundsBlocked(left, top, width, height) {
    const tile = WORLD.tile;
    const x0 = Math.floor(left / tile);
    const x1 = Math.floor((left + width - 0.001) / tile);
    const y0 = Math.floor(top / tile);
    const y1 = Math.floor((top + height - 0.001) / tile);
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (this.isWallTile(tx, ty)) return true;
      }
    }
    return false;
  }

  /** Solid dynamic rectangles for the current tick. */
  solidRects() {
    const rects = [];
    if (this.level.door && this.level.door.solidRect) rects.push(this.level.door.solidRect);
    if (this.level.reactor) {
      const r = this.level.reactor;
      rects.push({ x: r.left, y: r.top, w: r.w, h: r.h });
    }
    return rects;
  }

  move(entity, dx, dy) {
    if (!Number.isFinite(dx)) dx = 0;
    if (!Number.isFinite(dy)) dy = 0;
    const maxStep = 7;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / maxStep));
    const stepX = dx / steps;
    const stepY = dy / steps;
    for (let i = 0; i < steps; i += 1) {
      if (stepX) this.moveAxis(entity, 'x', stepX);
      if (stepY) this.moveAxis(entity, 'y', stepY);
    }
    this.clampToWorld(entity);
  }

  moveAxis(entity, axis, delta) {
    if (!delta) return;
    if (axis === 'x') entity.x += delta;
    else entity.y += delta;

    const rects = this.solidRects();
    for (let guard = 0; guard < 4; guard += 1) {
      const hit = this.findOverlap(entity, rects);
      if (!hit) break;
      if (axis === 'x') {
        entity.x = delta > 0 ? hit.x - entity.w / 2 - EPS : hit.x + hit.w + entity.w / 2 + EPS;
      } else {
        entity.y = delta > 0 ? hit.y - entity.h / 2 - EPS : hit.y + hit.h + entity.h / 2 + EPS;
      }
    }

    // wall tiles
    if (this.boundsBlocked(entity.left, entity.top, entity.w, entity.h)) {
      this.resolveTiles(entity, axis, delta);
    }
  }

  findOverlap(entity, rects) {
    for (const r of rects) {
      if (
        entity.left < r.x + r.w &&
        entity.right > r.x &&
        entity.top < r.y + r.h &&
        entity.bottom > r.y
      ) {
        return r;
      }
    }
    return null;
  }

  resolveTiles(entity, axis, delta) {
    const tile = WORLD.tile;
    const left = entity.left;
    const top = entity.top;
    const x0 = Math.floor(left / tile);
    const x1 = Math.floor((left + entity.w - 0.001) / tile);
    const y0 = Math.floor(top / tile);
    const y1 = Math.floor((top + entity.h - 0.001) / tile);

    let best = null;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (!this.isWallTile(tx, ty)) continue;
        if (axis === 'x') {
          const edge = delta > 0 ? tx * tile : (tx + 1) * tile;
          if (best === null || (delta > 0 ? edge < best : edge > best)) best = edge;
        } else {
          const edge = delta > 0 ? ty * tile : (ty + 1) * tile;
          if (best === null || (delta > 0 ? edge < best : edge > best)) best = edge;
        }
      }
    }

    if (best === null) return;
    if (axis === 'x') {
      entity.x = delta > 0 ? best - entity.w / 2 - EPS : best + entity.w / 2 + EPS;
      entity.vx = 0;
    } else {
      entity.y = delta > 0 ? best - entity.h / 2 - EPS : best + entity.h / 2 + EPS;
      entity.vy = 0;
    }
  }

  clampToWorld(entity) {
    const halfW = entity.w / 2;
    const halfH = entity.h / 2;
    if (!Number.isFinite(entity.x) || !Number.isFinite(entity.y)) {
      entity.x = WORLD.width / 2;
      entity.y = WORLD.height / 2;
      return;
    }
    entity.x = Math.min(WORLD.width - halfW, Math.max(halfW, entity.x));
    entity.y = Math.min(WORLD.height - halfH, Math.max(halfH, entity.y));
  }
}

export default CollisionSystem;

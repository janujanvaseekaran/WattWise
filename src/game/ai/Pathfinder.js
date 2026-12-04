import { WORLD } from '../constants.js';

/**
 * Grid A* pathfinder shared by the drones and the demo director.
 *
 * The level's tile grid is the static graph; the reactor housing and a closed
 * containment gate are stamped onto it as temporary obstacles on every query,
 * so a path always reflects the world as it is right now.
 *
 * Diagonal moves are allowed but never cut a corner, and the raw tile path is
 * smoothed with a line-of-sight pass so followers walk natural lines instead
 * of staircases.
 */
const NEIGHBORS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

const SAMPLE_STEP = 9;

export class Pathfinder {
  constructor(level) {
    this.level = level;
    this.cols = level.cols;
    this.rows = level.rows;
    this.tile = WORLD.tile;
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.refresh();
  }

  inBounds(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.cols && ty < this.rows;
  }

  isBlocked(tx, ty) {
    if (!this.inBounds(tx, ty)) return true;
    return this.blocked[ty * this.cols + tx] === 1;
  }

  /** Stamp walls, the reactor housing and a closed gate onto the graph. */
  refresh() {
    const { cols, rows, tile, level, blocked } = this;
    for (let ty = 0; ty < rows; ty += 1) {
      for (let tx = 0; tx < cols; tx += 1) {
        blocked[ty * cols + tx] = level.isFloor(tx, ty) ? 0 : 1;
      }
    }

    const solids = [];
    if (level.door && level.door.solidRect) solids.push(level.door.solidRect);
    if (level.reactor) {
      const r = level.reactor;
      solids.push({ x: r.left, y: r.top, w: r.w, h: r.h });
    }

    for (const rect of solids) {
      const x0 = Math.floor(rect.x / tile);
      const x1 = Math.floor((rect.x + rect.w - 0.001) / tile);
      const y0 = Math.floor(rect.y / tile);
      const y1 = Math.floor((rect.y + rect.h - 0.001) / tile);
      for (let ty = y0; ty <= y1; ty += 1) {
        for (let tx = x0; tx <= x1; tx += 1) {
          if (this.inBounds(tx, ty)) blocked[ty * cols + tx] = 1;
        }
      }
    }
    return blocked;
  }

  /** Is a world-space point inside a wall or a dynamic solid? */
  pointBlocked(px, py) {
    const tx = Math.floor(px / this.tile);
    const ty = Math.floor(py / this.tile);
    if (this.isBlocked(tx, ty)) return true;
    if (this.level.door && this.level.door.solidRect) {
      const r = this.level.door.solidRect;
      if (px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h) return true;
    }
    if (this.level.reactor) {
      const r = this.level.reactor;
      if (px > r.left && px < r.right && py > r.top && py < r.bottom) return true;
    }
    return false;
  }

  /** Straight-line visibility check used for perception and path smoothing. */
  hasLineOfSight(ax, ay, bx, by) {
    this.refresh();
    const dx = bx - ax;
    const dy = by - ay;
    const distance = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(distance / SAMPLE_STEP));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      if (this.pointBlocked(ax + dx * t, ay + dy * t)) return false;
    }
    return true;
  }

  cellOf(x, y) {
    return {
      x: Math.min(this.cols - 1, Math.max(0, Math.floor(x / this.tile))),
      y: Math.min(this.rows - 1, Math.max(0, Math.floor(y / this.tile))),
    };
  }

  /** Spiral outwards from a blocked cell to find the closest walkable one. */
  nearestOpen(tx, ty) {
    if (!this.isBlocked(tx, ty)) return { x: tx, y: ty };
    for (let radius = 1; radius <= 4; radius += 1) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (this.isBlocked(nx, ny)) continue;
          return { x: nx, y: ny };
        }
      }
    }
    return null;
  }

  /**
   * A* over the tile graph.
   * @returns {Array<{x:number,y:number}>} smoothed world-space waypoints.
   */
  findPath(sx, sy, gx, gy) {
    this.refresh();
    const { cols } = this;
    const rawStart = this.cellOf(sx, sy);
    const rawGoal = this.cellOf(gx, gy);
    const start = this.nearestOpen(rawStart.x, rawStart.y);
    const goal = this.nearestOpen(rawGoal.x, rawGoal.y);
    if (!start || !goal) return [];

    const size = cols * this.rows;
    const startIdx = start.y * cols + start.x;
    const goalIdx = goal.y * cols + goal.x;
    if (startIdx === goalIdx) return [{ x: gx, y: gy }];

    const gScore = new Float32Array(size).fill(Infinity);
    const fScore = new Float32Array(size).fill(Infinity);
    const from = new Int32Array(size).fill(-1);
    const closed = new Uint8Array(size);
    const inOpen = new Uint8Array(size);
    const open = [startIdx];

    const heuristic = (x, y) => {
      const dx = Math.abs(x - goal.x);
      const dy = Math.abs(y - goal.y);
      return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
    };

    gScore[startIdx] = 0;
    fScore[startIdx] = heuristic(start.x, start.y);
    inOpen[startIdx] = 1;

    while (open.length > 0) {
      let best = 0;
      for (let i = 1; i < open.length; i += 1) {
        if (fScore[open[i]] < fScore[open[best]]) best = i;
      }
      const current = open.splice(best, 1)[0];
      inOpen[current] = 0;
      if (current === goalIdx) return this.reconstruct(from, current, sx, sy, gx, gy);

      closed[current] = 1;
      const cx = current % cols;
      const cy = (current - cx) / cols;

      for (const [dx, dy, cost] of NEIGHBORS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (this.isBlocked(nx, ny)) continue;
        if (dx !== 0 && dy !== 0) {
          if (this.isBlocked(cx + dx, cy) || this.isBlocked(cx, cy + dy)) continue;
        }
        const nextIdx = ny * cols + nx;
        if (closed[nextIdx]) continue;
        const tentative = gScore[current] + cost;
        if (tentative >= gScore[nextIdx]) continue;
        gScore[nextIdx] = tentative;
        fScore[nextIdx] = tentative + heuristic(nx, ny);
        from[nextIdx] = current;
        if (!inOpen[nextIdx]) {
          open.push(nextIdx);
          inOpen[nextIdx] = 1;
        }
      }
    }
    return [];
  }

  reconstruct(from, current, sx, sy, gx, gy) {
    const { cols, tile } = this;
    const cells = [];
    let node = current;
    while (node !== -1) {
      const tx = node % cols;
      const ty = (node - tx) / cols;
      cells.push({ x: (tx + 0.5) * tile, y: (ty + 0.5) * tile });
      node = from[node];
    }
    cells.reverse();
    cells[0] = { x: sx, y: sy };
    if (this.hasLineOfSight(cells[cells.length - 1].x, cells[cells.length - 1].y, gx, gy)) {
      cells.push({ x: gx, y: gy });
    }
    return this.smooth(cells);
  }

  /** Keep only the farthest visible node at each step. */
  smooth(points) {
    if (points.length <= 2) return points.slice(1);
    const out = [];
    let i = 0;
    while (i < points.length - 1) {
      let j = points.length - 1;
      for (; j > i + 1; j -= 1) {
        if (this.hasLineOfSight(points[i].x, points[i].y, points[j].x, points[j].y)) break;
      }
      out.push(points[j]);
      i = j;
    }
    return out;
  }
}

export default Pathfinder;

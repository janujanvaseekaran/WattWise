import { TILE_FLOOR, TILE_WALL, WORLD } from './constants.js';
import { Player } from './entities/Player.js';
import { PressurePlate } from './entities/PressurePlate.js';
import { Door } from './entities/Door.js';
import { EnergyCore } from './entities/EnergyCore.js';
import { Reactor } from './entities/Reactor.js';
import { SecurityDrone } from './entities/SecurityDrone.js';

/**
 * Builds the tile grid and owns every entity that belongs to a level.
 * Composition root for the world: the engine talks to the level, never to the
 * individual concrete classes.
 */
export class LevelManager {
  constructor(definition) {
    this.definition = definition;
    this.cols = definition.cols;
    this.rows = definition.rows;
    this.tile = definition.tile;
    this.name = definition.name;
    this.sector = definition.sector;
    this.grid = [];
    this.clones = [];
    this.build();
  }

  build() {
    const { cols, rows } = this;
    this.grid = Array.from({ length: rows }, () => new Array(cols).fill(TILE_WALL));

    for (const room of this.definition.rooms) {
      for (let y = room.y; y < room.y + room.h; y += 1) {
        for (let x = room.x; x < room.x + room.w; x += 1) {
          if (y >= 0 && y < rows && x >= 0 && x < cols) this.grid[y][x] = TILE_FLOOR;
        }
      }
    }

    const def = this.definition;
    this.player = new Player(def.spawn.x, def.spawn.y);
    this.plates = def.plates.map((p) => new PressurePlate(p));
    this.door = new Door(def.door);
    this.cores = def.cores.map((c) => new EnergyCore(c));
    this.drones = def.drones.map((d) => new SecurityDrone(d));
    this.reactor = new Reactor(def.reactor);
    this.exitZone = { ...def.exit };
    this.clones = [];
  }

  isFloor(tx, ty) {
    if (ty < 0 || ty >= this.grid.length) return false;
    const row = this.grid[ty];
    if (!row || tx < 0 || tx >= row.length) return false;
    return row[tx] === TILE_FLOOR;
  }

  /** Every entity that must be drawn, in the order the renderer should paint. */
  entities() {
    return [
      ...this.plates,
      this.reactor,
      ...this.cores,
      this.door,
      ...this.drones,
      ...this.clones,
      this.player,
    ];
  }

  get allPlatesPressed() {
    return this.plates.length > 0 && this.plates.every((p) => p.pressed);
  }

  get collectedCores() {
    return this.cores.filter((c) => c.collected).length;
  }

  get platesTotal() {
    return this.plates.length;
  }

  /** Return the world to its authored starting state (used by rewind/restart). */
  resetWorld() {
    this.player.reset();
    for (const p of this.plates) p.reset();
    for (const c of this.cores) c.reset();
    for (const d of this.drones) d.reset();
    this.door.reset();
    this.reactor.reset();
    this.clones = [];
  }

  /** Nearest uncollected core within interaction range, if any. */
  coreInRange(radius = 82) {
    let best = null;
    let bestDist = radius;
    for (const core of this.cores) {
      if (core.collected) continue;
      const d = this.player.distanceTo(core.x, core.y);
      if (d < bestDist) {
        best = core;
        bestDist = d;
      }
    }
    return best;
  }

  /** Axis aligned exit pad bounds. */
  get exitRect() {
    const z = this.exitZone;
    return { left: z.x, right: z.x + z.w, top: z.y, bottom: z.y + z.h };
  }

  playerInExit() {
    const p = this.player;
    const z = this.exitZone;
    return p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h;
  }
}

export { WORLD };
export default LevelManager;

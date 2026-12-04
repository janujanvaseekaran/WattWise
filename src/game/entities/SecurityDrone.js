import { Enemy } from './Enemy.js';
import { PALETTE } from '../constants.js';
import { dist, clamp } from '../math.js';

/** Finite-state machine states for the security drone. */
export const DRONE_STATE = Object.freeze({
  PATROL: 'patrol',
  CHASE: 'chase',
  SEARCH: 'search',
  RETURN: 'return',
});

const WAYPOINT_REACHED = 14;

/**
 * Crimson security drone with a finite-state machine and A* navigation.
 *
 *   PATROL  follow the authored route waypoint by waypoint (A* between them)
 *   CHASE   line of sight on the player -> repath onto them every 0.25s
 *   SEARCH  lost the player -> sweep the last known position, then give up
 *   RETURN  leash tripped or search expired -> path home, resume patrol
 *
 * It still ignores holographic echoes, which is why clones are safe to leave
 * standing on a plate. Perception is blocked by walls and the reactor housing.
 */
export class SecurityDrone extends Enemy {
  constructor({ id, waypoints, speed = 78, detect = 130, damage = 18, leash = 260 }) {
    const start = waypoints[0];
    super({ x: start.x, y: start.y, w: 26, h: 26, speed, detect, damage });
    this.id = id || 'drone';
    this.waypoints = waypoints.map((p) => ({ ...p }));
    this.startWaypoints = this.waypoints.map((p) => ({ ...p }));
    this.waypointIndex = 1 % this.waypoints.length;
    this.leash = leash;
    this.anchorX = start.x;
    this.anchorY = start.y;
    this.targetX = start.x;
    this.targetY = start.y;
    this.spin = Math.random() * Math.PI * 2;
    this.alertGlow = 0;

    this.state = DRONE_STATE.PATROL;
    this.stateTime = 0;
    this.loseTimer = 0;
    this.searchTimer = 0;
    this.lastSeen = null;
    this.path = [];
    this.pathIndex = 0;
    this.repath = 0;
  }

  get stateLabel() {
    return this.state.toUpperCase();
  }

  get pathLength() {
    return Math.max(0, this.path.length - this.pathIndex);
  }

  reset() {
    super.reset();
    this.waypoints = this.startWaypoints.map((p) => ({ ...p }));
    this.waypointIndex = 1 % this.waypoints.length;
    this.x = this.waypoints[0].x;
    this.y = this.waypoints[0].y;
    this.vx = 0;
    this.vy = 0;
    this.targetX = this.x;
    this.targetY = this.y;
    this.alertGlow = 0;
    this.state = DRONE_STATE.PATROL;
    this.stateTime = 0;
    this.loseTimer = 0;
    this.searchTimer = 0;
    this.lastSeen = null;
    this.path = [];
    this.pathIndex = 0;
    this.repath = 0;
  }

  /* ------------------------------------------------------------- brain */

  think(dt, ctx) {
    const player = ctx.level.player;
    const pathfinder = ctx.pathfinder;
    this._playerRef = player;
    this.stateTime += dt;

    const playerDist = this.playerDistance(ctx);
    const alive = player && player.health > 0;
    const sees =
      alive &&
      playerDist < this.detectRadius &&
      (!pathfinder || pathfinder.hasLineOfSight(this.x, this.y, player.x, player.y));
    const hears = alive && playerDist < this.detectRadius * 0.6;

    if (sees || hears) {
      this.lastSeen = { x: player.x, y: player.y };
      this.loseTimer = 2.6;
    }

    if (sees) {
      if (this.state !== DRONE_STATE.CHASE) this.enter(DRONE_STATE.CHASE, ctx);
    } else if (this.state === DRONE_STATE.CHASE) {
      this.loseTimer -= dt;
      if (this.loseTimer <= 0) this.enter(DRONE_STATE.SEARCH, ctx);
    }

    const fromAnchor = dist(this.x, this.y, this.anchorX, this.anchorY);
    if (
      fromAnchor > this.leash &&
      this.state !== DRONE_STATE.RETURN &&
      this.state !== DRONE_STATE.PATROL
    ) {
      this.enter(DRONE_STATE.RETURN, ctx);
    }

    switch (this.state) {
      case DRONE_STATE.CHASE:
        this.follow(player.x, player.y, 0.25, ctx);
        break;
      case DRONE_STATE.SEARCH:
        this.search(dt, ctx);
        break;
      case DRONE_STATE.RETURN:
        this.returnHome(ctx);
        break;
      default:
        this.patrol(ctx);
        break;
    }

    this.spin += dt * (this.state === DRONE_STATE.CHASE ? 6.5 : this.state === DRONE_STATE.SEARCH ? 4 : 2.2);
    this.alertGlow = clamp(
      this.alertGlow + (this.state === DRONE_STATE.CHASE ? dt * 4 : this.state === DRONE_STATE.SEARCH ? dt * 1.4 : -dt * 2.4),
      0,
      1,
    );
  }

  enter(state, ctx) {
    if (this.state === state) return;
    this.state = state;
    this.stateTime = 0;
    this.path = [];
    this.pathIndex = 0;
    this.repath = 0;
    if (state === DRONE_STATE.CHASE) {
      this.alertTimer = 1.6;
      if (ctx && ctx.emit) ctx.emit('drone:alert', { x: this.x, y: this.y, id: this.id });
    }
    if (state === DRONE_STATE.SEARCH) {
      this.searchTimer = 2.6;
    }
  }

  search(dt, ctx) {
    if (!this.lastSeen) {
      this.enter(DRONE_STATE.RETURN, ctx);
      return;
    }
    if (dist(this.x, this.y, this.lastSeen.x, this.lastSeen.y) > 20) {
      this.follow(this.lastSeen.x, this.lastSeen.y, 0.7, ctx);
      return;
    }
    this.stopMove();
    this.searchTimer -= dt;
    if (this.searchTimer <= 0) this.enter(DRONE_STATE.RETURN, ctx);
  }

  returnHome(ctx) {
    let best = this.waypoints[0];
    let bestDist = Infinity;
    for (const wp of this.waypoints) {
      const d = dist(this.x, this.y, wp.x, wp.y);
      if (d < bestDist) {
        best = wp;
        bestDist = d;
      }
    }
    if (bestDist < 24) {
      this.waypointIndex = this.waypoints.indexOf(best);
      this.enter(DRONE_STATE.PATROL, ctx);
      return;
    }
    this.follow(best.x, best.y, 0.8, ctx);
  }

  patrol(ctx) {
    const wp = this.waypoints[this.waypointIndex];
    if (!wp) return;
    if (dist(this.x, this.y, wp.x, wp.y) < WAYPOINT_REACHED) {
      this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
    }
    const next = this.waypoints[this.waypointIndex];
    this.follow(next.x, next.y, 0.9, ctx);
  }

  /** A* toward a world point, steering at the next smoothed waypoint. */
  follow(tx, ty, interval, ctx) {
    this.repath -= 1 / 60;
    const needsPath = this.path.length === 0 || this.repath <= 0;
    if (needsPath) {
      this.path = ctx.pathfinder ? ctx.pathfinder.findPath(this.x, this.y, tx, ty) : [];
      this.pathIndex = 0;
      this.repath = interval;
    }

    while (
      this.pathIndex < this.path.length &&
      dist(this.x, this.y, this.path[this.pathIndex].x, this.path[this.pathIndex].y) < 12
    ) {
      this.pathIndex += 1;
    }

    const node = this.path[this.pathIndex];
    this.targetX = node ? node.x : tx;
    this.targetY = node ? node.y : ty;
  }

  stopMove() {
    this.targetX = this.x;
    this.targetY = this.y;
    this.path = [];
    this.pathIndex = 0;
  }

  /* ------------------------------------------------------------ render */

  draw(ctx, time) {
    const { x, y } = this;
    const alerting = this.state === DRONE_STATE.CHASE;
    const searching = this.state === DRONE_STATE.SEARCH;
    const glowColor = alerting ? PALETTE.crimson : searching ? PALETTE.amber : '#ff5f6d';

    ctx.save();

    // detection field
    ctx.beginPath();
    ctx.arc(x, y, this.detectRadius, 0, Math.PI * 2);
    ctx.fillStyle = alerting
      ? 'rgba(255, 51, 85, 0.075)'
      : searching
        ? 'rgba(255, 180, 39, 0.06)'
        : 'rgba(255, 51, 85, 0.035)';
    ctx.fill();
    ctx.setLineDash([6, 9]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = alerting
      ? 'rgba(255, 51, 85, 0.55)'
      : searching
        ? 'rgba(255, 180, 39, 0.4)'
        : 'rgba(255, 51, 85, 0.2)';
    ctx.lineDashOffset = -time * 26;
    ctx.stroke();
    ctx.setLineDash([]);

    // halo
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 40);
    halo.addColorStop(0, `rgba(255, 51, 85, ${0.3 + this.alertGlow * 0.3})`);
    halo.addColorStop(1, 'rgba(255, 51, 85, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // outer rotating ring
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.spin);
    ctx.strokeStyle = 'rgba(255, 125, 146, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // body: hexagonal hull
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle || 0);
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI * 2 * i) / 6;
      const px = Math.cos(a) * 13;
      const py = Math.sin(a) * 13;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const hull = ctx.createLinearGradient(-13, -13, 13, 13);
    hull.addColorStop(0, '#3a0a15');
    hull.addColorStop(1, '#150309');
    ctx.fillStyle = hull;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = glowColor;
    ctx.stroke();
    ctx.restore();

    // eye
    const eyePulse = 0.7 + Math.sin(time * 7 + this.spin) * 0.3;
    ctx.beginPath();
    ctx.arc(x, y, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = alerting ? '#ffdde2' : searching ? '#ffe3b0' : '#ff8fa0';
    ctx.shadowColor = alerting ? PALETTE.crimson : searching ? PALETTE.amber : PALETTE.crimson;
    ctx.shadowBlur = 14 * eyePulse;
    ctx.fill();
    ctx.shadowBlur = 0;

    // alert beam toward the player
    if (alerting) {
      const player = this._playerRef;
      if (player) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(player.x, player.y);
        ctx.strokeStyle = 'rgba(255, 51, 85, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 6]);
        ctx.lineDashOffset = -time * 60;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // search sweep
    if (searching) {
      ctx.beginPath();
      ctx.arc(x, y, this.detectRadius * 0.5, this.spin, this.spin + Math.PI * 0.9);
      ctx.strokeStyle = 'rgba(255, 180, 39, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }
}

export default SecurityDrone;

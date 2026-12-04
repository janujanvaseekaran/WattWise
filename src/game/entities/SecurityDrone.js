import { Enemy } from './Enemy.js';
import { PALETTE } from '../constants.js';
import { dist, clamp } from '../math.js';

/**
 * Crimson security drone.
 * Patrols a fixed route; when the physical player enters its detection radius
 * it breaks off and chases, but it is leashed to its sector so it can never
 * follow the player across the whole facility. It ignores holographic echoes,
 * which is why clones are safe to leave standing on a plate.
 */
export class SecurityDrone extends Enemy {
  constructor({ waypoints, speed = 78, detect = 130, damage = 18, leash = 260 }) {
    const start = waypoints[0];
    super({ x: start.x, y: start.y, w: 26, h: 26, speed, detect, damage });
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
  }

  think(dt, ctx) {
    const player = ctx.level.player;
    this._playerRef = player;
    const playerDist = this.playerDistance(ctx);
    this.spin += dt * (this.state === 'alert' ? 6.5 : 2.2);
    this.alertGlow = clamp(this.alertGlow + (this.state === 'alert' ? dt * 4 : -dt * 2.4), 0, 1);

    const inRange = playerDist < this.detectRadius && player.health > 0;
    const fromAnchor = dist(this.x, this.y, this.anchorX, this.anchorY);

    if (inRange) {
      this.state = 'alert';
      this.alertTimer = 1.6;
      if (!this.wasAlerting) ctx.emit('drone:alert', { x: this.x, y: this.y });
    } else if (this.state === 'alert') {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) {
        this.state = 'patrol';
      }
    }
    this.wasAlerting = this.state === 'alert';

    if (this.state === 'alert' && fromAnchor < this.leash) {
      this.targetX = player.x;
      this.targetY = player.y;
      return;
    }

    if (this.state === 'alert' && fromAnchor >= this.leash) {
      this.state = 'patrol';
    }

    // patrol: advance along the route
    const wp = this.waypoints[this.waypointIndex];
    if (!wp) return;
    if (dist(this.x, this.y, wp.x, wp.y) < 10) {
      this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
    }
    const next = this.waypoints[this.waypointIndex];
    this.targetX = next.x;
    this.targetY = next.y;
  }

  draw(ctx, time) {
    const { x, y } = this;
    const alerting = this.state === 'alert';
    const glowColor = alerting ? PALETTE.crimson : '#ff5f6d';

    ctx.save();

    // detection field
    ctx.beginPath();
    ctx.arc(x, y, this.detectRadius, 0, Math.PI * 2);
    ctx.fillStyle = alerting ? 'rgba(255, 51, 85, 0.075)' : 'rgba(255, 51, 85, 0.035)';
    ctx.fill();
    ctx.setLineDash([6, 9]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = alerting ? 'rgba(255, 51, 85, 0.55)' : 'rgba(255, 51, 85, 0.2)';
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
    ctx.fillStyle = alerting ? '#ffdde2' : '#ff8fa0';
    ctx.shadowColor = PALETTE.crimson;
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

    ctx.restore();
  }
}

export default SecurityDrone;

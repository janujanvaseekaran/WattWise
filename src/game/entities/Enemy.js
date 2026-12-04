import { Entity } from './Entity.js';
import { clamp, dist, damp } from '../math.js';

/**
 * Abstract hostile entity.
 * Defines the shared perception/damage pipeline; subclasses only supply
 * `think()` behaviour and their own rendering.
 */
export class Enemy extends Entity {
  constructor({ x, y, w = 26, h = 26, speed = 90, detect = 140, damage = 18 }) {
    super({ x, y, w, h, layer: 3 });
    this.baseSpeed = speed;
    this.detectRadius = detect;
    this.damage = damage;
    this.state = 'patrol';
    this.alertTimer = 0;
    this.hitCooldown = 0;
    this.angle = 0;
  }

  reset() {
    this.state = 'patrol';
    this.alertTimer = 0;
    this.hitCooldown = 0;
  }

  update(dt, ctx) {
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    this.think(dt, ctx);
    this.steer(dt, ctx);
    this.tryDamage(dt, ctx);
  }

  /** Subclasses decide how the enemy perceives and where it wants to go. */
  think(_dt, _ctx) {}

  steer(dt, ctx) {
    const { collision } = ctx;
    const speed =
      this.state === 'chase' || this.state === 'alert'
        ? this.baseSpeed * 1.35
        : this.state === 'return'
          ? this.baseSpeed * 1.12
          : this.baseSpeed;
    const dx = (this.targetX ?? this.x) - this.x;
    const dy = (this.targetY ?? this.y) - this.y;
    const len = Math.hypot(dx, dy);
    if (len > 2) {
      const nx = dx / len;
      const ny = dy / len;
      this.vx = damp(this.vx || 0, nx * speed, 6, dt);
      this.vy = damp(this.vy || 0, ny * speed, 6, dt);
      this.angle = Math.atan2(this.vy, this.vx);
      collision.move(this, this.vx * dt, this.vy * dt);
    } else {
      this.vx = damp(this.vx || 0, 0, 8, dt);
      this.vy = damp(this.vy || 0, 0, 8, dt);
    }
  }

  tryDamage(dt, ctx) {
    const player = ctx.level.player;
    if (!player || player.health <= 0) return;
    if (ctx.engine && ctx.engine.demoActive) return; // the demo is a safe showcase
    if (!this.intersects(player)) return;
    if (player.invuln > 0) return;
    player.health = clamp(player.health - this.damage, 0, player.maxHealth);
    player.invuln = 1.1;
    player.hitFlash = 1;
    const away = Math.atan2(player.y - this.y, player.x - this.x);
    player.vx += Math.cos(away) * 170;
    player.vy += Math.sin(away) * 170;
    ctx.emit('player:damage', { amount: this.damage, x: player.x, y: player.y });
    ctx.particles.burst(player.x, player.y, 18, {
      color: '#ff3355',
      speed: 180,
      life: 0.5,
      size: 3.2,
      drag: 3,
    });
  }

  /** Distance helper used by perception code. */
  playerDistance(ctx) {
    const player = ctx.level.player;
    if (!player) return Infinity;
    return dist(this.x, this.y, player.x, player.y);
  }
}

export default Enemy;

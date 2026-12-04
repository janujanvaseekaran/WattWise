import { Entity } from './Entity.js';
import { PALETTE } from '../constants.js';
import { clamp, damp } from '../math.js';

const BODY_RADIUS = 11;

/**
 * The player avatar: an engineer with a temporal harness.
 * Owns movement, dash, health and the visual feedback that makes the controls
 * feel responsive (velocity smoothing, dash ring, invulnerability flicker).
 */
export class Player extends Entity {
  constructor(x, y) {
    super({ x, y, w: 24, h: 24, layer: 4 });
    this.spawnX = x;
    this.spawnY = y;
    this.baseSpeed = 212;
    this.dashSpeed = 3.15;
    this.dashDuration = 0.17;
    this.dashCooldownMax = 1.15;
    this.maxHealth = 100;
    this.health = this.maxHealth;
    this.facing = { x: 0, y: 1 };
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invuln = 0;
    this.walkPhase = 0;
    this.hitFlash = 0;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get dashCharge() {
    return this.dashCooldown <= 0 ? 1 : 1 - this.dashCooldown / this.dashCooldownMax;
  }

  reset() {
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.vx = 0;
    this.vy = 0;
    this.health = this.maxHealth;
    this.facing = { x: 0, y: 1 };
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invuln = 0;
    this.walkPhase = 0;
    this.hitFlash = 0;
    this.alive = true;
  }

  update(dt, ctx) {
    const { input, collision, particles, emit } = ctx;

    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3.2);

    let ix = 0;
    let iy = 0;
    if (input.isDown('up')) iy -= 1;
    if (input.isDown('down')) iy += 1;
    if (input.isDown('left')) ix -= 1;
    if (input.isDown('right')) ix += 1;

    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      this.facing = { x: ix, y: iy };
    }

    if (input.consume('dash') && this.dashCooldown <= 0) {
      this.dashTimer = this.dashDuration;
      this.dashCooldown = this.dashCooldownMax;
      this.invuln = Math.max(this.invuln, this.dashDuration + 0.06);
      particles.burst(this.x, this.y, 14, {
        color: PALETTE.cyanSoft,
        speed: 190,
        life: 0.36,
        size: 3,
        drag: 4,
      });
      emit('dash');
    }

    const speed = this.baseSpeed * (this.isDashing ? this.dashSpeed : 1);
    const targetVx = ix * speed;
    const targetVy = iy * speed;
    const lambda = this.isDashing ? 30 : moving ? 17 : 14;
    this.vx = damp(this.vx, targetVx, lambda, dt);
    this.vy = damp(this.vy, targetVy, lambda, dt);

    if (this.isDashing) {
      particles.emit({
        x: this.x - this.vx * 0.02,
        y: this.y - this.vy * 0.02,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        life: 0.34,
        size: 4.4,
        color: PALETTE.cyan,
        drag: 2.4,
        glow: true,
      });
    }

    collision.move(this, this.vx * dt, this.vy * dt);

    const speedNow = Math.hypot(this.vx, this.vy);
    this.walkPhase += dt * (2 + speedNow * 0.03);
    this.moving = speedNow > 12;
  }

  draw(ctx, time) {
    const { x, y } = this;
    const flicker = this.invuln > 0 && Math.floor(time * 26) % 2 === 0;
    const alpha = flicker ? 0.5 : 1;

    ctx.save();
    ctx.globalAlpha = alpha;

    // ground light pool
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 52);
    glow.addColorStop(0, 'rgba(38, 229, 255, 0.34)');
    glow.addColorStop(0.45, 'rgba(38, 229, 255, 0.11)');
    glow.addColorStop(1, 'rgba(38, 229, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // suit body
    ctx.beginPath();
    ctx.arc(x, y, BODY_RADIUS, 0, Math.PI * 2);
    const body = ctx.createRadialGradient(x - 3, y - 4, 2, x, y, BODY_RADIUS);
    body.addColorStop(0, '#123243');
    body.addColorStop(1, '#050d14');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.hitFlash > 0 ? PALETTE.crimson : PALETTE.cyan;
    ctx.stroke();

    // harness ring
    ctx.beginPath();
    ctx.arc(x, y, BODY_RADIUS - 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(157, 243, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // core
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#e8feff';
    ctx.shadowColor = PALETTE.cyan;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;

    // visor / facing indicator
    const angle = Math.atan2(this.facing.y, this.facing.x);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(15.5, -4.6);
    ctx.lineTo(15.5, 4.6);
    ctx.closePath();
    ctx.fillStyle = PALETTE.cyanSoft;
    ctx.globalAlpha = alpha * 0.92;
    ctx.fill();
    ctx.restore();

    // dash charge ring
    if (this.dashCooldown > 0) {
      const pct = clamp(this.dashCharge, 0, 1);
      ctx.beginPath();
      ctx.arc(x, y, BODY_RADIUS + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.strokeStyle = 'rgba(38, 229, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }
}

export { BODY_RADIUS };

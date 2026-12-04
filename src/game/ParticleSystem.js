const DEFAULTS = {
  vx: 0,
  vy: 0,
  life: 0.6,
  size: 3,
  color: '#ffffff',
  drag: 1.6,
  gravity: 0,
  alpha: 1,
};

/**
 * Pooled additive particle system used for every spark, mote and burst in the
 * game. Purely cosmetic: it never feeds back into the simulation, so it can be
 * updated with the real frame delta rather than the fixed step.
 */
export class ParticleSystem {
  constructor(max = 900) {
    this.max = max;
    this.particles = [];
  }

  emit(options) {
    if (this.particles.length >= this.max) this.particles.shift();
    const p = { ...DEFAULTS, ...options };
    p.maxLife = p.life;
    this.particles.push(p);
  }

  burst(x, y, count, options = {}) {
    const speed = options.speed ?? 120;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spread = speed * (0.35 + Math.random() * 0.65);
      this.emit({
        ...options,
        x,
        y,
        vx: Math.cos(angle) * spread,
        vy: Math.sin(angle) * spread,
        life: (options.life ?? 0.6) * (0.7 + Math.random() * 0.6),
      });
    }
  }

  update(dt) {
    const list = this.particles;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx) {
    if (this.particles.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = t * p.alpha;
      ctx.fillStyle = p.color;
      const size = p.size * (0.35 + t * 0.9);
      if (size <= 0.4) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  clear() {
    this.particles.length = 0;
  }
}

export default ParticleSystem;

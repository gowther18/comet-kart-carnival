// particles.js — boost flames, drift sparks, confetti, splashes and smoke.
// Particles live in screen space, spawned by the renderer at projected kart
// positions, so they always sit exactly on the kart that made them.

export class ParticleSystem {
  constructor(random) {
    this.random = random;
    this.particles = [];
  }

  spawn(x, y, options) {
    const count = options.count || 6;
    for (let i = 0; i < count; i++) {
      const angle = (options.angle ?? -Math.PI / 2) + (this.random() - 0.5) * (options.spread ?? 1.2);
      const speed = (options.speed ?? 120) * (0.4 + this.random());
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed + (options.vx || 0),
        vy: Math.sin(angle) * speed + (options.vy || 0),
        life: 0, maxLife: (options.life ?? 0.6) * (0.6 + this.random() * 0.8),
        size: (options.size ?? 5) * (0.6 + this.random()),
        color: Array.isArray(options.color)
          ? options.color[Math.floor(this.random() * options.color.length)]
          : options.color,
        gravity: options.gravity ?? 0,
        shape: options.shape || "circle",
        spin: (this.random() - 0.5) * 12,
      });
    }
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
  }

  boostFlames(x, y, scale) {
    this.spawn(x, y, { count: 3, color: ["#ffd23f", "#ff7a29", "#4de3ff"], speed: 60 * scale, size: 9 * scale, life: 0.32, angle: Math.PI / 2, spread: 0.5 });
  }

  driftSparks(x, y, tier, scale) {
    const colors = tier >= 2 ? ["#ff4dff", "#ffffff"] : tier >= 1 ? ["#4de3ff", "#ffffff"] : ["#ffe66d", "#ffb703"];
    this.spawn(x, y, { count: 4, color: colors, speed: 190 * scale, size: 4 * scale, life: 0.4, angle: Math.PI, spread: 1.6, gravity: 300 });
  }

  hitBurst(x, y, scale) {
    this.spawn(x, y, { count: 22, color: ["#ffe66d", "#ffffff", "#ff7a29"], speed: 320 * scale, size: 6 * scale, life: 0.7, spread: Math.PI * 2, gravity: 500 });
  }

  confettiRain(width) {
    for (let i = 0; i < 90; i++) {
      this.spawn(this.random() * width, -20 - this.random() * 160, {
        count: 1, color: ["#ff4d8d", "#ffd23f", "#4de3ff", "#80ed99", "#c77dff"],
        speed: 30, size: 7, life: 3.4, angle: Math.PI / 2, spread: 0.4, gravity: 130, shape: "rect",
      });
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
  }

  draw(ctx) {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      if (p.shape === "rect") {
        ctx.rotate(p.life * p.spin);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, p.size * (1 - p.life / p.maxLife)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

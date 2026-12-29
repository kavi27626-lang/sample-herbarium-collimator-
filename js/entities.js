/**
 * Collectible orbs, hazards, and particle effects.
 */
class Orb {
  constructor(x, y, speed) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.ORB.RADIUS;
    this.speed = speed;
    this.pulse = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.x -= this.speed * dt;
    this.pulse += dt * 5;
  }

  draw(ctx) {
    const scale = 1 + Math.sin(this.pulse) * 0.14;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.shadowColor = CONFIG.ORB.COLOR;
    ctx.shadowBlur = 14;

    ctx.beginPath();
    ctx.arc(0, 0, this.radius * scale, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.ORB.COLOR;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(-2, -2, this.radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = "#fef9c3";
    ctx.fill();
    ctx.restore();
  }
}

class Hazard {
  constructor(x, y, radius, speed) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.speed = speed;
    this.angle = Math.random() * Math.PI * 2;
    this.rotationSpeed = (Math.random() - 0.5) * 3;
  }

  update(dt) {
    this.x -= this.speed * dt;
    this.angle += this.rotationSpeed * dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.shadowColor = CONFIG.HAZARD.COLOR;
    ctx.shadowBlur = 12;

    ctx.beginPath();
    const sides = 6;
    for (let i = 0; i < sides; i += 1) {
      const theta = (Math.PI * 2 * i) / sides;
      const px = Math.cos(theta) * this.radius;
      const py = Math.sin(theta) * this.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = CONFIG.HAZARD.COLOR;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffe4e6";
    ctx.stroke();

    ctx.restore();
  }
}

class Particle {
  constructor(x, y, color) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 140;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = 2 + Math.random() * 3;
    this.life = 0.45 + Math.random() * 0.25;
    this.maxLife = this.life;
    this.color = color;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

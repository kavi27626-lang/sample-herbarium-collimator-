/**
 * Botanical collectible blossoms, thorny spore hazards, and pollen particles.
 */
class Orb {
  constructor(x, y, speed) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.ORB.RADIUS;
    this.speed = speed;
    this.color =
      CONFIG.ORB.COLORS[Math.floor(Math.random() * CONFIG.ORB.COLORS.length)];
    this.angle = Math.random() * Math.PI * 2;
    this.pulse = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.x -= this.speed * dt;
    this.angle += dt * 1.4;
    this.pulse += dt * 4.5;
  }

  draw(ctx) {
    const scale = 1 + Math.sin(this.pulse) * 0.1;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.scale(scale, scale);

    ctx.shadowColor = this.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = this.color;

    // 5 colorful flower petals
    const petals = 5;
    for (let i = 0; i < petals; i += 1) {
      const theta = (Math.PI * 2 * i) / petals;
      ctx.save();
      ctx.rotate(theta);
      ctx.beginPath();
      ctx.ellipse(0, -this.radius * 0.62, this.radius * 0.42, this.radius * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Golden blossom center
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = "#fef08a";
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
    this.rotationSpeed = (Math.random() - 0.5) * 2.6;
  }

  update(dt) {
    this.x -= this.speed * dt;
    this.angle += this.rotationSpeed * dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.shadowColor = CONFIG.HAZARD.SPIKE_COLOR;
    ctx.shadowBlur = 10;

    // Spiky thorny briar star
    const spikes = 8;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const r = i % 2 === 0 ? this.radius + 3 : this.radius * 0.56;
      const theta = (Math.PI * i) / spikes;
      const px = Math.cos(theta) * r;
      const py = Math.sin(theta) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = CONFIG.HAZARD.COLOR;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = CONFIG.HAZARD.SPIKE_COLOR;
    ctx.stroke();

    // Glowing inner spore core
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = "#fda4af";
    ctx.fill();

    ctx.restore();
  }
}

class Particle {
  constructor(x, y, color) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 130;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = 2.5 + Math.random() * 3.5;
    this.life = 0.5 + Math.random() * 0.3;
    this.maxLife = this.life;
    this.color = color;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += 40 * dt; // gentle float downward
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

/**
 * Represents the player ship/orb controlled by the user.
 */
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.PLAYER.RADIUS;
    this.speed = CONFIG.PLAYER.SPEED;
    this.invulnerableTimer = 0;
    this.tilt = 0;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.invulnerableTimer = 0;
    this.tilt = 0;
  }

  setInvulnerable(duration = CONFIG.PLAYER.INVULNERABLE_TIME) {
    this.invulnerableTimer = duration;
  }

  get isInvulnerable() {
    return this.invulnerableTimer > 0;
  }

  update(dt, input, boundsWidth, boundsHeight) {
    const move = input.getMovementVector();

    this.x += move.x * this.speed * dt;
    this.y += move.y * this.speed * dt;
    this.tilt = move.y * 0.25;

    // Keep player inside the canvas boundaries
    const margin = this.radius + 8;
    this.x = Math.max(margin, Math.min(boundsWidth - margin, this.x));
    this.y = Math.max(margin, Math.min(boundsHeight - margin, this.y));

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);

    // Blink briefly while invulnerable
    if (this.isInvulnerable && Math.floor(this.invulnerableTimer * 12) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }

    // Soft glow
    ctx.shadowColor = CONFIG.PLAYER.COLOR;
    ctx.shadowBlur = 18;

    // Sleek triangular ship
    ctx.beginPath();
    ctx.moveTo(this.radius + 4, 0);
    ctx.lineTo(-this.radius, -this.radius * 0.8);
    ctx.lineTo(-this.radius * 0.55, 0);
    ctx.lineTo(-this.radius, this.radius * 0.8);
    ctx.closePath();

    ctx.fillStyle = CONFIG.PLAYER.COLOR;
    ctx.fill();

    // Inner core highlight
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(2, 0, this.radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = "#e0f2fe";
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Represents the player's winged botanical sprite inside the conservatory.
 */
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.PLAYER.RADIUS;
    this.speed = CONFIG.PLAYER.SPEED;
    this.invulnerableTimer = 0;
    this.tilt = 0;
    this.wingPhase = 0;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.invulnerableTimer = 0;
    this.tilt = 0;
    this.wingPhase = 0;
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
    this.tilt = move.y * 0.22;
    this.wingPhase += dt * 14;

    // Keep player above the flower beds and inside the glass walls
    const marginX = this.radius + 18;
    const marginTop = this.radius + 26;
    const marginBottom = this.radius + 64;
    this.x = Math.max(marginX, Math.min(boundsWidth - marginX, this.x));
    this.y = Math.max(marginTop, Math.min(boundsHeight - marginBottom, this.y));

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);

    if (this.isInvulnerable && Math.floor(this.invulnerableTimer * 12) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const flap = Math.sin(this.wingPhase) * 0.35;

    // Translucent fairy wings
    ctx.save();
    ctx.shadowColor = "#6ee7b7";
    ctx.shadowBlur = 14;
    ctx.fillStyle = CONFIG.PLAYER.WING_COLOR;

    // Upper wing
    ctx.beginPath();
    ctx.ellipse(-8, -12, 16, 8 + flap * 4, -0.55 - flap * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Lower wing
    ctx.beginPath();
    ctx.ellipse(-10, 10, 12, 6 + flap * 3, 0.55 + flap * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Warm golden aura & body
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.PLAYER.COLOR;
    ctx.fill();

    // Cream inner lantern core
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(2, -1, this.radius * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = "#fffbeb";
    ctx.fill();

    // Tiny emerald leaf crown
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.ellipse(-2, -12, 6, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

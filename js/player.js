/**
 * Small, visually consistent botanical explorer character with smooth idle
 * and directional movement animations.
 */
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.PLAYER.RADIUS;
    this.speed = CONFIG.PLAYER.SPEED;
    this.invulnerableTimer = 0;

    // Animation state
    this.animTime = 0;
    this.tilt = 0;
    this.facing = 1; // 1 = right, -1 = left
    this.isMoving = false;
    this.moveBlend = 0; // smoothly interpolates between idle (0) and moving (1)
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.invulnerableTimer = 0;
    this.animTime = 0;
    this.tilt = 0;
    this.facing = 1;
    this.isMoving = false;
    this.moveBlend = 0;
  }

  setInvulnerable(duration = CONFIG.PLAYER.INVULNERABLE_TIME) {
    this.invulnerableTimer = duration;
  }

  get isInvulnerable() {
    return this.invulnerableTimer > 0;
  }

  update(dt, input, boundsWidth, boundsHeight) {
    const move = input.getMovementVector();
    this.isMoving = move.x !== 0 || move.y !== 0;

    // Smooth blend between idle and movement animations
    const targetBlend = this.isMoving ? 1 : 0;
    this.moveBlend += (targetBlend - this.moveBlend) * Math.min(1, dt * 10);

    // Move character
    this.x += move.x * this.speed * dt;
    this.y += move.y * this.speed * dt;

    // Update facing direction smoothly when moving horizontally
    if (move.x > 0.05) this.facing = 1;
    else if (move.x < -0.05) this.facing = -1;

    // Smooth tilt leaning into movement direction
    const targetTilt = move.y * 0.14 + move.x * 0.08 * this.facing;
    this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 12);

    this.animTime += dt;

    // Keep explorer above the flower beds and inside the glass walls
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

    // Idle gentle breathing bob vs. quicker movement bounce
    const idleBob = Math.sin(this.animTime * 2.8) * 2.2;
    const moveBob = Math.sin(this.animTime * 11) * 3.4;
    const bobY = idleBob * (1 - this.moveBlend) + moveBob * this.moveBlend;

    // Subtle stride swing for boots
    const stride = Math.sin(this.animTime * 11) * 4.5 * this.moveBlend;
    // Scarf / cloak flutter
    const flutter = Math.sin(this.animTime * (3.2 + this.moveBlend * 7)) * (2.5 + this.moveBlend * 3.5);
    // Occasional gentle blink
    const isBlinking = Math.sin(this.animTime * 1.4) > 0.96;

    ctx.translate(this.x, this.y + bobY);

    // Soft ground shadow aura beneath the explorer
    ctx.save();
    ctx.fillStyle = "rgba(7, 30, 26, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 22 - bobY * 0.5, 13, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Flip horizontally based on facing direction and apply smooth tilt
    ctx.scale(this.facing, 1);
    ctx.rotate(this.tilt);

    if (this.isInvulnerable && Math.floor(this.invulnerableTimer * 12) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Explorer satchel / backpack (behind torso)
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.roundRect(-14, -4, 10, 15, 3);
    ctx.fill();
    // Little glowing specimen jar peeking from backpack
    ctx.fillStyle = "#a7f3d0";
    ctx.beginPath();
    ctx.arc(-9, -6, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Flowing emerald scarf tail
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-14, 2 + flutter * 0.4, -22, 6 + flutter);
    ctx.lineTo(-19, 11 + flutter * 0.8);
    ctx.quadraticCurveTo(-11, 7, -3, 3);
    ctx.closePath();
    ctx.fill();

    // Little boots (animated stride when moving)
    ctx.fillStyle = "#451a03";
    ctx.beginPath();
    ctx.ellipse(-4 - stride, 16, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(4 + stride, 16, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Emerald explorer cloak / tunic
    ctx.fillStyle = "#047857";
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(8, -2);
    ctx.lineTo(11, 14);
    ctx.quadraticCurveTo(0, 16 + flutter * 0.25, -11, 14);
    ctx.closePath();
    ctx.fill();

    // Diagonal leather satchel strap & brass button
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.lineTo(7, 11);
    ctx.stroke();

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(3, 5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden neck scarf collar
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.roundRect(-7, -4, 14, 5, 2.5);
    ctx.fill();

    // Head / face
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(0, -10, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheek
    ctx.fillStyle = "rgba(251, 113, 133, 0.55)";
    ctx.beginPath();
    ctx.ellipse(4.5, -8.5, 2.2, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eye (with blink)
    ctx.fillStyle = "#1c1917";
    if (isBlinking) {
      ctx.fillRect(1.5, -11, 3.2, 1.2);
    } else {
      ctx.beginPath();
      ctx.arc(3.2, -10.6, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(3.7, -11.1, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wide-brimmed botanical explorer hat
    ctx.fillStyle = "#15803d";
    // Hat brim
    ctx.beginPath();
    ctx.ellipse(0, -15.5, 14.5, 4.2, -0.05, 0, Math.PI * 2);
    ctx.fill();
    // Hat crown
    ctx.beginPath();
    ctx.arc(0, -16, 8.2, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Golden hat band
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(-7.8, -17.5, 15.6, 2.6);

    // Tiny sprouting leaf on top of hat
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(2, -25.5, 4.5, 2.2, -0.5, 0, Math.PI * 2);
    ctx.ellipse(-2.5, -24.5, 3.5, 1.8, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Core game controller: manages loop, state, spawning, collisions, and rendering.
 */
class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;

    this.width = CONFIG.CANVAS_WIDTH;
    this.height = CONFIG.CANVAS_HEIGHT;

    this.input = new InputHandler();
    this.input.onPauseToggle = () => this.togglePause();

    this.player = new Player(120, this.height / 2);

    this.state = "start"; // "start" | "playing" | "paused" | "gameover"
    this.score = 0;
    this.highScore = this.loadHighScore();
    this.lives = CONFIG.PLAYER.INITIAL_LIVES;
    this.level = 1;

    this.orbs = [];
    this.hazards = [];
    this.particles = [];
    this.stars = this.createStarfield();

    this.orbTimer = 0;
    this.hazardTimer = 0;
    this.lastTime = 0;
    this.rafId = null;

    this.updateHUD();
    this.render();
  }

  createStarfield() {
    const stars = [];
    for (let i = 0; i < CONFIG.BACKGROUND.STAR_COUNT; i += 1) {
      stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius: 0.7 + Math.random() * 1.6,
        speed: 25 + Math.random() * 65,
        alpha: 0.25 + Math.random() * 0.65,
      });
    }
    return stars;
  }

  loadHighScore() {
    try {
      const saved = localStorage.getItem(CONFIG.STORAGE_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  }

  saveHighScore() {
    try {
      localStorage.setItem(CONFIG.STORAGE_KEY, String(this.highScore));
    } catch {
      // Ignore storage errors (e.g., restricted browsing contexts)
    }
  }

  start() {
    this.score = 0;
    this.lives = CONFIG.PLAYER.INITIAL_LIVES;
    this.level = 1;
    this.orbs = [];
    this.hazards = [];
    this.particles = [];
    this.orbTimer = 0.6;
    this.hazardTimer = 0.9;
    this.player.reset(120, this.height / 2);

    this.setState("playing");
    this.updateHUD();

    this.lastTime = performance.now();
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  togglePause() {
    if (this.state === "playing") {
      this.setState("paused");
    } else if (this.state === "paused") {
      this.setState("playing");
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame((now) => this.loop(now));
    }
  }

  setState(nextState) {
    this.state = nextState;
    this.ui.startOverlay.classList.toggle("visible", nextState === "start");
    this.ui.pauseOverlay.classList.toggle("visible", nextState === "paused");
    this.ui.gameOverOverlay.classList.toggle("visible", nextState === "gameover");
  }

  loop(now) {
    if (this.state !== "playing") return;

    // Clamp delta time to prevent huge jumps after tab switching
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame((next) => this.loop(next));
  }

  update(dt) {
    // Update scrolling starfield
    for (const star of this.stars) {
      star.x -= star.speed * dt;
      if (star.x < 0) {
        star.x = this.width;
        star.y = Math.random() * this.height;
      }
    }

    // Update player
    this.player.update(dt, this.input, this.width, this.height);

    // Difficulty scales with score
    this.level = 1 + Math.floor(this.score / 100);
    const speedBoost = (this.level - 1) * 28;

    // Spawn orbs
    this.orbTimer -= dt;
    if (this.orbTimer <= 0) {
      const y = 30 + Math.random() * (this.height - 60);
      this.orbs.push(new Orb(this.width + 20, y, CONFIG.ORB.BASE_SPEED + speedBoost * 0.7));
      this.orbTimer = CONFIG.SPAWN.ORB_INTERVAL;
    }

    // Spawn hazards
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      const radius =
        CONFIG.HAZARD.MIN_RADIUS +
        Math.random() * (CONFIG.HAZARD.MAX_RADIUS - CONFIG.HAZARD.MIN_RADIUS);
      const y = radius + 12 + Math.random() * (this.height - (radius + 12) * 2);
      this.hazards.push(
        new Hazard(this.width + radius + 10, y, radius, CONFIG.HAZARD.BASE_SPEED + speedBoost)
      );
      this.hazardTimer = Math.max(
        CONFIG.SPAWN.MIN_HAZARD_INTERVAL,
        CONFIG.SPAWN.HAZARD_INTERVAL - (this.level - 1) * 0.08
      );
    }

    // Update orbs and check collection
    for (let i = this.orbs.length - 1; i >= 0; i -= 1) {
      const orb = this.orbs[i];
      orb.update(dt);

      if (this.isColliding(this.player, orb)) {
        this.score += CONFIG.ORB.POINTS;
        if (this.score > this.highScore) {
          this.highScore = this.score;
          this.saveHighScore();
        }
        this.spawnBurst(orb.x, orb.y, CONFIG.ORB.COLOR, 10);
        this.orbs.splice(i, 1);
        this.updateHUD();
      } else if (orb.x < -orb.radius * 2) {
        this.orbs.splice(i, 1);
      }
    }

    // Update hazards and check collisions
    for (let i = this.hazards.length - 1; i >= 0; i -= 1) {
      const hazard = this.hazards[i];
      hazard.update(dt);

      if (!this.player.isInvulnerable && this.isColliding(this.player, hazard)) {
        this.lives -= 1;
        this.spawnBurst(this.player.x, this.player.y, CONFIG.HAZARD.COLOR, 18);
        this.hazards.splice(i, 1);
        this.player.setInvulnerable();
        this.updateHUD();

        if (this.lives <= 0) {
          this.ui.finalScore.textContent = String(this.score);
          this.setState("gameover");
          return;
        }
      } else if (hazard.x < -hazard.radius * 2) {
        this.hazards.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.update(dt);
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  isColliding(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const distance = Math.hypot(dx, dy);
    return distance < a.radius + b.radius - 3;
  }

  spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      this.particles.push(new Particle(x, y, color));
    }
  }

  updateHUD() {
    this.ui.score.textContent = String(this.score);
    this.ui.highScore.textContent = String(this.highScore);
    this.ui.lives.textContent = String(this.lives);
    this.ui.level.textContent = String(this.level);
  }

  render() {
    const ctx = this.ctx;

    // Clear canvas with deep space background
    ctx.fillStyle = "#070b17";
    ctx.fillRect(0, 0, this.width, this.height);

    // Draw stars
    for (const star of this.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw entities
    for (const orb of this.orbs) {
      orb.draw(ctx);
    }

    for (const hazard of this.hazards) {
      hazard.draw(ctx);
    }

    this.player.draw(ctx);

    for (const particle of this.particles) {
      particle.draw(ctx);
    }
  }
}

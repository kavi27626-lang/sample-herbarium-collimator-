/**
 * Core game controller with a rich, colorful botanical glass conservatory scene.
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

    this.player = new Player(130, this.height * 0.48);

    this.state = "start"; // "start" | "playing" | "paused" | "gameover"
    this.score = 0;
    this.highScore = this.loadHighScore();
    this.lives = CONFIG.PLAYER.INITIAL_LIVES;
    this.level = 1;

    this.orbs = [];
    this.hazards = [];
    this.particles = [];
    this.motes = this.createMotes();
    this.elapsedTime = 0;

    this.orbTimer = 0;
    this.hazardTimer = 0;
    this.lastTime = 0;
    this.rafId = null;

    this.updateHUD();
    this.render();
  }

  createMotes() {
    const motes = [];
    const palette = ["#fef08a", "#a7f3d0", "#fbcfe8", "#bae6fd"];
    for (let i = 0; i < CONFIG.BACKGROUND.MOTE_COUNT; i += 1) {
      motes.push({
        x: Math.random() * this.width,
        y: Math.random() * (this.height - 80),
        radius: 1.2 + Math.random() * 2.4,
        speedX: -12 - Math.random() * 18,
        speedY: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length],
      });
    }
    return motes;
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
      // Ignore storage errors
    }
  }

  start() {
    this.score = 0;
    this.lives = CONFIG.PLAYER.INITIAL_LIVES;
    this.level = 1;
    this.orbs = [];
    this.hazards = [];
    this.particles = [];
    this.orbTimer = 0.5;
    this.hazardTimer = 0.9;
    this.player.reset(130, this.height * 0.48);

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

    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame((next) => this.loop(next));
  }

  update(dt) {
    this.elapsedTime += dt;

    // Drift sunlit dust motes / fireflies
    for (const m of this.motes) {
      m.x += m.speedX * dt;
      m.y += Math.sin(this.elapsedTime * 1.5 + m.phase) * 10 * dt + m.speedY * dt;
      if (m.x < -10) {
        m.x = this.width + 10;
        m.y = Math.random() * (this.height - 90);
      }
      if (m.y < 10) m.y = this.height - 100;
      if (m.y > this.height - 90) m.y = 20;
    }

    // Update player
    this.player.update(dt, this.input, this.width, this.height);

    // Difficulty scales with blossoms gathered
    this.level = 1 + Math.floor(this.score / 100);
    const speedBoost = (this.level - 1) * 24;

    // Spawn blossoms
    this.orbTimer -= dt;
    if (this.orbTimer <= 0) {
      const y = 60 + Math.random() * (this.height - 155);
      this.orbs.push(
        new Orb(this.width + 24, y, CONFIG.ORB.BASE_SPEED + speedBoost * 0.65)
      );
      this.orbTimer = CONFIG.SPAWN.ORB_INTERVAL;
    }

    // Spawn thorny spores
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      const radius =
        CONFIG.HAZARD.MIN_RADIUS +
        Math.random() * (CONFIG.HAZARD.MAX_RADIUS - CONFIG.HAZARD.MIN_RADIUS);
      const y = radius + 46 + Math.random() * (this.height - radius - 140);
      this.hazards.push(
        new Hazard(
          this.width + radius + 12,
          y,
          radius,
          CONFIG.HAZARD.BASE_SPEED + speedBoost
        )
      );
      this.hazardTimer = Math.max(
        CONFIG.SPAWN.MIN_HAZARD_INTERVAL,
        CONFIG.SPAWN.HAZARD_INTERVAL - (this.level - 1) * 0.07
      );
    }

    // Update blossoms & check collection
    for (let i = this.orbs.length - 1; i >= 0; i -= 1) {
      const orb = this.orbs[i];
      orb.update(dt);

      if (this.isColliding(this.player, orb)) {
        this.score += CONFIG.ORB.POINTS;
        if (this.score > this.highScore) {
          this.highScore = this.score;
          this.saveHighScore();
        }
        this.spawnBurst(orb.x, orb.y, orb.color, 12);
        this.orbs.splice(i, 1);
        this.updateHUD();
      } else if (orb.x < -orb.radius * 2) {
        this.orbs.splice(i, 1);
      }
    }

    // Update thorny spores & check collisions
    for (let i = this.hazards.length - 1; i >= 0; i -= 1) {
      const hazard = this.hazards[i];
      hazard.update(dt);

      if (!this.player.isInvulnerable && this.isColliding(this.player, hazard)) {
        this.lives -= 1;
        this.spawnBurst(this.player.x, this.player.y, "#fb7185", 18);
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
    return Math.hypot(dx, dy) < a.radius + b.radius - 3;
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

    this.drawSkyAndSunbeams(ctx);
    this.drawGlassWalls(ctx);
    this.drawHangingDecorations(ctx);
    this.drawMotes(ctx);
    this.drawBackgroundFoliage(ctx);

    // Game entities
    for (const orb of this.orbs) orb.draw(ctx);
    for (const hazard of this.hazards) hazard.draw(ctx);
    this.player.draw(ctx);
    for (const particle of this.particles) particle.draw(ctx);

    // Foreground pots, flowers, and warm glass frame
    this.drawConservatoryFloorAndPlants(ctx);
    this.drawFrameHighlight(ctx);
  }

  drawSkyAndSunbeams(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, "#1d5b6e");
    sky.addColorStop(0.32, "#3ea89e");
    sky.addColorStop(0.68, "#a7f3d0");
    sky.addColorStop(1, "#fef3c7");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Diagonal golden sunbeams streaming through the glass roof
    ctx.save();
    ctx.globalAlpha = 0.16;
    const beamOffsets = [80, 290, 520, 720];
    for (const bx of beamOffsets) {
      const grad = ctx.createLinearGradient(bx, 0, bx + 160, this.height);
      grad.addColorStop(0, "#fef9c3");
      grad.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 95, 0);
      ctx.lineTo(bx + 260, this.height);
      ctx.lineTo(bx + 120, this.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawGlassWalls(ctx) {
    const w = this.width;
    const h = this.height;

    // Translucent glass pane reflections
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(0, 0, w, h);

    // Arched Victorian glass panels
    const panelWidth = 150;
    const archTop = 76;
    ctx.strokeStyle = "rgba(20, 62, 55, 0.68)";
    ctx.lineWidth = 5;

    for (let x = 0; x <= w; x += panelWidth) {
      // Vertical wrought-iron pillar
      ctx.beginPath();
      ctx.moveTo(x, archTop);
      ctx.lineTo(x, h - 52);
      ctx.stroke();

      // Delicate arched top pane
      if (x < w) {
        ctx.beginPath();
        ctx.arc(x + panelWidth / 2, archTop + 26, panelWidth / 2, Math.PI, 0, false);
        ctx.stroke();

        // Diagonal glass sheen
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
        ctx.beginPath();
        ctx.moveTo(x + 18, archTop + 20);
        ctx.lineTo(x + 48, archTop + 20);
        ctx.lineTo(x + 18, h - 120);
        ctx.lineTo(x + 6, h - 120);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Horizontal roof & transom beams
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(18, 56, 49, 0.8)";
    ctx.beginPath();
    ctx.moveTo(0, archTop + 26);
    ctx.lineTo(w, archTop + 26);
    ctx.moveTo(0, h - 180);
    ctx.lineTo(w, h - 180);
    ctx.stroke();

    // Fine gold decorative trim along the top arch beam
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, archTop + 28);
    ctx.lineTo(w, archTop + 28);
    ctx.stroke();

    ctx.restore();
  }

  drawHangingDecorations(ctx) {
    const sway = Math.sin(this.elapsedTime * 1.1) * 4;
    const vines = [110, 260, 450, 640, 810];

    for (let i = 0; i < vines.length; i += 1) {
      const vx = vines[i];
      const len = 55 + (i % 3) * 26;

      // Trailing vine
      ctx.save();
      ctx.strokeStyle = "#15803d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + sway, len * 0.5, vx - sway * 0.6, len);
      ctx.stroke();

      // Leaves along the vine
      for (let d = 16; d < len; d += 18) {
        const lx = vx + (d / len) * sway * 0.5;
        ctx.fillStyle = d % 36 === 0 ? "#22c55e" : "#16a34a";
        ctx.beginPath();
        ctx.ellipse(lx + (d % 2 === 0 ? 7 : -7), d, 8, 4, d % 2 === 0 ? 0.4 : -0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing brass lantern on alternate vines
      if (i % 2 === 1) {
        const lx = vx + sway * 0.4;
        const ly = len + 6;
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(lx, ly + 8, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = "#92400e";
        ctx.lineWidth = 2;
        ctx.strokeRect(lx - 8, ly, 16, 16);
        ctx.fillStyle = "#b45309";
        ctx.fillRect(lx - 10, ly - 3, 20, 4);
      } else {
        // Tiny pink hanging blossom
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.arc(vx - sway * 0.4, len + 2, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  drawMotes(ctx) {
    for (const m of this.motes) {
      const alpha = 0.35 + 0.45 * Math.sin(this.elapsedTime * 2 + m.phase);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = m.color;
      ctx.shadowColor = m.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawBackgroundFoliage(ctx) {
    const baseY = this.height - 52;
    const bushes = [
      { x: 60, r: 58, color: "#0f766e" },
      { x: 165, r: 44, color: "#0d9488" },
      { x: 310, r: 62, color: "#115e59" },
      { x: 470, r: 50, color: "#0f766e" },
      { x: 620, r: 66, color: "#115e59" },
      { x: 760, r: 48, color: "#0d9488" },
      { x: 860, r: 56, color: "#0f766e" },
    ];

    for (const b of bushes) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, baseY, b.r, Math.PI, 0, false);
      ctx.fill();
    }
  }

  drawConservatoryFloorAndPlants(ctx) {
    const floorY = this.height - 52;

    // Warm stone & moss conservatory floor
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, this.height);
    floorGrad.addColorStop(0, "#14532d");
    floorGrad.addColorStop(0.28, "#166534");
    floorGrad.addColorStop(1, "#0b2e1b");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, this.width, 52);

    // Subtle stone ledge border
    ctx.fillStyle = "#d6d3d1";
    ctx.fillRect(0, floorY - 4, this.width, 5);

    // Potted botanical plants along the ledge
    const pots = [
      { x: 75, color: "#f472b6" },
      { x: 230, color: "#fbbf24" },
      { x: 430, color: "#c084fc" },
      { x: 650, color: "#fb923c" },
      { x: 825, color: "#38bdf8" },
    ];

    for (const p of pots) {
      // Terracotta pot
      ctx.fillStyle = "#c2410c";
      ctx.beginPath();
      ctx.moveTo(p.x - 16, floorY - 4);
      ctx.lineTo(p.x + 16, floorY - 4);
      ctx.lineTo(p.x + 22, floorY - 28);
      ctx.lineTo(p.x - 22, floorY - 28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ea580c";
      ctx.fillRect(p.x - 24, floorY - 32, 48, 6);

      // Lush leaves
      ctx.fillStyle = "#16a34a";
      for (const offset of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.ellipse(p.x + offset, floorY - 42, 10, 18, offset * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }

      // Blooming flowers
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - 10, floorY - 52, 7, 0, Math.PI * 2);
      ctx.arc(p.x + 10, floorY - 50, 6, 0, Math.PI * 2);
      ctx.arc(p.x, floorY - 60, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(p.x, floorY - 60, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawFrameHighlight(ctx) {
    ctx.strokeStyle = "rgba(167, 243, 208, 0.35)";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, this.width - 4, this.height - 4);
  }
}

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
    this.input.onRotateCW = () => this.rotateNearestNode(15);
    this.input.onRotateCCW = () => this.rotateNearestNode(-15);
    this.input.onSelectNext = () => {
      if (this.state === "playing") this.collimator.selectNextNode();
    };
    this.input.onSlideNode = (dCol, dRow) => {
      if (this.state === "playing") {
        const node = this.collimator.slideSelected(dCol, dRow, this.player.x, this.player.y);
        if (node) this.checkCollimatorBonus();
      }
    };

    this.collimator = new CollimatorSystem(this.width, this.height);
    this.collimator.setupLevel(1);
    this.alignCelebrated = false;
    this.victoryTimeout = null;

    this.player = new Player(130, this.height * 0.48);

    // Allow clicking, dragging along rails, and right-clicking collimator nodes
    this.canvas.addEventListener("mousedown", (event) => {
      if (event.button === 0) this.handleCanvasDown(event);
    });
    this.canvas.addEventListener("mousemove", (event) => this.handleCanvasMove(event));
    window.addEventListener("mouseup", (event) => {
      if (event.button === 0) this.handleCanvasUp(event);
    });
    this.canvas.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      this.handleCanvasClick(event, -15);
    });

    // Touch controls for mobile phones & tablets (tap to rotate, drag to slide)
    this.canvas.addEventListener("touchstart", (event) => {
      if (this.state !== "playing" || event.touches.length === 0) return;
      event.preventDefault();
      const pos = this.getCanvasCoords(event.touches[0]);
      this.collimator.startDrag(pos.x, pos.y);
    }, { passive: false });
    this.canvas.addEventListener("touchmove", (event) => {
      if (this.state !== "playing" || event.touches.length === 0) return;
      event.preventDefault();
      const pos = this.getCanvasCoords(event.touches[0]);
      this.collimator.moveDrag(pos.x, pos.y);
    }, { passive: false });
    this.canvas.addEventListener("touchend", (event) => {
      if (this.state !== "playing") return;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const pos = this.getCanvasCoords(touch);
      const result = this.collimator.endDrag(pos.x, pos.y);
      if (result.node && (result.rotated || result.moved)) {
        if (this.audio) {
          if (result.rotated) this.audio.playRotate();
          else this.audio.playSlide();
        }
        this.spawnBurst(
          result.node.targetX,
          result.node.targetY,
          result.node.isAligned ? "#fde047" : "#67e8f9",
          8
        );
        this.checkCollimatorBonus();
      }
    });

    this.state = "start"; // "start" | "playing" | "paused" | "gameover"
    this.score = 0;
    this.highScore = this.loadHighScore();
    this.unlockedLevel = this.loadUnlockedLevel();
    this.lives = CONFIG.PLAYER.INITIAL_LIVES;
    this.level = 1;

    this.orbs = [];
    this.hazards = [];
    this.particles = [];
    this.motes = this.createMotes();
    this.elapsedTime = 0;

    // Timed spore-drift contamination cycle
    this.driftState = "calm"; // "calm" | "warning" | "active"
    this.driftTimer = 14;
    this.driftSpores = [];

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

  loadUnlockedLevel() {
    try {
      const saved = sessionStorage.getItem("crystal_conservatory_unlocked");
      return saved ? Math.max(1, Math.min(3, parseInt(saved, 10) || 1)) : 1;
    } catch {
      return 1;
    }
  }

  saveUnlockedLevel() {
    try {
      sessionStorage.setItem("crystal_conservatory_unlocked", String(this.unlockedLevel));
    } catch {
      // Ignore storage errors
    }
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

  start(startingLevel = 1) {
    this.baseLevel = startingLevel;
    this.score = 0;
    this.lives = CONFIG.PLAYER.INITIAL_LIVES;
    this.level = startingLevel;
    this.orbs = [];
    this.hazards = [];
    this.particles = [];
    this.orbTimer = 0.5;
    this.hazardTimer = 0.9;
    this.elapsedTime = 0;
    this.driftState = "calm";
    // Slightly tighter spore-drift timing on higher levels
    this.driftTimer = startingLevel >= 3 ? 9 : startingLevel === 2 ? 11 : 14;
    this.driftSpores = [];
    this.alignCelebrated = false;
    this.victoryTimeout = null;
    this.collimator.setupLevel(startingLevel);
    this.player.reset(130, this.height * 0.48);

    this.setState("playing");
    this.updateHUD();

    if (this.victoryTimeout) {
      clearTimeout(this.victoryTimeout);
      this.victoryTimeout = null;
    }
    this.lastTime = performance.now();
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  continueNextLevel() {
    const nextLevel = Math.min(3, (this.baseLevel || 1) + 1);
    this.start(nextLevel);
  }

  getCanvasCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.width / rect.width;
    const scaleY = this.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  handleCanvasDown(event) {
    if (this.state !== "playing") return;
    const pos = this.getCanvasCoords(event);
    this.collimator.startDrag(pos.x, pos.y);
  }

  handleCanvasUp(event) {
    if (this.state !== "playing") return;
    const pos = this.getCanvasCoords(event);
    const result = this.collimator.endDrag(pos.x, pos.y);
    if (result.node && (result.rotated || result.moved)) {
      if (this.audio) {
        if (result.rotated) this.audio.playRotate();
        else this.audio.playSlide();
      }
      this.spawnBurst(
        result.node.targetX,
        result.node.targetY,
        result.node.isAligned ? "#fde047" : "#67e8f9",
        8
      );
      this.checkCollimatorBonus();
    }
  }

  handleCanvasClick(event, stepDeg) {
    if (this.state !== "playing") return;
    const pos = this.getCanvasCoords(event);
    const node = this.collimator.rotateAtPoint(pos.x, pos.y, stepDeg);
    if (node) {
      this.spawnBurst(node.x, node.y, node.isAligned ? "#fde047" : "#67e8f9", 8);
      this.checkCollimatorBonus();
    }
  }

  handleCanvasMove(event) {
    if (this.state !== "playing") return;
    const pos = this.getCanvasCoords(event);
    this.collimator.moveDrag(pos.x, pos.y);
  }

  rotateNearestNode(stepDeg) {
    if (this.state !== "playing") return;
    const node = this.collimator.rotateNearest(this.player.x, this.player.y, stepDeg);
    if (node) {
      this.spawnBurst(node.x, node.y, node.isAligned ? "#fde047" : "#67e8f9", 8);
      this.checkCollimatorBonus();
    }
  }

  checkCollimatorBonus() {
    if (this.collimator.allAligned && !this.alignCelebrated) {
      this.alignCelebrated = true;
      this.score += 50;
      if (this.score > this.highScore) {
        this.highScore = this.score;
        this.saveHighScore();
      }
      // Unlock the next level and save progress for this session
      const nextUnlock = Math.min(3, (this.baseLevel || 1) + 1);
      if (nextUnlock > this.unlockedLevel) {
        this.unlockedLevel = nextUnlock;
        this.saveUnlockedLevel();
      }
      if (typeof this.onLevelsUpdated === "function") {
        this.onLevelsUpdated();
      }
      this.spawnBurst(this.collimator.receiverX - 8, this.collimator.beamY, "#fde047", 24);
      this.spawnBurst(this.collimator.receiverX - 8, this.collimator.beamY, "#34d399", 16);
      if (this.audio) this.audio.playVictory();
      this.updateHUD();

      // Let the player enjoy the aligned aperture ripples, then show the victory screen
      this.victoryTimeout = setTimeout(() => {
        if (this.state === "playing" && this.collimator.allAligned) {
          if (this.ui.victorySummary) {
            this.ui.victorySummary.textContent =
              `Level ${this.baseLevel || 1} Cleared · Time: ${this.formatTime(this.elapsedTime)} · Score: ${this.score}`;
          }
          this.setState("victory");
        }
      }, 850);
    } else if (!this.collimator.allAligned) {
      this.alignCelebrated = false;
      if (this.victoryTimeout) {
        clearTimeout(this.victoryTimeout);
        this.victoryTimeout = null;
      }
    }
  }

  openMenu() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.setState("start");
    this.render();
  }

  openHowToPlay() {
    this.setState("howto");
  }

  openLevelSelect() {
    if (typeof this.onLevelsUpdated === "function") {
      this.onLevelsUpdated();
    }
    this.setState("levelselect");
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
    this.ui.howtoOverlay.classList.toggle("visible", nextState === "howto");
    this.ui.levelOverlay.classList.toggle("visible", nextState === "levelselect");
    this.ui.pauseOverlay.classList.toggle("visible", nextState === "paused");
    this.ui.victoryOverlay.classList.toggle("visible", nextState === "victory");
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

    // Update player & collimator nodes
    this.player.update(dt, this.input, this.width, this.height);
    this.collimator.update(dt);
    // Keep Level 1 calm as a controlled tutorial room (no contamination drift)
    if ((this.baseLevel || 1) > 1) {
      this.updateSporeDrift(dt);
    }
    this.updateHUD();

    // Difficulty scales with starting level + blossoms gathered
    this.level = (this.baseLevel || 1) + Math.floor(this.score / 100);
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

    // Spawn thorny spores (disabled in Level 1 tutorial room for beginners)
    if ((this.baseLevel || 1) > 1) {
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
        if (this.audio) this.audio.playHit();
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

  updateSporeDrift(dt) {
    this.driftTimer -= dt;

    if (this.driftState === "calm" && this.driftTimer <= 0) {
      this.driftState = "warning";
      this.driftTimer = 4;
    } else if (this.driftState === "warning" && this.driftTimer <= 0) {
      this.driftState = "active";
      this.driftTimer = 8;
      this.spawnDriftSpores();
    } else if (this.driftState === "active" && this.driftTimer <= 0) {
      this.driftState = "calm";
      this.driftTimer = 14;
    }

    // Drift floating contamination spores smoothly across the screen
    for (let i = this.driftSpores.length - 1; i >= 0; i -= 1) {
      const s = this.driftSpores[i];
      s.x -= s.speed * dt;
      s.y += Math.sin(this.elapsedTime * 2.2 + s.phase) * 26 * dt;
      if (this.driftState !== "active") {
        s.alpha -= dt * 0.6;
      }
      if (s.x < -24 || s.alpha <= 0) {
        this.driftSpores.splice(i, 1);
      }
    }

    // Replenish spores continuously while contamination is active
    if (this.driftState === "active" && this.driftSpores.length < 28 && Math.random() < dt * 8) {
      this.driftSpores.push(this.createDriftSpore(this.width + 16));
    }
  }

  createDriftSpore(x) {
    return {
      x,
      y: 64 + Math.random() * (this.height - 130),
      radius: 4 + Math.random() * 5.5,
      speed: 55 + Math.random() * 75,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.72 + Math.random() * 0.25,
      color: Math.random() > 0.45 ? "#c084fc" : "#fb7185",
    };
  }

  spawnDriftSpores() {
    for (let i = 0; i < 18; i += 1) {
      this.driftSpores.push(this.createDriftSpore(this.width + i * 32));
    }
  }

  drawSporeDrift(ctx) {
    if (this.driftState === "active") {
      ctx.save();
      ctx.fillStyle = "rgba(88, 28, 135, 0.14)";
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    // Floating contamination spores moving across the conservatory
    for (const s of this.driftSpores) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fdf4ff";
      ctx.beginPath();
      ctx.arc(s.x - s.radius * 0.25, s.y - s.radius * 0.25, s.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Warning / Active status banner
    if (this.state === "playing" && (this.driftState === "warning" || this.driftState === "active")) {
      const isWarn = this.driftState === "warning";
      const secs = Math.max(1, Math.ceil(this.driftTimer));
      const text = isWarn
        ? `⚠ Spore Drift Incoming in ${secs}s`
        : `☣ Spore Drift Active — ${secs}s`;
      const pulse = 0.78 + Math.sin(this.elapsedTime * 7) * 0.2;

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = "bold 12px system-ui, sans-serif";
      const bw = ctx.measureText(text).width + 28;
      ctx.fillStyle = isWarn ? "rgba(180, 83, 9, 0.9)" : "rgba(126, 34, 206, 0.9)";
      ctx.strokeStyle = isWarn ? "#fde047" : "#f0abfc";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(this.width / 2 - bw / 2, 48, bw, 24, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, this.width / 2, 60);
      ctx.restore();
    }
  }

  formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const mins = String(Math.floor(total / 60)).padStart(2, "0");
    const secs = String(total % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  updateHUD() {
    this.ui.score.textContent = String(this.score);
    this.ui.highScore.textContent = String(this.highScore);
    this.ui.lives.textContent = String(this.lives);
    this.ui.level.textContent = String(this.level);

    if (this.ui.timer) {
      this.ui.timer.textContent = this.formatTime(this.elapsedTime);
    }

    const aligned = this.collimator ? this.collimator.alignedCount : 0;
    const total = this.collimator ? this.collimator.nodes.length : 0;
    const pct = total > 0 ? Math.round((aligned / total) * 100) : 0;

    if (this.ui.objective) {
      this.ui.objective.textContent =
        this.collimator && this.collimator.allAligned
          ? "Complete! Rays Aligned"
          : `${aligned} / ${total} Nodes Aligned`;
    }
    if (this.ui.progressFill) {
      this.ui.progressFill.style.width = `${pct}%`;
    }
  }

  render() {
    const ctx = this.ctx;

    this.drawSkyAndSunbeams(ctx);
    this.drawGlassWalls(ctx);
    this.drawBotanicalLabInterior(ctx);
    this.drawHangingDecorations(ctx);
    this.drawMotes(ctx);
    this.drawBackgroundFoliage(ctx);

    // Pressed-flora collimator mechanism & parallel light rays
    this.collimator.draw(ctx, this.player.x, this.player.y);

    // Game entities
    for (const orb of this.orbs) orb.draw(ctx);
    for (const hazard of this.hazards) hazard.draw(ctx);
    this.player.draw(ctx);
    for (const particle of this.particles) particle.draw(ctx);

    // Foreground pots, flowers, spore drift, glass reflections, and warm frame
    this.drawConservatoryFloorAndPlants(ctx);
    this.drawSporeDrift(ctx);
    this.drawGlassReflections(ctx);
    this.drawCollimatorBadge(ctx);
    this.drawFrameHighlight(ctx);
  }

  drawCollimatorBadge(ctx) {
    if (this.state !== "playing") return;
    const aligned = this.collimator.alignedCount;
    const total = this.collimator.nodes.length;
    const done = this.collimator.allAligned;

    ctx.save();
    ctx.fillStyle = "rgba(11, 32, 29, 0.78)";
    ctx.strokeStyle = done ? "#fde047" : "rgba(167, 243, 208, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(this.width / 2 - 96, 14, 192, 28, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = done ? "#fef08a" : "#d1fae5";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      done ? "Collimator Aligned! (+50)" : `Nodes Aligned: ${aligned} / ${total}`,
      this.width / 2,
      28
    );
    ctx.restore();

    // Friendly step-by-step tutorial banner on Level 1
    if ((this.baseLevel || 1) === 1 && !done && this.collimator.nodes.length >= 2) {
      const n1 = this.collimator.nodes[0];
      const n2 = this.collimator.nodes[1];
      let hint = "";
      if (!n1.isAligned) {
        hint = "Tutorial: Click the (+) node (or press E) to rotate it onto the light rays.";
      } else if (n2.row !== this.collimator.beamRow) {
        hint = "Tutorial: Drag the (−) node down onto the golden middle rail!";
      } else {
        hint = "Tutorial: Align both nodes horizontally so the rays reach all 3 apertures.";
      }

      ctx.save();
      ctx.font = "bold 11.5px system-ui, sans-serif";
      const hw = ctx.measureText(hint).width + 26;
      ctx.fillStyle = "rgba(15, 58, 50, 0.9)";
      ctx.strokeStyle = "#6ee7b7";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(this.width / 2 - hw / 2, 48, hw, 24, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ecfdf5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(hint, this.width / 2, 60);
      ctx.restore();
    }
  }

  drawBotanicalLabInterior(ctx) {
    const w = this.width;
    const floorY = this.height - 52;
    const benchY = floorY - 72;

    ctx.save();

    // Wooden wall shelving on left & right sides
    ctx.fillStyle = "rgba(92, 58, 33, 0.72)";
    ctx.fillRect(28, 220, 175, 10);
    ctx.fillRect(w - 203, 220, 175, 10);

    // Small glass specimen jars on upper shelves
    const jarColors = ["#4ade80", "#f472b6", "#fbbf24", "#38bdf8", "#c084fc"];
    for (let i = 0; i < 4; i += 1) {
      this.drawSpecimenJar(ctx, 48 + i * 40, 220, jarColors[i % jarColors.length]);
      this.drawSpecimenJar(ctx, w - 183 + i * 40, 220, jarColors[(i + 2) % jarColors.length]);
    }

    // Long wooden botanical workbench along the back
    ctx.fillStyle = "rgba(74, 46, 26, 0.8)";
    ctx.fillRect(140, benchY, w - 280, 14);
    ctx.fillStyle = "rgba(56, 33, 18, 0.72)";
    ctx.fillRect(160, benchY + 14, 14, floorY - (benchY + 14));
    ctx.fillRect(w - 174, benchY + 14, 14, floorY - (benchY + 14));

    // Brass microscope on left side of bench
    ctx.save();
    ctx.translate(215, benchY);
    ctx.fillStyle = "#b45309";
    ctx.fillRect(-16, -6, 32, 6);
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -18, 12, Math.PI * 0.4, Math.PI * 1.65, false);
    ctx.stroke();
    ctx.fillStyle = "#f59e0b";
    ctx.save();
    ctx.translate(6, -28);
    ctx.rotate(-0.45);
    ctx.fillRect(-4, -18, 8, 22);
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(-5, -22, 10, 4);
    ctx.restore();
    ctx.restore();

    // Bubbling Erlenmeyer flasks in center of bench
    const pulse = Math.sin(this.elapsedTime * 3) * 2;
    this.drawFlask(ctx, 355, benchY, "#34d399", pulse);
    this.drawFlask(ctx, 405, benchY, "#fbbf24", -pulse);
    this.drawFlask(ctx, 455, benchY, "#f472b6", pulse * 0.8);

    // Test tube rack on right side of bench
    const rackX = 565;
    ctx.fillStyle = "#92400e";
    ctx.fillRect(rackX, benchY - 26, 68, 4);
    ctx.fillRect(rackX, benchY - 6, 68, 6);
    const tubeColors = ["#38bdf8", "#a7f3d0", "#c084fc", "#fb923c"];
    for (let i = 0; i < 4; i += 1) {
      const tx = rackX + 10 + i * 16;
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.fillRect(tx, benchY - 38, 8, 32);
      ctx.fillStyle = tubeColors[i];
      ctx.fillRect(tx + 1, benchY - 20 - (i % 2) * 5, 6, 14 + (i % 2) * 5);
    }

    // Stacked herbarium journals
    ctx.fillStyle = "#7c2d12";
    ctx.fillRect(675, benchY - 10, 46, 10);
    ctx.fillStyle = "#166534";
    ctx.fillRect(680, benchY - 19, 40, 9);
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(682, benchY - 17, 36, 2);

    ctx.restore();
  }

  drawSpecimenJar(ctx, x, shelfY, color) {
    ctx.save();
    ctx.fillStyle = "rgba(226, 252, 245, 0.28)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, shelfY - 30, 18, 28, 4);
    ctx.fill();
    ctx.stroke();

    // Cork lid
    ctx.fillStyle = "#b45309";
    ctx.fillRect(x + 2, shelfY - 34, 14, 5);

    // Botanical sample inside
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 9, shelfY - 14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawFlask(ctx, x, benchY, liquidColor, bubbleOffset) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 6, benchY - 38);
    ctx.lineTo(x + 6, benchY - 38);
    ctx.lineTo(x + 6, benchY - 24);
    ctx.lineTo(x + 18, benchY - 2);
    ctx.lineTo(x - 18, benchY - 2);
    ctx.lineTo(x - 6, benchY - 24);
    ctx.closePath();
    ctx.fillStyle = "rgba(224, 242, 254, 0.24)";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
    ctx.stroke();

    // Glowing liquid fill
    ctx.fillStyle = liquidColor;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(x - 10, benchY - 15);
    ctx.lineTo(x + 10, benchY - 15);
    ctx.lineTo(x + 16, benchY - 3);
    ctx.lineTo(x - 16, benchY - 3);
    ctx.closePath();
    ctx.fill();

    // Rising tiny bubble
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.arc(x + (bubbleOffset > 0 ? 3 : -3), benchY - 22 - Math.abs(bubbleOffset), 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawGlassReflections(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#e0f2fe";

    // Subtle slanted specular reflections across the entire glasshouse window
    ctx.beginPath();
    ctx.moveTo(110, 0);
    ctx.lineTo(155, 0);
    ctx.lineTo(45, this.height);
    ctx.lineTo(0, this.height);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(580, 0);
    ctx.lineTo(615, 0);
    ctx.lineTo(490, this.height);
    ctx.lineTo(455, this.height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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

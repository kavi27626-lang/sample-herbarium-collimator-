/**
 * Application entry point: wires up the canvas, UI overlays, and every button.
 */
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");

  const ui = {
    score: document.getElementById("score"),
    highScore: document.getElementById("high-score"),
    lives: document.getElementById("lives"),
    level: document.getElementById("level"),
    timer: document.getElementById("timer"),
    objective: document.getElementById("objective"),
    progressFill: document.getElementById("progress-fill"),
    finalScore: document.getElementById("final-score"),
    startOverlay: document.getElementById("start-overlay"),
    howtoOverlay: document.getElementById("howto-overlay"),
    levelOverlay: document.getElementById("level-overlay"),
    pauseOverlay: document.getElementById("pause-overlay"),
    victoryOverlay: document.getElementById("victory-overlay"),
    victorySummary: document.getElementById("victory-summary"),
    gameOverOverlay: document.getElementById("gameover-overlay"),
  };

  const game = new Game(canvas, ui);

  // Main menu buttons
  document.getElementById("start-btn").addEventListener("click", () => game.start(1));
  document.getElementById("how-to-play-btn").addEventListener("click", () => game.openHowToPlay());
  document.getElementById("level-select-btn").addEventListener("click", () => game.openLevelSelect());

  // How to Play buttons
  document.getElementById("howto-play-btn").addEventListener("click", () => game.start(1));
  document.getElementById("howto-back-btn").addEventListener("click", () => game.openMenu());

  // Level Selection buttons
  document.querySelectorAll(".level-card").forEach((card) => {
    card.addEventListener("click", () => {
      const level = parseInt(card.dataset.level, 10) || 1;
      game.start(level);
    });
  });
  document.getElementById("level-back-btn").addEventListener("click", () => game.openMenu());

  // Victory buttons
  document.getElementById("victory-continue-btn").addEventListener("click", () => game.continueNextLevel());
  document.getElementById("victory-restart-btn").addEventListener("click", () => game.start(game.baseLevel || 1));
  document.getElementById("victory-menu-btn").addEventListener("click", () => game.openMenu());

  // Pause & Game Over buttons
  document.getElementById("resume-btn").addEventListener("click", () => game.togglePause());
  document.getElementById("pause-menu-btn").addEventListener("click", () => game.openMenu());
  document.getElementById("restart-btn").addEventListener("click", () => game.start(game.baseLevel || 1));
  document.getElementById("gameover-menu-btn").addEventListener("click", () => game.openMenu());
});

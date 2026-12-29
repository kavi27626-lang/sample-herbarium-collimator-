/**
 * Application entry point: wires up the canvas, UI elements, and Game instance.
 */
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");

  const ui = {
    score: document.getElementById("score"),
    highScore: document.getElementById("high-score"),
    lives: document.getElementById("lives"),
    level: document.getElementById("level"),
    finalScore: document.getElementById("final-score"),
    startOverlay: document.getElementById("start-overlay"),
    pauseOverlay: document.getElementById("pause-overlay"),
    gameOverOverlay: document.getElementById("gameover-overlay"),
  };

  const game = new Game(canvas, ui);

  document.getElementById("start-btn").addEventListener("click", () => game.start());
  document.getElementById("restart-btn").addEventListener("click", () => game.start());
  document.getElementById("resume-btn").addEventListener("click", () => game.togglePause());
});

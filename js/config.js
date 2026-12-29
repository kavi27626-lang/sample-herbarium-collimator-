/**
 * Global configuration and constants for Starlight Runner.
 */
const CONFIG = {
  CANVAS_WIDTH: 900,
  CANVAS_HEIGHT: 540,
  STORAGE_KEY: "starlight_runner_high_score",

  PLAYER: {
    RADIUS: 18,
    SPEED: 340,
    INITIAL_LIVES: 3,
    INVULNERABLE_TIME: 1.4, // seconds after taking a hit
    COLOR: "#38bdf8",
  },

  SPAWN: {
    ORB_INTERVAL: 1.15,
    HAZARD_INTERVAL: 0.95,
    MIN_HAZARD_INTERVAL: 0.35,
  },

  ORB: {
    RADIUS: 10,
    POINTS: 10,
    BASE_SPEED: 165,
    COLOR: "#facc15",
  },

  HAZARD: {
    MIN_RADIUS: 14,
    MAX_RADIUS: 28,
    BASE_SPEED: 200,
    COLOR: "#fb7185",
  },

  BACKGROUND: {
    STAR_COUNT: 75,
  },
};

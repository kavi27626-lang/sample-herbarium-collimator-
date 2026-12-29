/**
 * Global configuration and constants for Crystal Conservatory.
 */
const CONFIG = {
  CANVAS_WIDTH: 900,
  CANVAS_HEIGHT: 540,
  STORAGE_KEY: "crystal_conservatory_high_score",

  PLAYER: {
    RADIUS: 18,
    SPEED: 340,
    INITIAL_LIVES: 3,
    INVULNERABLE_TIME: 1.4,
    COLOR: "#fde047",
    WING_COLOR: "rgba(167, 243, 208, 0.85)",
  },

  SPAWN: {
    ORB_INTERVAL: 1.1,
    HAZARD_INTERVAL: 1.0,
    MIN_HAZARD_INTERVAL: 0.38,
  },

  ORB: {
    RADIUS: 12,
    POINTS: 10,
    BASE_SPEED: 155,
    COLORS: ["#f472b6", "#fbbf24", "#c084fc", "#38bdf8", "#fb923c"],
  },

  HAZARD: {
    MIN_RADIUS: 14,
    MAX_RADIUS: 24,
    BASE_SPEED: 190,
    COLOR: "#6b21a8",
    SPIKE_COLOR: "#e11d48",
  },

  BACKGROUND: {
    MOTE_COUNT: 48,
  },
};

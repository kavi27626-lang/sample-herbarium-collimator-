/**
 * Lightweight Web Audio synthesizer for Crystal Conservatory.
 * Provides gentle botanical adventure background music and crisp SFX
 * with completely separate Music and SFX toggles (no external files required).
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.musicTimer = null;
    this.noteIndex = 0;

    // Gentle pentatonic botanical melody (Hz)
    this.melody = [
      261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66,
      261.63, 392.0, 440.0, 523.25, 587.33, 523.25, 392.0, 329.63,
    ];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
  }

  startMusic() {
    if (!this.musicEnabled || this.musicTimer) return;
    this.ensureContext();
    this.musicTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
      const freq = this.melody[this.noteIndex % this.melody.length];
      this.noteIndex += 1;
      this.playTone(freq, 0.55, "sine", 0.04);
    }, 620);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playTone(freq, duration, type = "sine", volume = 0.08, endFreq = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playButton() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(520, 0.09, "triangle", 0.07, 680);
  }

  playRotate() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(420, 0.08, "sine", 0.07, 560);
  }

  playSlide() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(280, 0.09, "triangle", 0.06, 360);
  }

  playInvalid() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(190, 0.16, "sawtooth", 0.05, 130);
  }

  playAlign() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(523.25, 0.18, "sine", 0.08);
    setTimeout(() => this.playTone(659.25, 0.22, "sine", 0.08), 80);
  }

  playVictory() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 0.35, "triangle", 0.08), idx * 110);
    });
  }

  playHit() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(220, 0.22, "sawtooth", 0.07, 90);
  }
}

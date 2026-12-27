(function () {
  window.LC = window.LC || {};

  // Procedural Web Audio synthesizer with separate SFX + Ambient Forest Music channels!
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicMuted = false;
      this.platformEnabled = true;
      this.paused = false;
      this.unlocked = false;
      this.noiseBuf = null;
      this.master = null;
      this.sfxGain = null;
      this.musicGain = null;
      this.ambientTimer = null;
      this.lastCoinAt = 0;
      this.coinPitchStep = 0;
      this.lastCrackle = 0;
      this.nightMode = false;
      this.chordStep = 0;
    }

    isActive() {
      return !this.muted && this.platformEnabled && !this.paused && this.ctx && this.ctx.state === 'running';
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended' && !this.paused) this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        if (!this.ctx) {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = (this.muted || !this.platformEnabled) ? 0 : 0.44;
          this.master.connect(this.ctx.destination);

          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = 1.0;
          this.sfxGain.connect(this.master);

          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = this.musicMuted ? 0 : 0.36;
          this.musicGain.connect(this.master);

          const sr = this.ctx.sampleRate;
          this.noiseBuf = this.ctx.createBuffer(1, sr * 1.4, sr);
          const data = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

          this.startAmbientLoop();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        this.unlocked = true;
      } catch (_) {}
    }

    startAmbientLoop() {
      if (this.ambientTimer) clearInterval(this.ambientTimer);
      // Soft atmospheric forest plucks (calm during day, moody minor at night!)
      const dayNotes = [293.66, 349.23, 440.0, 523.25, 392.0];
      const nightNotes = [220.0, 261.63, 293.66, 196.0, 329.63];
      this.ambientTimer = setInterval(() => {
        if (document.hidden || !this.isActive() || this.musicMuted) return;
        const scale = this.nightMode ? nightNotes : dayNotes;
        const freq = scale[this.chordStep % scale.length];
        this.chordStep++;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = this.nightMode ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 2.2);
      }, 2400);
    }

    setNightMode(isNight) {
      this.nightMode = !!isNight;
    }

    setMuted(m) {
      this.muted = !!m;
      this.syncGain();
    }

    setMusicMuted(m) {
      this.musicMuted = !!m;
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.36, this.ctx.currentTime, 0.05);
      }
    }

    setPlatformEnabled(enabled) {
      this.platformEnabled = !!enabled;
      this.syncGain();
    }

    setPaused(p) {
      this.paused = !!p;
      if (this.ctx) {
        if (p) this.ctx.suspend().catch(() => {});
        else if (!this.muted && this.platformEnabled) this.ctx.resume().catch(() => {});
      }
    }

    syncGain() {
      if (!this.master || !this.ctx) return;
      const target = (this.muted || !this.platformEnabled) ? 0 : 0.44;
      this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }

    tone(type, freq, endFreq, dur, vol = 0.25, delay = 0, jitter = 0) {
      if (!this.isActive()) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const j = jitter ? (1 + (Math.random() * 2 - 1) * jitter) : 1;
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq * j), t);
      if (endFreq !== null && endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * j), t + dur);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    noise(freq, q, dur, vol = 0.16, filterType = 'bandpass', delay = 0) {
      if (!this.isActive() || !this.noiseBuf) return;
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.setValueAtTime(freq, t);
      filt.Q.setValueAtTime(q, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      src.start(t, Math.random() * 0.5, dur + 0.02);
    }

    playCrackle(intensity = 0.5) {
      if (!this.isActive()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrackle < 0.09) return;
      this.lastCrackle = now;
      if (Math.random() < 0.25 + intensity * 0.35) {
        this.noise(1600 + Math.random() * 2400, 3.2, 0.03 + Math.random() * 0.04, 0.045 * intensity, 'bandpass');
      }
    }

    click() { this.tone('triangle', 540, 340, 0.05, 0.15); }
    chop() { this.tone('triangle', 175, 62, 0.095, 0.32, 0, 0.1); this.noise(920 + Math.random() * 380, 1.5, 0.06, 0.18); }
    mine() { this.tone('square', 920, 440, 0.07, 0.14, 0, 0.09); this.tone('triangle', 260, 110, 0.09, 0.24, 0, 0.08); this.noise(2400, 2.2, 0.05, 0.12); }
    berry() { this.tone('sine', 420, 680, 0.09, 0.18); this.tone('sine', 640, 920, 0.11, 0.14, 0.04); }
    coin() {
      const now = performance.now();
      this.coinPitchStep = (now - this.lastCoinAt < 900) ? Math.min(8, this.coinPitchStep + 1) : 0;
      this.lastCoinAt = now;
      const base = 780 * Math.pow(1.06, this.coinPitchStep);
      this.tone('sine', base, base * 1.48, 0.09, 0.16);
      this.tone('triangle', base * 1.5, base * 2, 0.14, 0.11, 0.045);
    }
    gem() { [880, 1175, 1568, 2093].forEach((n, i) => this.tone('sine', n, n * 1.03, 0.22, 0.16, i * 0.05)); }
    stoke() { this.noise(480, 0.9, 0.34, 0.22, 'lowpass'); this.tone('triangle', 140, 320, 0.24, 0.22); this.tone('sine', 280, 560, 0.28, 0.14, 0.06); }
    build() { this.tone('square', 220, 120, 0.08, 0.18); this.tone('triangle', 340, 520, 0.14, 0.2, 0.06); this.noise(1400, 1.5, 0.08, 0.14); this.tone('sine', 660, 880, 0.16, 0.14, 0.11); }
    rebuild() { this.build(); this.tone('triangle', 520, 740, 0.18, 0.16, 0.14); }
    mortarLaunch() { this.tone('sine', 135, 48, 0.24, 0.36, 0, 0.08); this.noise(240, 0.9, 0.22, 0.28, 'lowpass'); }
    dash() { this.noise(750, 0.9, 0.18, 0.22, 'bandpass'); this.tone('sine', 260, 120, 0.15, 0.14); }
    swing() { this.noise(620, 1.4, 0.085, 0.12); }
    hit() { this.tone('sawtooth', 180, 68, 0.085, 0.2, 0, 0.1); this.noise(550, 1.1, 0.06, 0.14); }
    playerHurt() { this.tone('sawtooth', 190, 58, 0.22, 0.3); this.noise(380, 0.8, 0.16, 0.22, 'lowpass'); }
    enemyDie() { this.tone('triangle', 320 + Math.random() * 90, 95, 0.12, 0.18); this.noise(1200, 1.8, 0.08, 0.11); }
    turretShoot() { this.tone('triangle', 520, 190, 0.065, 0.13); this.noise(1800, 2.0, 0.04, 0.07); }
    heartbeat() { this.tone('sine', 68, 42, 0.14, 0.32); this.tone('sine', 62, 40, 0.12, 0.22, 0.19); }
    twilightHorn() { this.tone('sawtooth', 146.8, 138.5, 0.95, 0.12); this.tone('triangle', 220, 207.6, 0.95, 0.11); this.noise(300, 0.7, 0.9, 0.08, 'lowpass'); }
    bloodMoon() { this.tone('sawtooth', 98, 92, 1.1, 0.15); this.tone('sawtooth', 103.8, 97.5, 1.1, 0.11); this.tone('sine', 196, 130, 0.9, 0.14, 0.15); }
    bossRoar() { this.tone('sawtooth', 120, 48, 0.75, 0.26); this.tone('square', 92, 42, 0.68, 0.14, 0.04); this.noise(240, 1.0, 0.65, 0.26, 'lowpass'); }
    bossVictory() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { this.tone('triangle', f, f * 1.01, 0.45, 0.2, i * 0.09); }); }
    questDone() { [587.33, 739.99, 880].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.25, 0.18, i * 0.06)); }
    feverStart() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone('sawtooth', f, f * 1.03, 0.18, 0.10, i * 0.04)); this.tone('sine', 1046.5, 1318.5, 0.34, 0.14, 0.12); }
    dawnChime() { [392, 493.88, 587.33, 783.99].forEach((f, i) => { this.tone('triangle', f, f * 1.01, 0.55, 0.16, i * 0.09); this.tone('sine', f * 2, f * 2, 0.4, 0.06, i * 0.09); }); }
    chestOpen() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone('triangle', f, f * 1.02, 0.34, 0.2, i * 0.065)); this.noise(2200, 2.5, 0.18, 0.09, 'highpass', 0.18); }
    gameOver() { [293.66, 261.63, 220, 164.81].forEach((f, i) => this.tone('triangle', f, f * 0.95, 0.42, 0.2, i * 0.18)); }
    upgrade() { this.tone('triangle', 440, 660, 0.11, 0.2); this.tone('sine', 660, 990, 0.16, 0.18, 0.07); }
    pistolShot() { this.noise(2100, 1.2, 0.09, 0.24); this.tone('sawtooth', 520, 110, 0.09, 0.18); }
    scatterShot() { this.noise(1100, 0.85, 0.18, 0.30, 'lowpass'); this.tone('triangle', 210, 55, 0.16, 0.24); }
    weaponSwitch() { this.tone('sine', 620, 880, 0.065, 0.12); }
    coinArrive() { this.tone('sine', 1120 + Math.random() * 180, 1580, 0.055, 0.07); }
    explosion() { this.noise(180, 0.8, 0.38, 0.34, 'lowpass'); this.tone('sawtooth', 120, 38, 0.32, 0.26, 0, 0.08); this.tone('triangle', 220, 60, 0.22, 0.18, 0.02); }
    collapse() { this.noise(420, 0.9, 0.44, 0.3, 'lowpass'); this.tone('square', 110, 40, 0.28, 0.16); this.noise(1400, 1.4, 0.18, 0.16, 'bandpass', 0.08); }
  }

  window.LC.Audio = new SoundEngine();
})();

/* Hexa Sort ASMR Audio — Dreamy Relaxing Pad BGM + Tactile Ascending Card-Flip & Stack-Clear ASMR SFX */

const HS_MUSIC_KEY = 'hexa_sort_music_on_v1';
const HS_SFX_KEY = 'hexa_sort_sfx_on_v1';

function hHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

class HexaAudio {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.musicFilter = null;
    this.sfxGain = null;

    this.musicEnabled = localStorage.getItem(HS_MUSIC_KEY) !== '0';
    this.sfxEnabled = localStorage.getItem(HS_SFX_KEY) !== '0';
    this.unlocked = false;
    this.playing = false;
    this.timerId = null;
    this.nextTime = 0;
    this.step = 0;
    this.isHidden = false;

    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    document.addEventListener('visibilitychange', () => {
      this.isHidden = document.hidden;
      if (this.isHidden) {
        this.stopScheduler();
        if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else {
        if (this.ctx && (this.musicEnabled || this.sfxEnabled)) this.ctx.resume().catch(() => {});
        if (this.musicEnabled && this.playing) this.startScheduler();
      }
    });
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 2400;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.28 : 0;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 1 : 0;
      this.sfxGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended' && !this.isHidden) ctx.resume().catch(() => {});
    if (!this.unlocked) {
      try {
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
        this.unlocked = true;
      } catch (_) {}
    }
    if (this.musicEnabled && !this.playing && !this.isHidden) {
      this.playing = true;
      this.startScheduler();
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    try { localStorage.setItem(HS_MUSIC_KEY, this.musicEnabled ? '1' : '0'); } catch (_) {}
    const ctx = this.ensureCtx();
    if (ctx && this.musicGain) {
      const now = ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.28 : 0, now, 0.05);
    }
    if (this.musicEnabled) {
      this.playing = true;
      this.unlock();
      this.startScheduler();
    } else {
      this.stopScheduler();
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    try { localStorage.setItem(HS_SFX_KEY, this.sfxEnabled ? '1' : '0'); } catch (_) {}
    const ctx = this.ensureCtx();
    if (ctx && this.sfxGain) {
      this.sfxGain.gain.setValueAtTime(this.sfxEnabled ? 1 : 0, ctx.currentTime);
    }
    if (this.sfxEnabled) {
      this.unlock();
      this.flip(2);
    }
    return this.sfxEnabled;
  }

  startScheduler() {
    if (this.timerId || !this.ctx || !this.musicEnabled || this.isHidden) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timerId = setInterval(() => this.tick(), 40);
  }

  stopScheduler() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  tick() {
    if (!this.ctx || !this.musicEnabled || this.isHidden) return;
    while (this.nextTime < this.ctx.currentTime + 0.16) {
      this.scheduleSpa(this.step, this.nextTime);
      this.nextTime += 60 / 86 / 2;
      this.step = (this.step + 1) % 32;
    }
  }

  mNote(freq, t, dur, vol = 0.075, type = 'sine', attack = 0.025) {
    if (!this.ctx || !this.musicFilter) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.musicFilter);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  scheduleSpa(step, t) {
    const bar = Math.floor(step / 8);
    const b = step % 8;
    const bars = [
      { bass: 48, pad: [60, 64, 67, 74], kalimba: [76, 0, 79, 0, 84, 79, 76, 0] },
      { bass: 45, pad: [57, 60, 64, 71], kalimba: [72, 0, 76, 0, 81, 76, 72, 0] },
      { bass: 41, pad: [53, 57, 60, 67], kalimba: [69, 0, 72, 0, 77, 72, 69, 0] },
      { bass: 43, pad: [55, 59, 62, 69], kalimba: [71, 0, 74, 0, 79, 74, 71, 0] }
    ];
    const br = bars[bar];
    if (b === 0) {
      for (const n of br.pad) this.mNote(hHz(n), t, 2.5, 0.045, 'sine', 0.2);
      this.mNote(hHz(br.bass), t, 1.5, 0.095, 'triangle', 0.03);
    }
    const k = br.kalimba[b];
    if (k > 0) this.mNote(hHz(k), t, 0.44, 0.072, 'sine', 0.01);
  }

  /* ==================== ASMR Tactile SFX ==================== */

  sfx({ freq = 440, freqEnd = null, type = 'sine', dur = 0.09, vol = 0.1, delay = 0 }) {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) o.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  pick() {
    this.sfx({ freq: 420, freqEnd: 560, type: 'sine', dur: 0.055, vol: 0.08 });
  }

  place() {
    this.sfx({ freq: 270, freqEnd: 175, type: 'triangle', dur: 0.065, vol: 0.11 });
  }

  // ASMR crisp ascending woody-marimba click per flipping tile!
  flip(index = 0) {
    const scale = [440, 493.88, 523.25, 587.33, 659.25, 739.99, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51];
    const f = scale[Math.min(scale.length - 1, index)];
    this.sfx({ freq: f, freqEnd: f * 1.06, type: 'triangle', dur: 0.075, vol: 0.1 });
  }

  // Crisp bubbly ASMR stack clear pop!
  popClear(index = 0) {
    const f = 523.25 * Math.pow(1.065, Math.min(16, index));
    this.sfx({ freq: f, freqEnd: f * 1.25, type: 'sine', dur: 0.085, vol: 0.11 });
  }

  hammer() {
    this.sfx({ freq: 185, freqEnd: 52, type: 'sawtooth', dur: 0.22, vol: 0.16 });
    this.sfx({ freq: 520, freqEnd: 180, type: 'triangle', dur: 0.14, vol: 0.1, delay: 0.02 });
  }

  swap() {
    this.sfx({ freq: 440, freqEnd: 660, type: 'sine', dur: 0.08, vol: 0.09 });
    this.sfx({ freq: 660, freqEnd: 880, type: 'sine', dur: 0.08, vol: 0.08, delay: 0.05 });
  }

  levelClear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.sfx({ freq: f, type: 'triangle', dur: 0.25, vol: 0.11, delay: i * 0.065 });
    });
  }

  gameOver() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) => {
      this.sfx({ freq: f, type: 'triangle', dur: 0.22, vol: 0.09, delay: i * 0.11 });
    });
  }
}

window.HexaAudio = HexaAudio;

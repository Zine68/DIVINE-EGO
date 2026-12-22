/* =========================================================
   Divine Ego — Sound Effects (Web Audio API)
   ========================================================= */
window.SoundFX = {
  _ctx: null,
  _ctxInit() {
    if (!this._ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this._ctx = new AC();
    }
    return this._ctx;
  },
  _beep(freq, duration = 0.12, type = 'sine', gainVal = 0.05, delay = 0) {
    const ctx = this._ctxInit();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = gainVal;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const t = ctx.currentTime + delay;
      osc.start(t);
      osc.stop(t + duration);
    } catch {}
  },
  success() {
    this._beep(660, 0.1, 'sine', 0.06, 0);
    this._beep(880, 0.14, 'sine', 0.06, 0.12);
  },
  pop() {
    this._beep(520, 0.08, 'triangle', 0.05, 0);
  },
  bell() {
    this._beep(760, 0.09, 'sine', 0.04, 0);
    this._beep(1040, 0.09, 'sine', 0.03, 0.1);
  },
  error() {
    this._beep(220, 0.16, 'sawtooth', 0.05, 0);
  }
};
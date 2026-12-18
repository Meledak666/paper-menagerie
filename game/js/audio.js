// THE PAPER MENAGERIE — synthesized sound: koto plucks, paper swishes,
// a wooden knock for damage and a small pentatonic flourish for victory.
// WebAudio only; nothing is loaded and everything respects the mute key.
"use strict";

const Sound = {
  ctx: null,
  muted: false,
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ }
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },
  tone(freq, dur, type, gain, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain || 0.12, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },
  noise(dur, gain, freq) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq || 1800;
    const amp = ctx.createGain();
    amp.gain.value = gain || 0.08;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t);
  },
  deal() { this.noise(0.12, 0.07, 2400); },
  fold() { this.noise(0.16, 0.1, 1200); this.tone(392, 0.18, "triangle", 0.1); },
  select() { this.tone(659, 0.08, "sine", 0.07); },
  attack() { this.noise(0.1, 0.12, 700); this.tone(196, 0.16, "square", 0.06, 98); },
  hurt() { this.tone(147, 0.2, "sawtooth", 0.07, 73); },
  spell() { this.tone(880, 0.3, "sine", 0.09, 1760); this.noise(0.25, 0.05, 3200); },
  heal() { this.tone(523, 0.25, "sine", 0.09); setTimeout(() => this.tone(784, 0.3, "sine", 0.09), 90); },
  death() { this.noise(0.3, 0.1, 500); this.tone(262, 0.35, "triangle", 0.08, 131); },
  turn() { this.tone(440, 0.12, "triangle", 0.08); },
  win() {
    [523, 587, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.45, "triangle", 0.12), i * 130));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.5, "triangle", 0.11), i * 170));
  },
};

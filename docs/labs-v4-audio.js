// Web Audio is created ONLY after a person presses a sound control.
// All sounds are modern synthesized examples, not recreated historic acoustics.
export class TeachingSound {
  constructor() {
    this.ctx = null;
    this.nodes = new Set();
    this.timers = new Set();
  }
  async enable() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) throw Error("Web Audio unavailable");
    if (!this.ctx || this.ctx.state === "closed") this.ctx = new AC();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    return this.ctx;
  }
  track(node) {
    this.nodes.add(node);
    node.onended = () => {
      this.nodes.delete(node);
      try {
        node.disconnect();
      } catch {}
    };
    return node;
  }
  stop() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    for (const node of this.nodes) {
      try {
        node.stop();
      } catch {}
      try {
        node.disconnect();
      } catch {}
    }
    this.nodes.clear();
  }
  close() {
    this.stop();
    if (this.ctx && this.ctx.state !== "closed")
      this.ctx.close().catch(() => {});
    this.ctx = null;
  }
  async tone(frequencies, duration = 2) {
    this.stop();
    const ctx = await this.enable(),
      start = ctx.currentTime + 0.025;
    if (
      !frequencies.length ||
      frequencies.some((f) => !Number.isFinite(f) || f < 20 || f > 8000)
    )
      throw Error("outside audible demonstration range");
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(
      0.085 / frequencies.length,
      start + 0.04,
    );
    gain.gain.setValueAtTime(
      0.085 / frequencies.length,
      start + Math.max(0.05, duration - 0.14),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(ctx.destination);
    for (const f of frequencies) {
      const o = this.track(ctx.createOscillator());
      o.type = "sine";
      o.frequency.value = f;
      o.connect(gain);
      o.start(start);
      o.stop(start + duration + 0.025);
      o.onended = () => {
        this.nodes.delete(o);
        try {
          o.disconnect();
          if (!this.nodes.size) gain.disconnect();
        } catch {}
      };
    }
  }
  async compare(a, b) {
    await this.tone([a], 0.9);
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      this.tone([b], 0.9).catch(() => {});
    }, 1050);
    this.timers.add(timer);
  }
  async pluck(f, kind = "string") {
    this.stop();
    const ctx = await this.enable(),
      sr = ctx.sampleRate;
    if (!Number.isFinite(f) || f < 20 || f > 8000)
      throw Error("outside audible demonstration range");
    // Karplus–Strong noise-initialized delay loop. The short averaging filter is
    // a timbre approximation; the simultaneous comparison oscillator is exact.
    const period = sr / f,
      delay = Math.max(3, Math.round(period - 0.5)),
      duration = Math.min(3, Math.max(1.5, 600 / f)),
      length = Math.floor(sr * duration);
    const buffer = ctx.createBuffer(1, length, sr),
      out = buffer.getChannelData(0),
      ring = new Float32Array(delay);
    // Deterministic noise avoids inconsistent visual recordings without using files.
    let seed = 0x5e6d57;
    for (let j = 0; j < delay; j++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      ring[j] = (seed >>> 0) / 2147483648 - 1;
    }
    let max = 0.001;
    for (let i = 0; i < length; i++) {
      const k = i % delay,
        next = (k + 1) % delay,
        s = ring[k];
      ring[k] = 0.996 * (s + ring[next]) * 0.5;
      // A gently falling filter and envelope distinguish the bell-like timbre.
      const mix =
        kind === "bell"
          ? s * 0.62 +
            Math.sin((2 * Math.PI * f * i) / sr) *
              0.2 *
              Math.exp((-3 * i) / sr) +
            Math.sin((2 * Math.PI * f * 2.76 * i) / sr) *
              0.14 *
              Math.exp((-6 * i) / sr)
          : s;
      out[i] = mix * Math.exp((-1.7 * i) / sr) * Math.min(1, i / (sr * 0.007));
      max = Math.max(max, Math.abs(out[i]));
    }
    for (let i = 0; i < length; i++) out[i] = (out[i] / max) * 0.12;
    const src = this.track(ctx.createBufferSource());
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(ctx.currentTime + 0.025);
    src.stop(ctx.currentTime + duration + 0.05);
  }
  async tick() {
    const ctx = await this.enable(),
      o = this.track(ctx.createOscillator()),
      g = ctx.createGain(),
      at = ctx.currentTime + 0.005;
    o.type = "sine";
    o.frequency.setValueAtTime(840, at);
    o.frequency.exponentialRampToValueAtTime(420, at + 0.095);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.055, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + 0.14);
    o.onended = () => {
      this.nodes.delete(o);
      o.disconnect();
      g.disconnect();
    };
  }
}

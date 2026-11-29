// Sound: tiny synthesised effects through WebAudio, no audio files. A thud
// is filtered noise, a click a short blip, a boom a low sweep. Everything is
// created on first use, after a player gesture, so browsers allow it.
export class AudioFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** A low thud whose volume follows the impact speed. */
  thud(speed) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const volume = Math.min(0.5, speed / 2400);
    if (volume < 0.05) return;
    const dur = 0.12;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }

  /** A short UI blip for picking a tool or placing a part. */
  blip(freq = 660, dur = 0.06, volume = 0.12) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  click() {
    this.blip(720, 0.05, 0.1);
  }

  place() {
    this.blip(440, 0.07, 0.12);
  }

  erase() {
    this.blip(220, 0.09, 0.12);
  }

  win() {
    this.blip(523, 0.12, 0.15);
    setTimeout(() => this.blip(659, 0.12, 0.15), 110);
    setTimeout(() => this.blip(784, 0.2, 0.15), 220);
  }

  /** A boom: a falling low sine plus a burst of noise. */
  boom() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
    this.thud(2400);
  }
}

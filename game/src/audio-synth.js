// audio-synth.js — all sound is synthesised with WebAudio, no audio files.
// A two-oscillator engine note follows your speed, a chiptune loop plays in
// each track's own scale, and every item and event has its own blip.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.musicStep = 0;
    this.trackDef = null;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  setEngine(speedFraction, racing) {
    if (!this.ctx) return;
    const target = racing ? 0.05 + speedFraction * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(70 + speedFraction * 260, this.ctx.currentTime, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedFraction * 1600, this.ctx.currentTime, 0.1);
  }

  tone(freq, duration, type = "square", volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noiseBurst(duration, volume = 0.2, filterFreq = 1200) {
    if (!this.ctx || this.muted) return;
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
  }

  playCountdown(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, "square", 0.2); }
  playBoost() { this.noiseBurst(0.5, 0.16, 2400); this.tone(300, 0.45, "sawtooth", 0.1, 900); }
  playPickup() { this.tone(660, 0.1, "square", 0.14); this.tone(990, 0.16, "square", 0.14, null, 0.08); }
  playCoin() { this.tone(1320, 0.09, "square", 0.1); this.tone(1760, 0.14, "square", 0.1, null, 0.06); }
  playHit() { this.noiseBurst(0.35, 0.26, 700); this.tone(220, 0.35, "square", 0.16, 60); }
  playShieldBlock() { this.tone(520, 0.2, "sine", 0.2, 780); }
  playZap() { this.tone(1400, 0.3, "sawtooth", 0.14, 200); this.noiseBurst(0.25, 0.12, 3000); }
  playLaunch() { this.tone(400, 0.3, "square", 0.14, 1200); }
  playLap() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, "square", 0.15, null, i * 0.1)); }
  playFinish(win) {
    const notes = win ? [523, 659, 784, 1047, 784, 1047] : [392, 440, 523, 659];
    notes.forEach((f, i) => this.tone(f, 0.24, "square", 0.16, null, i * 0.14));
  }
  playClick() { this.tone(740, 0.07, "square", 0.1); }

  updateMusic(dt, trackDef, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.trackDef = trackDef;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const scale = trackDef.musicScale;
    const pattern = [0, 2, 4, 2, 3, 4, 2, 1, 0, 2, 4, 4, 3, 2, 1, 2];
    const step = this.musicStep++;
    const degree = pattern[step % pattern.length];
    const semis = scale[degree % scale.length] + (degree >= scale.length ? 12 : 0);
    const freq = trackDef.musicRoot * Math.pow(2, semis / 12);
    this.tone(freq, 0.19, "triangle", 0.11);
    if (step % 4 === 0) this.tone(trackDef.musicRoot / 2, 0.4, "sine", 0.16);
    if (step % 8 === 4) this.noiseBurst(0.05, 0.04, 6000);
  }
}

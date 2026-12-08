export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.ambientNodes = [];
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.initialized = false;
  }

  ensureContext() {
    if (!this.initialized) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.musicEnabled ? 0.16 : 0.0;
      this.ambientGain.connect(this.masterGain);

      this._startAmbientDrone();
      this.initialized = true;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return true;
  }

  _startAmbientDrone() {
    if (!this.ctx) return;
    // Deep Tron Grid D-minor synth pad with slow breathing lowpass filter
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 2.5;
    filter.connect(this.ambientGain);

    // Slow LFO modulating filter cutoff
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const freqs = [73.42, 110.0, 146.83, 220.0]; // D2, A2, D3, A3
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freqs[i];
      osc.detune.value = (i - 1.5) * 6;
      g.gain.value = i === 0 ? 0.28 : 0.16;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      this.ambientNodes.push(osc, g);
    }
    this.ambientNodes.push(lfo, lfoGain, filter);
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.ctx && this.ambientGain) {
      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(this.musicEnabled ? 0.16 : 0.0, now, 0.25);
    }
    return this.musicEnabled;
  }

  playSelect() {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.085);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playMove() {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    // Futuristic light-glide whoosh
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.32);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.16);
    filter.Q.value = 2.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.35);

    // Soft magnetic lock-in thump
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(160, now + 0.24);
    thump.frequency.exponentialRampToValueAtTime(55, now + 0.36);

    thumpGain.gain.setValueAtTime(0.001, now + 0.24);
    thumpGain.gain.linearRampToValueAtTime(0.22, now + 0.25);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    thump.connect(thumpGain);
    thumpGain.connect(this.masterGain);
    thump.start(now + 0.24);
    thump.stop(now + 0.39);
  }

  _makeDistortionCurve(amount = 28) {
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  /**
   * Strike 1: Star Wars Lightsaber Clash — iconic "KSSSHH-ZAAAP!" plasma arc crackle!
   */
  playClashSpark() {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    // 1. Sharp plasma clash crack + sizzle noise (classic lightsaber contact!)
    const bufLen = Math.floor(this.ctx.sampleRate * 0.34);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      // Crackling plasma bursts modulated by fast stutter
      const env = Math.exp(-i / (bufLen * 0.32));
      const crackle = Math.random() > 0.84 ? 1.8 : 0.7;
      data[i] = (Math.random() * 2 - 1) * env * crackle;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400, now);
    bp.frequency.exponentialRampToValueAtTime(1100, now + 0.32);
    bp.Q.value = 1.6;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this._makeDistortionCurve(32);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    noise.connect(bp);
    bp.connect(shaper);
    shaper.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    // 2. Electric 120Hz/240Hz plasma blade-lock buzz spike
    for (const [freq, det] of [[118, -5], [122, 6], [238, 0]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.24);
      osc.detune.value = det;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(380, now + 0.26);

      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.29);
    }
  }

  /**
   * Finisher Hit: Heavy Star Wars Lightsaber Strike "KZZZAAAK-BWWOOOM!" + Plasma Burn & Impact
   */
  playCapture() {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    // 1. Blistering Lightsaber Impact Crack + Sizzling Plasma Arc
    const bufLen = Math.floor(this.ctx.sampleRate * 0.56);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.exp(-i / (bufLen * 0.36));
      const spark = Math.random() > 0.8 ? 2.0 : 0.65;
      data[i] = (Math.random() * 2 - 1) * env * spark;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4200, now);
    bp.frequency.exponentialRampToValueAtTime(680, now + 0.52);
    bp.Q.value = 1.4;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this._makeDistortionCurve(40);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

    noise.connect(bp);
    bp.connect(shaper);
    shaper.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    // 2. Heavy Distorted Lightsaber Plasma Growl (dual detuned sawtooth)
    const saberLp = this.ctx.createBiquadFilter();
    saberLp.type = 'lowpass';
    saberLp.frequency.setValueAtTime(1900, now);
    saberLp.frequency.exponentialRampToValueAtTime(180, now + 0.55);
    saberLp.Q.value = 4.0;

    const saberShaper = this.ctx.createWaveShaper();
    saberShaper.curve = this._makeDistortionCurve(30);

    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.32, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    saberShaper.connect(saberLp);
    saberLp.connect(sGain);
    sGain.connect(this.masterGain);

    for (const f of [104, 108.5, 208]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.5, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.58);
      osc.connect(saberShaper);
      osc.start(now);
      osc.stop(now + 0.62);
    }

    // 3. Deep Cinema Sub-Bass Impact Thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.52);
    subGain.gain.setValueAtTime(0.5, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.58);
  }

  playCheck() {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880.0]; // D5 -> A5 urgent pulse
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const t = now + i * 0.12;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playVictory() {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66]; // D major synth fanfare
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const t = now + i * 0.095;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.78);
    });
  }

  playUiClick() {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Lightsaber Ignition ("SNAP-HISS!") on morph-in, or Power-Down Retraction on morph-back!
   */
  playMorph(reverse = false) {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    // 1. Lightsaber plasma hum igniting up or powering down
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3.5;
    lp.frequency.setValueAtTime(reverse ? 1400 : 220, now);
    lp.frequency.exponentialRampToValueAtTime(reverse ? 140 : 1200, now + (reverse ? 0.48 : 0.25));
    if (!reverse) {
      lp.frequency.exponentialRampToValueAtTime(420, now + 0.62);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    lp.connect(gain);
    gain.connect(this.masterGain);

    for (const base of [86, 90.5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(reverse ? base * 1.4 : base * 0.7, now);
      osc.frequency.exponentialRampToValueAtTime(reverse ? base * 0.45 : base * 1.15, now + 0.56);
      osc.connect(lp);
      osc.start(now);
      osc.stop(now + 0.64);
    }

    // 2. Classic "SNAP-HISS" burst on ignition!
    if (!reverse) {
      const bufLen = Math.floor(this.ctx.sampleRate * 0.26);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.28));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200, now);
      bp.frequency.exponentialRampToValueAtTime(950, now + 0.24);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      noise.start(now);
    }
  }

  /**
   * Classic Star Wars Lightsaber Doppler Swing ("VWWOOOM!")
   */
  playBladeSlash(heavy = false) {
    if (!this.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const dur = heavy ? 0.44 : 0.32;
    const mid = now + dur * 0.38;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this._makeDistortionCurve(20);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 680 : 840, mid);
    filter.frequency.exponentialRampToValueAtTime(170, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.38 : 0.28, mid * 0.5 + now * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);

    shaper.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    // Classic detuned lightsaber motor hum sweeping up & down via Doppler shift!
    const baseFreqs = heavy ? [76, 80.2, 152] : [92, 96.5, 184];
    for (const f of baseFreqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.9, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.62, mid);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + dur);
      osc.connect(shaper);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  }
}

/**
 * Web Audio API synthesizer for realistic mechanical flip-dot clatter sounds.
 * Exposes a MediaStreamAudioDestinationNode so recordings can include sound.
 */
export class FlipAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.streamDest = null;
    this.noiseBuffer = null;
    this.enabled = true;
    this.volume = 0.55;
    this.lastTriggerTime = 0;
    this.burstCount = 0;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;

    // Compressor prevents clipping when hundreds of dots flip in a wave
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.08;

    this.masterGain.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.streamDest = this.ctx.createMediaStreamDestination();
    compressor.connect(this.streamDest);

    // Pre-generate short white noise buffer for mechanical snap
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.045);
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.008));
    }
    return true;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val) || 0));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  getAudioStreamTrack() {
    if (!this.ensureContext() || !this.streamDest) return null;
    const tracks = this.streamDest.stream.getAudioTracks();
    return tracks[0] || null;
  }

  /**
   * Trigger a single mechanical flap click. Throttled gracefully for dense cascades.
   * @param {number} intensity 0.2..1.0
   */
  playFlip(intensity = 0.7) {
    if (!this.enabled) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // Rate-limit to ~85 clicks/sec max so dense waves sound crisp, not distorted
    if (now - this.lastTriggerTime < 0.011) {
      this.burstCount++;
      if (this.burstCount % 3 !== 0) return;
    } else {
      this.burstCount = 0;
    }
    this.lastTriggerTime = now;

    // 1. Filtered noise burst (plastic/magnetic flap hitting stop)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400 + Math.random() * 1400;
    filter.Q.value = 1.6 + Math.random() * 1.2;

    const env = this.ctx.createGain();
    const amp = (0.14 + Math.random() * 0.1) * Math.min(1, intensity);
    env.gain.setValueAtTime(amp, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.026 + Math.random() * 0.012);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    src.start(now);
    src.stop(now + 0.042);

    // 2. Subtle woody/resonant body thump
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = 260 + Math.random() * 160;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.018);

    const oscEnv = this.ctx.createGain();
    oscEnv.gain.setValueAtTime(amp * 0.38, now);
    oscEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    osc.connect(oscEnv);
    oscEnv.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.022);
  }
}

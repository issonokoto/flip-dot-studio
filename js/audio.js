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

    // Warm low-pass filter to remove harsh high-frequency buzz during dense flips
    const warmthFilter = this.ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.value = 2600;
    warmthFilter.Q.value = 0.7;

    // Gentle compressor keeps dense cascades smooth and never harsh
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 24;
    compressor.ratio.value = 10;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.12;

    this.masterGain.connect(warmthFilter);
    warmthFilter.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.streamDest = this.ctx.createMediaStreamDestination();
    compressor.connect(this.streamDest);

    // Pre-generate soft, dry mechanical click buffer (no harsh hiss)
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.022);
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Smooth quick attack (0.8ms) + crisp exponential decay (4ms)
      const attack = Math.min(1, i / (sampleRate * 0.0008));
      const decay = Math.exp(-i / (sampleRate * 0.0042));
      data[i] = (Math.random() * 2 - 1) * attack * decay;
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
   * Trigger a soft mechanical flap tap. Throttled & density-damped so large waves
   * sound like a pleasant domino/card cascade instead of a harsh buzz.
   * @param {number} intensity 0.2..1.0
   */
  playFlip(intensity = 0.7) {
    if (!this.enabled) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const dt = now - this.lastTriggerTime;
    // Cap click rate (~30-36 clicks/sec max) with slight random spacing so it never turns into a pitch buzz
    const minGap = 0.026 + Math.random() * 0.012;
    if (dt < minGap) {
      this.burstCount = Math.min(20, this.burstCount + 1);
      return;
    }
    // Gradually relax burst damping as cascade slows down
    this.burstCount = dt > 0.08 ? 0 : Math.max(0, this.burstCount - 1);
    this.lastTriggerTime = now;

    // Slight micro-offset prevents phase stacking
    const t = now + Math.random() * 0.004;
    const densityAtten = 1 / (1 + this.burstCount * 0.09);

    // Soft dry plastic/cardboard tap via warm bandpass noise (no tonal beep)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680 + Math.random() * 680;
    filter.Q.value = 0.9 + Math.random() * 0.6;

    const env = this.ctx.createGain();
    const amp = (0.11 + Math.random() * 0.05) * Math.min(1, intensity) * densityAtten;
    env.gain.setValueAtTime(amp, t);
    env.gain.exponentialRampToValueAtTime(0.0008, t + 0.018);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    src.start(t);
    src.stop(t + 0.022);
  }
}

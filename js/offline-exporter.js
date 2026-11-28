import { Muxer, ArrayBufferTarget } from './vendor/mp4-muxer.js';
import { FlipDotEngine, decodeMatrixHex, decodeColorGrid } from './engine.js?v=20261128g';
import { parseFlipScript } from './script-runner.js?v=20261128g';

export function isOfflineMp4Supported() {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

async function pickVideoCodec(width, height, fps, bitrate) {
  const candidates = [
    'avc1.640028', // H.264 High L4.0
    'avc1.4d0028', // H.264 Main L4.0
    'avc1.42001f', // H.264 Baseline L3.1
    'avc1.42E01E', // H.264 Constrained Baseline
  ];
  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (support.supported) {
        return codec;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function isAacAudioSupported(sampleRate = 48000, channels = 1) {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;
  if (typeof OfflineAudioContext === 'undefined') return false;
  try {
    const res = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: channels,
      bitrate: 128_000,
    });
    return Boolean(res.supported);
  } catch {
    return false;
  }
}

/**
 * Synthesize flip-dot clatter offline using OfflineAudioContext at exact flip timestamps.
 */
async function renderOfflineAudioBuffer(flipTimes, durationSec, sampleRate = 48000) {
  const totalSamples = Math.max(sampleRate, Math.ceil(durationSec * sampleRate));
  const oac = new OfflineAudioContext(1, totalSamples, sampleRate);

  const master = oac.createGain();
  master.gain.value = 0.55;

  const comp = oac.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 8;
  comp.attack.value = 0.002;
  comp.release.value = 0.08;

  master.connect(comp);
  comp.connect(oac.destination);

  // Pre-build short noise burst
  const nLen = Math.floor(sampleRate * 0.045);
  const noiseBuf = oac.createBuffer(1, nLen, sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < nLen; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.008));
  }

  // Throttle dense clicks slightly to match real-time acoustic clarity
  let lastT = -1;
  let burst = 0;
  for (const t of flipTimes) {
    if (t >= durationSec - 0.02) continue;
    if (t - lastT < 0.011) {
      burst++;
      if (burst % 3 !== 0) continue;
    } else {
      burst = 0;
    }
    lastT = t;

    const src = oac.createBufferSource();
    src.buffer = noiseBuf;

    const filter = oac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400 + Math.random() * 1400;
    filter.Q.value = 1.6 + Math.random() * 1.2;

    const env = oac.createGain();
    const amp = 0.14 + Math.random() * 0.1;
    env.gain.setValueAtTime(amp, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.028);

    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(t);
    src.stop(t + 0.042);

    const osc = oac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260 + Math.random() * 160, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.018);

    const oscEnv = oac.createGain();
    oscEnv.gain.setValueAtTime(amp * 0.38, t);
    oscEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

    osc.connect(oscEnv);
    oscEnv.connect(master);
    osc.start(t);
    osc.stop(t + 0.022);
  }

  return oac.startRendering();
}

function applyCommand(simEngine, item) {
  const { cmd, args, opts } = item;
  if (cmd === 'text') {
    const text = args.join(' ');
    const scale = opts.scale ? parseFloat(opts.scale) : undefined;
    const wave = opts.wave || undefined;
    simEngine.setText(text, { scale, wave });
  } else if (cmd === 'color' || cmd === 'colors') {
    const patch = {};
    if (args[0]) patch.onColor = args[0];
    if (args[1]) patch.offColor = args[1];
    if (args[2]) patch.frameColor = args[2];
    if (args[3]) patch.bgColor = args[3];
    simEngine.updateConfig(patch);
  } else if (cmd === 'wave') {
    simEngine.updateConfig({ wave: args[0] || 'top' });
  } else if (cmd === 'axis') {
    simEngine.updateConfig({ axis: args[0] || 'horizontal' });
  } else if (cmd === 'shape') {
    simEngine.updateConfig({ shape: args[0] || 'grid' });
  } else if (cmd === 'frame' || cmd === 'style') {
    simEngine.updateConfig({ frame: args[0] || 'panel' });
  } else if (cmd === 'speed') {
    const speed = Math.max(0.25, Math.min(3.5, parseFloat(args[0]) || 1));
    simEngine.updateConfig({ speed });
  } else if (cmd === 'grid') {
    const cols = parseInt(args[0], 10);
    const rows = parseInt(args[1], 10);
    if (cols && rows) simEngine.updateConfig({ cols, rows });
  } else if (cmd === 'clear') {
    simEngine.clear(opts.wave || null);
  } else if (cmd === 'fill') {
    simEngine.fill(opts.wave || null);
  } else if (cmd === 'invert') {
    simEngine.invert(opts.wave || null);
  } else if (cmd === 'dot') {
    const x = parseInt(args[0], 10);
    const y = parseInt(args[1], 10);
    const v = args[2] === undefined ? 1 : parseInt(args[2], 10);
    simEngine.setDot(x, y, v);
  } else if (cmd === 'rect') {
    const x = parseInt(args[0], 10) || 0;
    const y = parseInt(args[1], 10) || 0;
    const w = parseInt(args[2], 10) || 1;
    const h = parseInt(args[3], 10) || 1;
    const v = args[4] === undefined ? 1 : parseInt(args[4], 10);
    simEngine.drawRect(x, y, w, h, v);
  } else if (cmd === 'bitmap') {
    const dim = String(args[0] || '').split('x');
    const c = parseInt(dim[0], 10);
    const r = parseInt(dim[1], 10);
    const hex = args[1] || '';
    if (c > 0 && r > 0 && hex) {
      const mat = decodeMatrixHex(hex, c * r);
      simEngine.applySavedMatrix(mat, c, r, opts.wave || null);
    }
  } else if (cmd === 'colorgrid') {
    const dim = String(args[0] || '').split('x');
    const c = parseInt(dim[0], 10);
    const r = parseInt(dim[1], 10);
    const encoded = args[1] || '';
    if (c > 0 && r > 0 && encoded) {
      const { matrix, colors } = decodeColorGrid(encoded, c * r);
      simEngine.applySavedMatrix(matrix, c, r, opts.wave || null, colors);
    }
  }
}

/**
 * Deterministically render a FlipScript directly to an MP4 file frame-by-frame
 * using WebCodecs + mp4-muxer (faster than real-time, zero dropped frames).
 */
export async function exportScriptToMp4({
  source,
  baseConfig,
  fps = 60,
  includeAudio = true,
  bitrate = 8_000_000,
  filenamePrefix = 'flipdot-direct',
  onProgress = null,
  signal = null,
}) {
  if (!isOfflineMp4Supported()) {
    throw new Error('このブラウザは WebCodecs (VideoEncoder) に対応していません。');
  }

  const commands = parseFlipScript(source);
  if (commands.length === 0) {
    throw new Error('書き出すコマンドがありません。');
  }

  // H.264 requires even dimensions
  const width = Math.max(240, baseConfig.width & ~1);
  const height = Math.max(240, baseConfig.height & ~1);

  const videoCodec = await pickVideoCodec(width, height, fps, bitrate);
  if (!videoCodec) {
    throw new Error('利用可能な H.264 エンコーダが見つかりません。');
  }

  const sampleRate = 48000;
  const useAudio = includeAudio && (await isAacAudioSupported(sampleRate, 1));

  // Build timeline plan: compute total frames from waits + brief settle tail
  let totalWaitSec = 0;
  for (const item of commands) {
    if (item.cmd === 'wait' || item.cmd === 'sleep') {
      totalWaitSec += Math.max(0.05, Math.min(30, parseFloat(item.args[0]) || 1));
    }
  }
  const tailSec = 0.4;
  const totalSec = Math.max(0.5, totalWaitSec + tailSec);
  const totalFrames = Math.ceil(totalSec * fps);

  // Create isolated offscreen canvas & simulation engine
  const simCanvas = document.createElement('canvas');
  simCanvas.width = width;
  simCanvas.height = height;
  const simEngine = new FlipDotEngine(simCanvas, null);
  simEngine.updateConfig({
    ...baseConfig,
    width,
    height,
    reducedMotion: false,
  });

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    audio: useAudio
      ? {
          codec: 'aac',
          numberOfChannels: 1,
          sampleRate,
        }
      : undefined,
    fastStart: 'in-memory',
  });

  let encodeError = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err;
    },
  });

  videoEncoder.configure({
    codec: videoCodec,
    width,
    height,
    bitrate,
    framerate: fps,
    avc: { format: 'avc' },
  });

  const flipTimestamps = [];
  let frameIndex = 0;
  const dt = 1 / fps;
  const frameDurationUs = Math.round(1_000_000 / fps);

  simEngine.onFlip = () => {
    flipTimestamps.push(frameIndex * dt);
  };

  const renderFrames = async (count) => {
    for (let f = 0; f < count; f++) {
      if (signal?.aborted) throw new Error('ABORTED');
      if (encodeError) throw encodeError;

      simEngine._step(dt);
      simEngine.render();

      const timestampUs = Math.round((frameIndex * 1_000_000) / fps);
      const frame = new VideoFrame(simCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      const keyFrame = frameIndex % (fps * 2) === 0;
      videoEncoder.encode(frame, { keyFrame });
      frame.close();
      frameIndex++;

      // Backpressure + keep UI responsive
      if (videoEncoder.encodeQueueSize > 8) {
        await videoEncoder.flush();
      } else if (frameIndex % 8 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }

      if (onProgress && (frameIndex % 4 === 0 || frameIndex === totalFrames)) {
        onProgress({
          phase: 'video',
          current: frameIndex,
          total: totalFrames,
          ratio: Math.min(1, frameIndex / totalFrames),
        });
      }
    }
  };

  // Execute script timeline deterministically
  let hadAnyWait = false;
  for (const item of commands) {
    if (signal?.aborted) throw new Error('ABORTED');
    if (item.cmd === 'wait' || item.cmd === 'sleep') {
      hadAnyWait = true;
      const reqSec = Math.max(0.05, Math.min(30, parseFloat(item.args[0]) || 1));
      const minNeededSec = simEngine.getRemainingAnimationTime() + 0.45;
      const sec = Math.max(reqSec, minNeededSec);
      await renderFrames(Math.max(1, Math.round(sec * fps)));
    } else if (item.cmd === 'loop') {
      // ignore loop in finite offline export
    } else {
      applyCommand(simEngine, item);
    }
  }

  // If script had no wait commands, still render 1.5s so the flip completes
  const tailFrames = hadAnyWait ? Math.round(tailSec * fps) : Math.round(1.5 * fps);
  await renderFrames(tailFrames);

  await videoEncoder.flush();
  videoEncoder.close();

  // Offline audio synthesis + AAC encode
  const actualDurationSec = frameIndex / fps;
  if (useAudio) {
    if (onProgress) {
      onProgress({ phase: 'audio', current: frameIndex, total: frameIndex, ratio: 0.96 });
    }
    const audioBuf = await renderOfflineAudioBuffer(flipTimestamps, actualDurationSec, sampleRate);
    const channelData = audioBuf.getChannelData(0);

    let audioErr = null;
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        audioErr = err;
      },
    });
    audioEncoder.configure({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: 1,
      bitrate: 128_000,
    });

    const chunkSamples = 1024;
    for (let offset = 0; offset < channelData.length; offset += chunkSamples) {
      if (signal?.aborted) throw new Error('ABORTED');
      if (audioErr) throw audioErr;
      const len = Math.min(chunkSamples, channelData.length - offset);
      const slice = channelData.subarray(offset, offset + len);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: len,
        numberOfChannels: 1,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: slice,
      });
      audioEncoder.encode(audioData);
      audioData.close();
    }

    await audioEncoder.flush();
    audioEncoder.close();
  }

  muxer.finalize();

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `${filenamePrefix}-${stamp}.mp4`;
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);

  if (onProgress) {
    onProgress({ phase: 'done', current: frameIndex, total: frameIndex, ratio: 1 });
  }

  return {
    blob,
    filename,
    size: blob.size,
    frames: frameIndex,
    durationSec: actualDurationSec,
    hasAudio: useAudio,
  };
}

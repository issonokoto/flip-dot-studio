import { FlipDotEngine } from './engine.js';
import { FlipAudioEngine } from './audio.js';
import { FlipScriptRunner } from './script-runner.js';
import { FlipVideoRecorder } from './recorder.js';
import { SIZE_PRESETS, COLOR_PRESETS, SAMPLE_SCRIPTS } from './presets.js';

const canvas = document.getElementById('flipdotCanvas');
const audio = new FlipAudioEngine();
const engine = new FlipDotEngine(canvas, audio);
const recorder = new FlipVideoRecorder(canvas, audio);

// DOM references
const els = {
  audioToggle: document.getElementById('audioToggle'),
  quickDemoBtn: document.getElementById('quickDemoBtn'),
  headerRecordBtn: document.getElementById('headerRecordBtn'),
  headerRecordLabel: document.getElementById('headerRecordLabel'),
  stageMeta: document.getElementById('stageMeta'),
  invertBtn: document.getElementById('invertBtn'),
  clearBtn: document.getElementById('clearBtn'),
  pngBtn: document.getElementById('pngBtn'),

  textInput: document.getElementById('textInput'),
  applyTextBtn: document.getElementById('applyTextBtn'),
  quickWordSelect: document.getElementById('quickWordSelect'),
  waveSelect: document.getElementById('waveSelect'),
  axisSelect: document.getElementById('axisSelect'),
  speedRange: document.getElementById('speedRange'),
  speedVal: document.getElementById('speedVal'),
  scaleRange: document.getElementById('scaleRange'),
  scaleVal: document.getElementById('scaleVal'),
  thresholdRange: document.getElementById('thresholdRange'),
  thresholdVal: document.getElementById('thresholdVal'),
  weightSelect: document.getElementById('weightSelect'),

  sizePresetSelect: document.getElementById('sizePresetSelect'),
  widthInput: document.getElementById('widthInput'),
  heightInput: document.getElementById('heightInput'),
  swapOrientationBtn: document.getElementById('swapOrientationBtn'),
  kanjiDensityBtn: document.getElementById('kanjiDensityBtn'),
  colsInput: document.getElementById('colsInput'),
  rowsInput: document.getElementById('rowsInput'),
  frameSelect: document.getElementById('frameSelect'),
  shapeSelect: document.getElementById('shapeSelect'),

  colorPresetSelect: document.getElementById('colorPresetSelect'),
  onColorInput: document.getElementById('onColorInput'),
  onColorHex: document.getElementById('onColorHex'),
  offColorInput: document.getElementById('offColorInput'),
  offColorHex: document.getElementById('offColorHex'),
  frameColorInput: document.getElementById('frameColorInput'),
  frameColorHex: document.getElementById('frameColorHex'),
  bgColorInput: document.getElementById('bgColorInput'),
  bgColorHex: document.getElementById('bgColorHex'),

  sampleScriptSelect: document.getElementById('sampleScriptSelect'),
  scriptInput: document.getElementById('scriptInput'),
  runScriptBtn: document.getElementById('runScriptBtn'),
  stopScriptBtn: document.getElementById('stopScriptBtn'),
  loopScriptCheck: document.getElementById('loopScriptCheck'),
  recordScriptBtn: document.getElementById('recordScriptBtn'),
  scriptStatus: document.getElementById('scriptStatus'),

  formatSelect: document.getElementById('formatSelect'),
  fpsSelect: document.getElementById('fpsSelect'),
  recordAudioCheck: document.getElementById('recordAudioCheck'),
  exportRecordBtn: document.getElementById('exportRecordBtn'),
  exportScriptBtn: document.getElementById('exportScriptBtn'),
  exportPngBtn: document.getElementById('exportPngBtn'),
  exportStatus: document.getElementById('exportStatus'),
};

function updateStageMeta() {
  const { width, height, cols, rows } = engine.config;
  const orientation = width > height ? '横長' : width < height ? '縦長' : '正方形';
  els.stageMeta.textContent = `${width} × ${height} px（${orientation}） / ${cols} × ${rows} ドット`;
}

function syncControlsFromConfig(patch = {}) {
  const c = engine.config;
  els.widthInput.value = c.width;
  els.heightInput.value = c.height;
  els.colsInput.value = c.cols;
  els.rowsInput.value = c.rows;
  els.frameSelect.value = c.frame;
  els.shapeSelect.value = c.shape;
  els.waveSelect.value = c.wave;
  els.axisSelect.value = c.axis;
  els.speedRange.value = c.speed;
  els.speedVal.textContent = `${Number(c.speed).toFixed(2)}x`;
  els.scaleRange.value = c.textScale;
  els.scaleVal.textContent = `${Math.round(c.textScale * 100)}%`;
  els.thresholdRange.value = c.threshold;
  els.thresholdVal.textContent = String(c.threshold);
  els.weightSelect.value = String(c.fontWeight);

  els.onColorInput.value = c.onColor;
  els.onColorHex.value = c.onColor;
  els.offColorInput.value = c.offColor;
  els.offColorHex.value = c.offColor;
  els.frameColorInput.value = c.frameColor;
  els.frameColorHex.value = c.frameColor;
  els.bgColorInput.value = c.bgColor;
  els.bgColorHex.value = c.bgColor;

  if (patch.text !== undefined) {
    els.textInput.value = patch.text;
  }
  updateStageMeta();
}

const runner = new FlipScriptRunner(engine, (patch) => {
  syncControlsFromConfig(patch);
});

// Populate presets
SIZE_PRESETS.forEach((p) => {
  const opt = document.createElement('option');
  opt.value = p.id;
  opt.textContent = `${p.label}（${p.width}×${p.height}）`;
  els.sizePresetSelect.appendChild(opt);
});

COLOR_PRESETS.forEach((p) => {
  const opt = document.createElement('option');
  opt.value = p.id;
  opt.textContent = p.name;
  els.colorPresetSelect.appendChild(opt);
});

Object.entries(SAMPLE_SCRIPTS).forEach(([key, item]) => {
  const opt = document.createElement('option');
  opt.value = key;
  opt.textContent = item.name;
  els.sampleScriptSelect.appendChild(opt);
});
els.scriptInput.value = SAMPLE_SCRIPTS.speedSign.code;

// Tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('is-active', p.id === `tab-${target}`);
    });
  });
});

// Unlock audio on first user interaction
const unlockAudio = () => audio.ensureContext();
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

els.audioToggle.addEventListener('change', () => {
  audio.ensureContext();
  audio.setEnabled(els.audioToggle.checked);
});

// Text & Motion events
function renderCurrentText(waveOverride = null) {
  audio.ensureContext();
  engine.setText(els.textInput.value, { wave: waveOverride });
}

els.applyTextBtn.addEventListener('click', () => {
  runner.stop();
  renderCurrentText();
});

els.textInput.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    runner.stop();
    renderCurrentText();
  }
});

els.quickWordSelect.addEventListener('change', () => {
  if (!els.quickWordSelect.value) return;
  runner.stop();
  els.textInput.value = els.quickWordSelect.value;
  renderCurrentText();
  els.quickWordSelect.value = '';
});

els.waveSelect.addEventListener('change', () => {
  engine.updateConfig({ wave: els.waveSelect.value });
});

els.axisSelect.addEventListener('change', () => {
  engine.updateConfig({ axis: els.axisSelect.value });
  engine.invert();
  setTimeout(() => engine.invert(), 180);
});

els.speedRange.addEventListener('input', () => {
  const speed = parseFloat(els.speedRange.value);
  engine.updateConfig({ speed });
  els.speedVal.textContent = `${speed.toFixed(2)}x`;
});

els.scaleRange.addEventListener('input', () => {
  const textScale = parseFloat(els.scaleRange.value);
  engine.updateConfig({ textScale });
  els.scaleVal.textContent = `${Math.round(textScale * 100)}%`;
  renderCurrentText('instant');
});

els.thresholdRange.addEventListener('input', () => {
  const threshold = parseInt(els.thresholdRange.value, 10);
  engine.updateConfig({ threshold });
  els.thresholdVal.textContent = String(threshold);
  renderCurrentText('instant');
});

els.weightSelect.addEventListener('change', () => {
  engine.updateConfig({ fontWeight: parseInt(els.weightSelect.value, 10) });
  renderCurrentText('instant');
});

// Size & Appearance events
els.sizePresetSelect.addEventListener('change', () => {
  const preset = SIZE_PRESETS.find((p) => p.id === els.sizePresetSelect.value);
  if (!preset) return;
  engine.updateConfig({
    width: preset.width,
    height: preset.height,
    cols: preset.cols,
    rows: preset.rows,
  });
  syncControlsFromConfig();
  renderCurrentText('instant');
});

function applyManualSize() {
  engine.updateConfig({
    width: parseInt(els.widthInput.value, 10) || 1280,
    height: parseInt(els.heightInput.value, 10) || 720,
    cols: parseInt(els.colsInput.value, 10) || 56,
    rows: parseInt(els.rowsInput.value, 10) || 32,
  });
  syncControlsFromConfig();
  renderCurrentText('instant');
}

els.widthInput.addEventListener('change', applyManualSize);
els.heightInput.addEventListener('change', applyManualSize);
els.colsInput.addEventListener('change', applyManualSize);
els.rowsInput.addEventListener('change', applyManualSize);

els.swapOrientationBtn.addEventListener('click', () => {
  const { width, height, cols, rows } = engine.config;
  engine.updateConfig({
    width: height,
    height: width,
    cols: rows,
    rows: cols,
  });
  syncControlsFromConfig();
  renderCurrentText();
});

els.kanjiDensityBtn.addEventListener('click', () => {
  const { width, height } = engine.config;
  const aspect = width / height;
  let cols, rows;
  if (aspect >= 1) {
    cols = 72;
    rows = Math.max(24, Math.round(cols / aspect));
  } else {
    rows = 72;
    cols = Math.max(24, Math.round(rows * aspect));
  }
  engine.updateConfig({ cols, rows, frame: 'panel' });
  syncControlsFromConfig();
  renderCurrentText();
});

els.frameSelect.addEventListener('change', () => {
  engine.updateConfig({ frame: els.frameSelect.value });
});

els.shapeSelect.addEventListener('change', () => {
  engine.updateConfig({ shape: els.shapeSelect.value });
});

// Colors
function bindColorPair(colorInput, hexInput, key) {
  colorInput.addEventListener('input', () => {
    const val = colorInput.value;
    hexInput.value = val;
    engine.updateConfig({ [key]: val });
  });
  hexInput.addEventListener('change', () => {
    const raw = hexInput.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
      colorInput.value = raw;
      engine.updateConfig({ [key]: raw });
    } else {
      hexInput.value = engine.config[key];
    }
  });
}

bindColorPair(els.onColorInput, els.onColorHex, 'onColor');
bindColorPair(els.offColorInput, els.offColorHex, 'offColor');
bindColorPair(els.frameColorInput, els.frameColorHex, 'frameColor');
bindColorPair(els.bgColorInput, els.bgColorHex, 'bgColor');

els.colorPresetSelect.addEventListener('change', () => {
  const p = COLOR_PRESETS.find((c) => c.id === els.colorPresetSelect.value);
  if (!p) return;
  engine.updateConfig({
    onColor: p.onColor,
    offColor: p.offColor,
    frameColor: p.frameColor,
    bgColor: p.bgColor,
  });
  syncControlsFromConfig();
});

// Direct canvas painting
let isPainting = false;
function getPaintValue() {
  const checked = document.querySelector('input[name="paintMode"]:checked');
  return checked && checked.value === 'erase' ? 0 : 1;
}

function paintAtPointer(e) {
  const cell = engine.clientToCell(e.clientX, e.clientY);
  if (!cell) return;
  audio.ensureContext();
  engine.setDot(cell.x, cell.y, getPaintValue());
}

canvas.addEventListener('pointerdown', (e) => {
  isPainting = true;
  canvas.setPointerCapture(e.pointerId);
  paintAtPointer(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (isPainting) paintAtPointer(e);
});
canvas.addEventListener('pointerup', () => {
  isPainting = false;
});
canvas.addEventListener('pointercancel', () => {
  isPainting = false;
});

// Quick stage tools
els.invertBtn.addEventListener('click', () => {
  audio.ensureContext();
  engine.invert();
});

els.clearBtn.addEventListener('click', () => {
  audio.ensureContext();
  runner.stop();
  engine.clear();
});

function savePngSnapshot() {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  a.href = url;
  a.download = `flipdot-${stamp}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

els.pngBtn.addEventListener('click', savePngSnapshot);
els.exportPngBtn.addEventListener('click', savePngSnapshot);

// Script Runner controls
els.sampleScriptSelect.addEventListener('change', () => {
  const sample = SAMPLE_SCRIPTS[els.sampleScriptSelect.value];
  if (sample) {
    els.scriptInput.value = sample.code;
  }
});

async function runCurrentScript() {
  audio.ensureContext();
  els.scriptStatus.textContent = '実行中…';
  try {
    await runner.run(els.scriptInput.value, {
      loop: els.loopScriptCheck.checked,
      onStep: (item) => {
        els.scriptStatus.textContent = `実行中 (行 ${item.line}): ${item.cmd}`;
      },
    });
    els.scriptStatus.textContent = '完了';
  } catch (err) {
    els.scriptStatus.textContent = `エラー: ${err.message}`;
  }
}

els.runScriptBtn.addEventListener('click', runCurrentScript);
els.stopScriptBtn.addEventListener('click', () => {
  runner.stop();
  els.scriptStatus.textContent = '停止しました';
});

els.quickDemoBtn.addEventListener('click', () => {
  audio.ensureContext();
  els.scriptInput.value = SAMPLE_SCRIPTS.speedSign.code;
  els.sampleScriptSelect.value = 'speedSign';
  runCurrentScript();
});

// Video Recording
let recTimerId = null;

function setRecordingUI(active, elapsedSec = 0) {
  els.headerRecordBtn.classList.toggle('is-recording', active);
  els.exportRecordBtn.classList.toggle('is-recording', active);
  if (active) {
    const label = `録画停止 (${elapsedSec.toFixed(1)}s)`;
    els.headerRecordLabel.textContent = label;
    els.exportRecordBtn.textContent = label;
    els.exportStatus.textContent = `録画中… ${elapsedSec.toFixed(1)} 秒`;
  } else {
    els.headerRecordLabel.textContent = '録画開始';
    els.exportRecordBtn.textContent = '手動録画を開始';
  }
}

async function toggleManualRecording() {
  audio.ensureContext();
  if (recorder.isRecording) {
    clearInterval(recTimerId);
    recTimerId = null;
    const result = await recorder.stop('flipdot');
    setRecordingUI(false);
    if (result) {
      const mb = (result.size / (1024 * 1024)).toFixed(2);
      els.exportStatus.textContent = `保存完了: ${result.filename} (${mb} MB)`;
    }
    return;
  }

  try {
    const fmt = recorder.start({
      fps: parseInt(els.fpsSelect.value, 10) || 60,
      includeAudio: els.recordAudioCheck.checked && els.audioToggle.checked,
      preferredFormat: els.formatSelect.value,
    });
    setRecordingUI(true, 0);
    els.exportStatus.textContent = `録画中 (${fmt.label})…`;
    recTimerId = setInterval(() => {
      const sec = (performance.now() - recorder.startTime) / 1000;
      setRecordingUI(true, sec);
    }, 100);
  } catch (err) {
    els.exportStatus.textContent = `録画エラー: ${err.message}`;
  }
}

async function recordScriptToVideo() {
  if (recorder.isRecording) return;
  audio.ensureContext();
  runner.stop();

  try {
    const fmt = recorder.start({
      fps: parseInt(els.fpsSelect.value, 10) || 60,
      includeAudio: els.recordAudioCheck.checked && els.audioToggle.checked,
      preferredFormat: els.formatSelect.value,
    });
    setRecordingUI(true, 0);
    els.exportStatus.textContent = `スクリプト自動録画中 (${fmt.label})…`;
    els.scriptStatus.textContent = '録画しながら実行中…';

    recTimerId = setInterval(() => {
      const sec = (performance.now() - recorder.startTime) / 1000;
      setRecordingUI(true, sec);
    }, 100);

    await runner.run(els.scriptInput.value, {
      loop: false,
      onStep: (item) => {
        els.scriptStatus.textContent = `録画中 (行 ${item.line}): ${item.cmd}`;
      },
    });

    // Brief tail pause so the last flip settles cleanly in the video
    await new Promise((r) => setTimeout(r, 450));

    clearInterval(recTimerId);
    recTimerId = null;
    const result = await recorder.stop('flipdot-script');
    setRecordingUI(false);
    if (result) {
      const mb = (result.size / (1024 * 1024)).toFixed(2);
      const msg = `保存完了: ${result.filename} (${mb} MB)`;
      els.exportStatus.textContent = msg;
      els.scriptStatus.textContent = msg;
    }
  } catch (err) {
    clearInterval(recTimerId);
    recTimerId = null;
    setRecordingUI(false);
    els.exportStatus.textContent = `録画エラー: ${err.message}`;
  }
}

els.headerRecordBtn.addEventListener('click', toggleManualRecording);
els.exportRecordBtn.addEventListener('click', toggleManualRecording);
els.recordScriptBtn.addEventListener('click', recordScriptToVideo);
els.exportScriptBtn.addEventListener('click', recordScriptToVideo);

// Expose clean global JavaScript API for programmatic control
window.flipdot = {
  engine,
  audio,
  runner,
  recorder,
  setText(text, opts = {}) {
    els.textInput.value = String(text ?? '');
    return engine.setText(text, opts);
  },
  setColors(onColor, offColor, frameColor, bgColor) {
    const patch = {};
    if (onColor) patch.onColor = onColor;
    if (offColor) patch.offColor = offColor;
    if (frameColor) patch.frameColor = frameColor;
    if (bgColor) patch.bgColor = bgColor;
    engine.updateConfig(patch);
    syncControlsFromConfig();
  },
  setSize(width, height) {
    engine.updateConfig({ width, height });
    syncControlsFromConfig();
  },
  setGrid(cols, rows) {
    engine.updateConfig({ cols, rows });
    syncControlsFromConfig();
  },
  setStyle({ frame, shape, axis, wave, speed } = {}) {
    const patch = {};
    if (frame) patch.frame = frame;
    if (shape) patch.shape = shape;
    if (axis) patch.axis = axis;
    if (wave) patch.wave = wave;
    if (speed !== undefined) patch.speed = speed;
    engine.updateConfig(patch);
    syncControlsFromConfig();
  },
  setDot(x, y, val = 1) {
    return engine.setDot(x, y, val);
  },
  drawRect(x, y, w, h, val = 1) {
    return engine.drawRect(x, y, w, h, val);
  },
  clear(wave) {
    return engine.clear(wave);
  },
  fill(wave) {
    return engine.fill(wave);
  },
  invert(wave) {
    return engine.invert(wave);
  },
  runScript(code, opts = {}) {
    els.scriptInput.value = code;
    return runner.run(code, opts);
  },
  recordScript(code) {
    if (code) els.scriptInput.value = code;
    return recordScriptToVideo();
  },
};

// Optional URL query initialization (?text=東京&on=%23f5b800&off=%231c1f24&frame=panel)
function applyUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const patch = {};
  if (params.has('w')) patch.width = parseInt(params.get('w'), 10);
  if (params.has('h')) patch.height = parseInt(params.get('h'), 10);
  if (params.has('cols')) patch.cols = parseInt(params.get('cols'), 10);
  if (params.has('rows')) patch.rows = parseInt(params.get('rows'), 10);
  if (params.has('on')) patch.onColor = params.get('on');
  if (params.has('off')) patch.offColor = params.get('off');
  if (params.has('frame')) patch.frame = params.get('frame');
  if (params.has('shape')) patch.shape = params.get('shape');
  if (params.has('axis')) patch.axis = params.get('axis');
  if (params.has('wave')) patch.wave = params.get('wave');
  if (Object.keys(patch).length > 0) {
    engine.updateConfig(patch);
  }
  if (params.has('text')) {
    els.textInput.value = params.get('text');
  }
}

// Start engine & initial display once fonts are ready
applyUrlParams();
syncControlsFromConfig();
engine.start();

const bootRender = () => {
  engine.setText(els.textInput.value, { wave: 'top' });
};

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(bootRender);
} else {
  bootRender();
}

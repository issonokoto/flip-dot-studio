import { FlipDotEngine, encodeMatrixHex, encodeColorGrid } from './engine.js?v=20261128i';
import { FlipAudioEngine } from './audio.js?v=20261128i';
import { FlipScriptRunner } from './script-runner.js?v=20261128i';
import { FlipVideoRecorder } from './recorder.js?v=20261128i';
import { exportScriptToMp4, isOfflineMp4Supported } from './offline-exporter.js?v=20261128i';
import { SIZE_PRESETS, COLOR_PRESETS, SAMPLE_SCRIPTS } from './presets.js?v=20261128i';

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
  stageViewport: document.getElementById('stageViewport'),
  stageMeta: document.getElementById('stageMeta'),
  brushColorInput: document.getElementById('brushColorInput'),
  loadImageBtn: document.getElementById('loadImageBtn'),
  imageFileInput: document.getElementById('imageFileInput'),
  captureBoardBtn: document.getElementById('captureBoardBtn'),
  invertBtn: document.getElementById('invertBtn'),
  clearBtn: document.getElementById('clearBtn'),
  pngBtn: document.getElementById('pngBtn'),

  textInput: document.getElementById('textInput'),
  addSeqBtn: document.getElementById('addSeqBtn'),
  applyTextBtn: document.getElementById('applyTextBtn'),
  quickWordSelect: document.getElementById('quickWordSelect'),
  seqList: document.getElementById('seqList'),
  seqCountLabel: document.getElementById('seqCountLabel'),
  playSeqBtn: document.getElementById('playSeqBtn'),
  seqLoopCheck: document.getElementById('seqLoopCheck'),
  seqIntervalRange: document.getElementById('seqIntervalRange'),
  seqIntervalVal: document.getElementById('seqIntervalVal'),
  recordSeqBtn: document.getElementById('recordSeqBtn'),
  toCodeBtn: document.getElementById('toCodeBtn'),
  seqProgressWrap: document.getElementById('seqProgressWrap'),
  seqProgressFill: document.getElementById('seqProgressFill'),
  seqProgressText: document.getElementById('seqProgressText'),
  cancelExportBtn: document.getElementById('cancelExportBtn'),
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
  exportProgressWrap: document.getElementById('exportProgressWrap'),
  exportProgressFill: document.getElementById('exportProgressFill'),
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
els.scriptInput.value = SAMPLE_SCRIPTS.kanjiStation.code;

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

// Sequence Playlist state & UI
const SEQ_WAVE_OPTIONS = [
  { value: '', label: '共通' },
  { value: 'top', label: '上から' },
  { value: 'serial', label: '1ドット順' },
  { value: 'left', label: '左から' },
  { value: 'diag', label: '斜め波' },
  { value: 'radial', label: '放射' },
  { value: 'random', label: 'ランダム' },
  { value: 'instant', label: '一斉' },
];

function normalizeSeqItem(entry) {
  if (typeof entry === 'string') return { type: 'text', text: entry, wave: '' };
  if (entry?.type === 'matrix') {
    return {
      type: 'matrix',
      label: String(entry.label || '手描き'),
      matrix: entry.matrix,
      colors: entry.colors || null,
      cols: entry.cols,
      rows: entry.rows,
      wave: String(entry.wave ?? ''),
    };
  }
  return { type: 'text', text: String(entry?.text ?? ''), wave: String(entry?.wave ?? '') };
}

let handDrawnCounter = 1;
let boardMode = 'text'; // 'text' | 'image' | 'paint'
let lastLoadedImage = null; // { img, name }

function applySeqItem(item) {
  if (!item) return;
  if (item.type === 'matrix') {
    boardMode = 'paint';
    lastLoadedImage = null;
    engine.applySavedMatrix(item.matrix, item.cols, item.rows, item.wave || null, item.colors || null);
  } else {
    boardMode = 'text';
    lastLoadedImage = null;
    engine.setText(item.text, { wave: item.wave || null });
  }
}

const seqState = {
  items: [
    { type: 'text', text: '東京', wave: 'top' },
    { type: 'text', text: '新大阪', wave: 'left' },
    { type: 'text', text: '京都\n特急', wave: 'diag' },
    { type: 'text', text: '発車', wave: 'radial' },
  ],
  activeIndex: 0,
  playing: false,
  timerId: null,
};

function getActiveText() {
  const typed = els.textInput.value;
  if (typed.trim()) return typed;
  const cur = seqState.items[seqState.activeIndex] ?? seqState.items[0];
  return cur && cur.type !== 'matrix' ? cur.text : '東京';
}

function renderSeqList() {
  els.seqList.innerHTML = '';
  els.seqCountLabel.textContent = `${seqState.items.length}件`;

  if (seqState.items.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'seq-empty';
    empty.textContent = '上の入力欄から文字を追加してください';
    els.seqList.appendChild(empty);
    return;
  }

  seqState.items.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = 'seq-item' + (i === seqState.activeIndex ? ' is-current' : '');

    const idx = document.createElement('span');
    idx.className = 'seq-idx';
    idx.textContent = String(i + 1);

    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'seq-pick';
    pick.textContent = item.type === 'matrix'
      ? `[絵] ${item.label}`
      : item.text.replace(/\n/g, ' / ');
    pick.title = 'クリックしてこの盤面へ切り替え';
    pick.addEventListener('click', () => {
      stopSequence();
      runner.stop();
      audio.ensureContext();
      seqState.activeIndex = i;
      renderSeqList();
      applySeqItem(item);
    });

    const waveSel = document.createElement('select');
    waveSel.className = 'seq-wave';
    waveSel.title = 'この項目の反転パターン';
    waveSel.setAttribute('aria-label', `${i + 1}番目の反転パターン`);
    for (const optDef of SEQ_WAVE_OPTIONS) {
      const o = document.createElement('option');
      o.value = optDef.value;
      o.textContent = optDef.label;
      if (optDef.value === item.wave) o.selected = true;
      waveSel.appendChild(o);
    }
    waveSel.addEventListener('change', () => {
      item.wave = waveSel.value;
    });

    const up = document.createElement('button');
    up.type = 'button';
    up.className = 'seq-act';
    up.textContent = '↑';
    up.title = '上へ移動';
    up.disabled = i === 0;
    up.addEventListener('click', () => {
      if (i === 0) return;
      [seqState.items[i - 1], seqState.items[i]] = [seqState.items[i], seqState.items[i - 1]];
      if (seqState.activeIndex === i) seqState.activeIndex = i - 1;
      else if (seqState.activeIndex === i - 1) seqState.activeIndex = i;
      renderSeqList();
    });

    const down = document.createElement('button');
    down.type = 'button';
    down.className = 'seq-act';
    down.textContent = '↓';
    down.title = '下へ移動';
    down.disabled = i === seqState.items.length - 1;
    down.addEventListener('click', () => {
      if (i >= seqState.items.length - 1) return;
      [seqState.items[i + 1], seqState.items[i]] = [seqState.items[i], seqState.items[i + 1]];
      if (seqState.activeIndex === i) seqState.activeIndex = i + 1;
      else if (seqState.activeIndex === i + 1) seqState.activeIndex = i;
      renderSeqList();
    });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'seq-act seq-act-del';
    del.textContent = '×';
    del.title = '削除';
    del.addEventListener('click', () => {
      seqState.items.splice(i, 1);
      if (seqState.activeIndex >= seqState.items.length) {
        seqState.activeIndex = Math.max(0, seqState.items.length - 1);
      }
      if (seqState.items.length === 0) stopSequence();
      renderSeqList();
    });

    li.append(idx, pick, waveSel, up, down, del);
    els.seqList.appendChild(li);
  });
}

function stopSequence() {
  seqState.playing = false;
  if (seqState.timerId !== null) {
    clearTimeout(seqState.timerId);
    seqState.timerId = null;
  }
  els.playSeqBtn.textContent = '順番に切り替え再生';
}

function startSequence(startFromFirst = false) {
  if (seqState.items.length === 0) return;
  runner.stop();
  stopSequence();
  audio.ensureContext();
  seqState.playing = true;
  els.playSeqBtn.textContent = '切り替え停止';

  let idx = startFromFirst ? 0 : (seqState.activeIndex + 1) % seqState.items.length;

  const step = () => {
    if (!seqState.playing || seqState.items.length === 0) return;
    seqState.activeIndex = idx;
    const item = seqState.items[idx];
    renderSeqList();
    applySeqItem(item);

    const startedAt = performance.now();

    // Never advance while any dot is still flipping; wait for actual visual completion first
    const waitUntilSettled = () => {
      if (!seqState.playing) return;
      if (engine.hasActiveAnimations()) {
        seqState.timerId = setTimeout(waitUntilSettled, 50);
        return;
      }
      const userIntervalMs = Math.round((parseFloat(els.seqIntervalRange.value) || 1.6) * 1000);
      const elapsedMs = performance.now() - startedAt;
      // Keep the finished board visible for at least 450ms after the last dot settles
      const remainingHoldMs = Math.max(450, userIntervalMs - elapsedMs);

      const nextIdx = idx + 1;
      if (nextIdx < seqState.items.length) {
        idx = nextIdx;
        seqState.timerId = setTimeout(step, remainingHoldMs);
      } else if (els.seqLoopCheck.checked) {
        idx = 0;
        seqState.timerId = setTimeout(step, remainingHoldMs);
      } else {
        seqState.timerId = setTimeout(() => {
          stopSequence();
        }, remainingHoldMs);
      }
    };

    seqState.timerId = setTimeout(waitUntilSettled, 60);
  };

  step();
}

function buildScriptFromSequence() {
  const c = engine.config;
  const userInterval = parseFloat(els.seqIntervalRange.value) || 1.6;
  const minFlipSec = 1.25 / Math.max(0.25, c.speed) + 0.4;
  const interval = Number(Math.max(userInterval, minFlipSec).toFixed(2));
  const lines = [
    '# 切り替えリストから生成',
    `frame ${c.frame}`,
    `shape ${c.shape}`,
    `axis ${c.axis}`,
    `color ${c.onColor} ${c.offColor} ${c.frameColor} ${c.bgColor}`,
    `wave ${c.wave}`,
    `speed ${c.speed}`,
  ];
  for (const item of seqState.items) {
    const waveAttr = item.wave ? ` wave=${item.wave}` : '';
    if (item.type === 'matrix') {
      if (item.colors) {
        const encoded = encodeColorGrid(item.matrix, item.colors);
        lines.push(`colorgrid ${item.cols}x${item.rows} ${encoded}${waveAttr}`);
      } else {
        const hex = encodeMatrixHex(item.matrix);
        lines.push(`bitmap ${item.cols}x${item.rows} ${hex}${waveAttr}`);
      }
    } else {
      const escaped = item.text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
      lines.push(`text "${escaped}" scale=${c.textScale}${waveAttr}`);
    }
    lines.push(`wait ${interval}`);
  }
  return lines.join('\n');
}

function addTextToSequence(raw, wave = '') {
  const val = String(raw ?? '').trim();
  if (!val) return;
  audio.ensureContext();
  const entry = { type: 'text', text: val, wave };
  seqState.items.push(entry);
  seqState.activeIndex = seqState.items.length - 1;
  renderSeqList();
  applySeqItem(entry);
}

function addCurrentBoardToSequence(customLabel = '') {
  audio.ensureContext();
  const fallbackName = (boardMode === 'image' && lastLoadedImage?.name)
    ? lastLoadedImage.name
    : `手描き #${handDrawnCounter++}`;
  const label = String(customLabel || '').trim() || fallbackName;
  const snap = engine.getSnapshot();
  const entry = {
    type: 'matrix',
    label,
    matrix: snap.matrix,
    colors: snap.colors,
    cols: snap.cols,
    rows: snap.rows,
    wave: '',
  };
  seqState.items.push(entry);
  seqState.activeIndex = seqState.items.length - 1;
  renderSeqList();
  // Scroll playlist to bottom so the newly registered item is visible
  els.seqList.scrollTop = els.seqList.scrollHeight;
  return entry;
}

// Text & Motion events
function renderCurrentText(waveOverride = null) {
  audio.ensureContext();
  boardMode = 'text';
  lastLoadedImage = null;
  engine.setText(getActiveText(), { wave: waveOverride });
}

function rerenderActiveBoard(waveOverride = 'instant') {
  if (boardMode === 'image' && lastLoadedImage?.img) {
    engine.loadImage(lastLoadedImage.img, { wave: waveOverride, fit: 'contain' });
  } else if (boardMode === 'text') {
    engine.setText(getActiveText(), { wave: waveOverride });
  }
}

els.addSeqBtn.addEventListener('click', () => {
  const val = els.textInput.value.trim();
  if (!val) return;
  stopSequence();
  runner.stop();
  addTextToSequence(val);
  els.textInput.value = '';
  els.textInput.focus();
});

els.applyTextBtn.addEventListener('click', () => {
  stopSequence();
  runner.stop();
  renderCurrentText();
});

els.textInput.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    const val = els.textInput.value.trim();
    if (val) {
      stopSequence();
      runner.stop();
      addTextToSequence(val);
      els.textInput.value = '';
    }
  }
});

els.playSeqBtn.addEventListener('click', () => {
  if (seqState.playing) {
    stopSequence();
  } else {
    startSequence(false);
  }
});

els.seqIntervalRange.addEventListener('input', () => {
  els.seqIntervalVal.textContent = `${parseFloat(els.seqIntervalRange.value).toFixed(1)}秒`;
});

els.toCodeBtn.addEventListener('click', () => {
  if (seqState.items.length === 0) return;
  els.scriptInput.value = buildScriptFromSequence();
  document.querySelector('.tab-btn[data-tab="code"]')?.click();
  els.scriptStatus.textContent = '切り替えリストをコードに変換しました';
});

let offlineExportController = null;

function setOfflineProgressUI(visible, ratio = 0, text = '') {
  const pct = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
  els.seqProgressWrap.hidden = !visible;
  els.exportProgressWrap.hidden = !visible;
  els.seqProgressFill.style.width = pct;
  els.exportProgressFill.style.width = pct;
  if (text) {
    els.seqProgressText.textContent = text;
    els.exportStatus.textContent = text;
    els.scriptStatus.textContent = text;
  }
}

els.cancelExportBtn.addEventListener('click', () => {
  if (offlineExportController) {
    offlineExportController.abort();
  }
});

async function exportCodeDirectlyToMp4(code, filenamePrefix = 'flipdot-direct') {
  if (offlineExportController || recorder.isRecording) return null;

  // Fallback to real-time MediaRecorder if browser lacks WebCodecs
  if (!isOfflineMp4Supported()) {
    els.scriptInput.value = code;
    return recordScriptToVideo();
  }

  stopSequence();
  runner.stop();
  offlineExportController = new AbortController();
  const fps = parseInt(els.fpsSelect.value, 10) || 60;
  const includeAudio = els.recordAudioCheck.checked && els.audioToggle.checked;

  setOfflineProgressUI(true, 0, 'オフライン MP4 生成を準備中…');
  els.recordSeqBtn.disabled = true;
  els.recordScriptBtn.disabled = true;
  els.exportScriptBtn.disabled = true;

  try {
    const t0 = performance.now();
    const res = await exportScriptToMp4({
      source: code,
      baseConfig: { ...engine.config },
      fps,
      includeAudio,
      filenamePrefix,
      signal: offlineExportController.signal,
      onProgress: ({ phase, current, total, ratio }) => {
        if (phase === 'video') {
          setOfflineProgressUI(true, ratio * 0.94, `MP4 直接生成中 ${current} / ${total} フレーム (${Math.round(ratio * 100)}%)`);
        } else if (phase === 'audio') {
          setOfflineProgressUI(true, 0.97, 'パタパタ機械音を合成・エンコード中…');
        }
      },
    });

    const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
    const mb = (res.size / (1024 * 1024)).toFixed(2);
    const audioNote = res.hasAudio ? '音声あり' : '映像のみ';
    const msg = `MP4生成完了 (${elapsed}秒): ${res.filename} (${mb} MB / ${res.frames}f / ${audioNote})`;
    setOfflineProgressUI(true, 1, msg);
    setTimeout(() => {
      if (!offlineExportController) {
        els.seqProgressWrap.hidden = true;
        els.exportProgressWrap.hidden = true;
      }
    }, 3500);
    return res;
  } catch (err) {
    if (err?.message === 'ABORTED') {
      setOfflineProgressUI(false, 0, 'MP4生成を中止しました');
    } else {
      setOfflineProgressUI(false, 0, `生成エラー: ${err.message}`);
    }
    return null;
  } finally {
    offlineExportController = null;
    els.recordSeqBtn.disabled = false;
    els.recordScriptBtn.disabled = false;
    els.exportScriptBtn.disabled = false;
  }
}

els.recordSeqBtn.addEventListener('click', () => {
  if (seqState.items.length === 0) return;
  const code = buildScriptFromSequence();
  els.scriptInput.value = code;
  exportCodeDirectlyToMp4(code, 'flipdot-seq');
});

els.quickWordSelect.addEventListener('change', () => {
  const v = els.quickWordSelect.value;
  if (!v) return;
  stopSequence();
  runner.stop();
  if (v === '__SET_SPEED__') {
    seqState.items = [
      { text: '80', wave: 'top' },
      { text: '50', wave: 'top' },
      { text: '30', wave: 'serial' },
      { text: '40', wave: 'top' },
    ];
    seqState.activeIndex = 0;
    renderSeqList();
    startSequence(true);
  } else if (v === '__SET_STATION__') {
    seqState.items = [
      { text: '東京', wave: 'top' },
      { text: '新大阪', wave: 'left' },
      { text: '京都\n特急', wave: 'diag' },
      { text: '発車', wave: 'radial' },
    ];
    seqState.activeIndex = 0;
    renderSeqList();
    startSequence(true);
  } else if (v === '__SET_KANJI__') {
    seqState.items = [
      { text: '磁気\n反転', wave: 'top' },
      { text: 'パタ\nパタ', wave: 'serial' },
      { text: '漢字\n対応', wave: 'radial' },
    ];
    seqState.activeIndex = 0;
    renderSeqList();
    startSequence(true);
  } else {
    addTextToSequence(v);
  }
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
  if (boardMode === 'text') renderCurrentText('instant');
});

els.thresholdRange.addEventListener('input', () => {
  const threshold = parseInt(els.thresholdRange.value, 10);
  engine.updateConfig({ threshold });
  els.thresholdVal.textContent = String(threshold);
  if (boardMode === 'text') renderCurrentText('instant');
});

els.weightSelect.addEventListener('change', () => {
  engine.updateConfig({ fontWeight: parseInt(els.weightSelect.value, 10) });
  if (boardMode === 'text') renderCurrentText('instant');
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
  rerenderActiveBoard('instant');
});

function applyManualSize() {
  engine.updateConfig({
    width: parseInt(els.widthInput.value, 10) || 1280,
    height: parseInt(els.heightInput.value, 10) || 720,
    cols: parseInt(els.colsInput.value, 10) || 56,
    rows: parseInt(els.rowsInput.value, 10) || 32,
  });
  syncControlsFromConfig();
  rerenderActiveBoard('instant');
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
  rerenderActiveBoard(null);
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
  rerenderActiveBoard(null);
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
  boardMode = 'paint';
  const val = getPaintValue();
  const color = val ? els.brushColorInput.value : null;
  engine.setDot(cell.x, cell.y, val, false, color);
}

// Image file loading (button + drag & drop onto stage)
function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  audio.ensureContext();
  stopSequence();
  runner.stop();
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 18) || '画像';
    boardMode = 'image';
    lastLoadedImage = { img, name: baseName };
    engine.loadImage(img, { fit: 'contain' });
    URL.revokeObjectURL(url);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

els.loadImageBtn.addEventListener('click', () => {
  els.imageFileInput.click();
});

els.imageFileInput.addEventListener('change', () => {
  const file = els.imageFileInput.files?.[0];
  if (file) loadImageFile(file);
  els.imageFileInput.value = '';
});

els.stageViewport.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.stageViewport.classList.add('is-dragover');
});
els.stageViewport.addEventListener('dragleave', () => {
  els.stageViewport.classList.remove('is-dragover');
});
els.stageViewport.addEventListener('drop', (e) => {
  e.preventDefault();
  els.stageViewport.classList.remove('is-dragover');
  const file = e.dataTransfer?.files?.[0];
  if (file) loadImageFile(file);
});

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
els.captureBoardBtn.addEventListener('click', () => {
  stopSequence();
  runner.stop();
  const label = els.textInput.value.trim();
  addCurrentBoardToSequence(label);
  if (label) els.textInput.value = '';
});

els.invertBtn.addEventListener('click', () => {
  audio.ensureContext();
  engine.invert();
});

els.clearBtn.addEventListener('click', () => {
  audio.ensureContext();
  stopSequence();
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
  stopSequence();
  els.scriptInput.value = SAMPLE_SCRIPTS.kanjiStation.code;
  els.sampleScriptSelect.value = 'kanjiStation';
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
els.recordScriptBtn.addEventListener('click', () => {
  exportCodeDirectlyToMp4(els.scriptInput.value, 'flipdot-code');
});
els.exportScriptBtn.addEventListener('click', () => {
  exportCodeDirectlyToMp4(els.scriptInput.value, 'flipdot-code');
});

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
  setSequence(items = []) {
    stopSequence();
    seqState.items = items.map(normalizeSeqItem);
    seqState.activeIndex = 0;
    renderSeqList();
    if (seqState.items.length > 0) {
      applySeqItem(seqState.items[0]);
    }
  },
  addCurrentBoard(label = '') {
    return addCurrentBoardToSequence(label);
  },
  playSequence() {
    startSequence(true);
  },
  stopSequence() {
    stopSequence();
  },
  runScript(code, opts = {}) {
    els.scriptInput.value = code;
    return runner.run(code, opts);
  },
  recordScript(code) {
    if (code) els.scriptInput.value = code;
    return recordScriptToVideo();
  },
  exportMp4(code, opts = {}) {
    const src = code || els.scriptInput.value;
    return exportCodeDirectlyToMp4(src, opts.filenamePrefix || 'flipdot-api');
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
renderSeqList();
syncControlsFromConfig();
engine.start();

const bootRender = () => {
  engine.setText(getActiveText(), { wave: 'top' });
};

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(bootRender);
} else {
  bootRender();
}

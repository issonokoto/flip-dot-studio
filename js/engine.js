/**
 * Flip-Dot Magnetic Display Physics & Canvas 2D Renderer
 * Supports:
 * - Physical flap rotation with 3D perspective, highlight specular, cast shadow, and subtle overshoot
 * - 3 cell styles: 'grid' (road-sign circular aperture over square flap), 'disc' (classic round flip-dot), 'square' (split-flap tile)
 * - 3 flip axes: 'horizontal', 'diagonal', 'vertical'
 * - 3 frame styles: 'panel' (industrial aluminum bezel), 'sign' (Japanese speed-limit circular red ring), 'frameless'
 * - High-clarity Kanji & multi-line text rasterizer
 * - Direct pointer painting on the matrix
 */

function hexToRgb(hex) {
  const clean = String(hex || '#000000').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function shadeRgb(rgb, factor) {
  return `rgb(${Math.max(0, Math.min(255, Math.round(rgb.r * factor)))}, ${Math.max(0, Math.min(255, Math.round(rgb.g * factor)))}, ${Math.max(0, Math.min(255, Math.round(rgb.b * factor)))})`;
}

function mixRgb(a, b, t) {
  return `rgb(${Math.round(a.r + (b.r - a.r) * t)}, ${Math.round(a.g + (b.g - a.g) * t)}, ${Math.round(a.b + (b.b - a.b) * t)})`;
}

export function encodeMatrixHex(matrix) {
  let hex = '';
  for (let i = 0; i < matrix.length; i += 4) {
    const nibble =
      ((matrix[i] ? 1 : 0) << 3) |
      ((matrix[i + 1] ? 1 : 0) << 2) |
      ((matrix[i + 2] ? 1 : 0) << 1) |
      (matrix[i + 3] ? 1 : 0);
    hex += nibble.toString(16);
  }
  return hex;
}

export function decodeMatrixHex(hex, total) {
  const out = new Uint8Array(total);
  const str = String(hex || '').trim();
  for (let i = 0; i < str.length; i++) {
    const nibble = parseInt(str[i], 16) || 0;
    const base = i * 4;
    if (base < total) out[base] = (nibble >> 3) & 1;
    if (base + 1 < total) out[base + 1] = (nibble >> 2) & 1;
    if (base + 2 < total) out[base + 2] = (nibble >> 1) & 1;
    if (base + 3 < total) out[base + 3] = nibble & 1;
  }
  return out;
}

function rgbToHex6(rgb) {
  const to2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return to2(rgb.r) + to2(rgb.g) + to2(rgb.b);
}

/**
 * Compact RLE encoder for full-color flip-dot grids.
 * Tokens separated by ',': '.' (OFF), '@' (default ON), or 6-char hex RGB.
 * Runs > 1 encoded as "<token>*<count>".
 */
export function encodeColorGrid(matrix, colors) {
  const tokens = [];
  let prev = null;
  let count = 0;

  const flush = () => {
    if (count === 0) return;
    tokens.push(count > 1 ? `${prev}*${count}` : prev);
  };

  for (let i = 0; i < matrix.length; i++) {
    const tok = !matrix[i] ? '.' : (colors && colors[i] ? rgbToHex6(colors[i]) : '@');
    if (tok === prev) {
      count++;
    } else {
      flush();
      prev = tok;
      count = 1;
    }
  }
  flush();
  return tokens.join(',');
}

export function decodeColorGrid(encoded, total) {
  const matrix = new Uint8Array(total);
  const colors = new Array(total).fill(null);
  const parts = String(encoded || '').split(',');
  let idx = 0;
  for (const part of parts) {
    if (!part || idx >= total) continue;
    const star = part.indexOf('*');
    const tok = star >= 0 ? part.slice(0, star) : part;
    const count = star >= 0 ? Math.max(1, parseInt(part.slice(star + 1), 10) || 1) : 1;
    const val = tok === '.' ? 0 : 1;
    const rgb = (tok !== '.' && tok !== '@' && tok.length === 6) ? hexToRgb(tok) : null;
    for (let k = 0; k < count && idx < total; k++, idx++) {
      matrix[idx] = val;
      colors[idx] = rgb;
    }
  }
  return { matrix, colors };
}

function sameColor(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.r === b.r && a.g === b.g && a.b === b.b;
}

export class FlipDotEngine {
  constructor(canvas, audioEngine = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.audio = audioEngine;

    this.config = {
      width: 1280,
      height: 720,
      cols: 64,
      rows: 36,
      onColor: '#f5b800',
      offColor: '#1c1f24',
      frameColor: '#0c0e12',
      bgColor: '#07080a',
      shape: 'disc',       // 'grid' | 'disc' | 'square'
      axis: 'diagonal',    // 'horizontal' | 'diagonal' | 'vertical'
      frame: 'panel',      // 'panel' | 'sign' | 'frameless'
      wave: 'top',         // 'top' | 'serial' | 'left' | 'diag' | 'radial' | 'random' | 'instant'
      speed: 1.0,          // 0.3 .. 3.0
      fontWeight: 800,     // 500 | 700 | 800 | 900
      textScale: 0.96,     // 0.4 .. 1.25 (1.0 = exact edge-to-edge fit)
      threshold: 128,      // 60 .. 200
      reducedMotion: false,
    };

    this.cells = [];
    this.cellJitter = [];
    this.offscreen = document.createElement('canvas');
    this.offCtx = this.offscreen.getContext('2d', { willReadFrequently: true });

    this.layout = {
      boardX: 0,
      boardY: 0,
      boardW: 0,
      boardH: 0,
      cellSize: 16,
      offsetX: 0,
      offsetY: 0,
    };

    this.rafId = null;
    this.lastTime = 0;
    this.needsRender = true;
    this.onStatsUpdate = null;

    this._initCells();
    this._updateCanvasSize();
  }

  _initCells() {
    const total = this.config.cols * this.config.rows;
    const oldCells = this.cells;
    this.cells = new Array(total);
    this.cellJitter = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const prev = oldCells[i];
      const val = prev ? prev.target : 0;
      const col = prev ? prev.targetColor : null;
      this.cells[i] = {
        state: val,      // 0 or 1 currently displayed
        target: val,     // 0 or 1 desired
        progress: 1,     // 0..1 flip progress
        delay: 0,        // seconds remaining before flip starts
        from: val,
        color: col,
        fromColor: col,
        targetColor: col,
        sounded: true,
      };
      this.cellJitter[i] = (Math.random() - 0.5) * 0.045;
    }
    this.needsRender = true;
  }

  _updateCanvasSize() {
    const { width, height, cols, rows, frame } = this.config;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    // Compute board bounding box inside canvas depending on frame style
    let padX = 0;
    let padY = 0;
    if (frame === 'sign') {
      const minDim = Math.min(width, height);
      const innerR = minDim * 0.34;
      // Fit matrix inside circular sign interior
      const aspect = cols / rows;
      const maxW = innerR * 1.62;
      const maxH = innerR * 1.48;
      let bw = maxW;
      let bh = bw / aspect;
      if (bh > maxH) {
        bh = maxH;
        bw = bh * aspect;
      }
      const cellSize = Math.min(bw / cols, bh / rows);
      const realW = cellSize * cols;
      const realH = cellSize * rows;
      this.layout = {
        boardX: (width - realW) / 2,
        boardY: (height - realH) / 2,
        boardW: realW,
        boardH: realH,
        cellSize,
      };
    } else if (frame === 'panel') {
      padX = Math.max(24, Math.min(width, height) * 0.06);
      padY = Math.max(24, Math.min(width, height) * 0.06);
      const availW = width - padX * 2;
      const availH = height - padY * 2;
      const cellSize = Math.min(availW / cols, availH / rows);
      const realW = cellSize * cols;
      const realH = cellSize * rows;
      this.layout = {
        boardX: (width - realW) / 2,
        boardY: (height - realH) / 2,
        boardW: realW,
        boardH: realH,
        cellSize,
      };
    } else {
      // frameless
      padX = 8;
      padY = 8;
      const availW = width - padX * 2;
      const availH = height - padY * 2;
      const cellSize = Math.min(availW / cols, availH / rows);
      const realW = cellSize * cols;
      const realH = cellSize * rows;
      this.layout = {
        boardX: (width - realW) / 2,
        boardY: (height - realH) / 2,
        boardW: realW,
        boardH: realH,
        cellSize,
      };
    }
    this.needsRender = true;
  }

  updateConfig(partial) {
    const gridChanged =
      (partial.cols !== undefined && partial.cols !== this.config.cols) ||
      (partial.rows !== undefined && partial.rows !== this.config.rows);

    Object.assign(this.config, partial);
    this.config.cols = Math.max(8, Math.min(140, Math.round(this.config.cols)));
    this.config.rows = Math.max(8, Math.min(140, Math.round(this.config.rows)));
    this.config.width = Math.max(240, Math.min(2560, Math.round(this.config.width)));
    this.config.height = Math.max(240, Math.min(2560, Math.round(this.config.height)));

    if (gridChanged) {
      this._initCells();
    }
    this._updateCanvasSize();
    this.needsRender = true;
  }

  getMatrix() {
    const { cols, rows } = this.config;
    const out = new Uint8Array(cols * rows);
    for (let i = 0; i < out.length; i++) {
      out[i] = this.cells[i].target;
    }
    return out;
  }

  getSnapshot() {
    const { cols, rows } = this.config;
    const matrix = new Uint8Array(cols * rows);
    const colors = new Array(cols * rows).fill(null);
    let hasCustomColors = false;
    for (let i = 0; i < matrix.length; i++) {
      matrix[i] = this.cells[i].target;
      if (matrix[i] && this.cells[i].targetColor) {
        const c = this.cells[i].targetColor;
        colors[i] = { r: c.r, g: c.g, b: c.b };
        hasCustomColors = true;
      }
    }
    return { matrix, colors: hasCustomColors ? colors : null, cols, rows };
  }

  /**
   * Apply a saved matrix + optional color map (even if captured at a different grid size) centered onto the current board.
   */
  applySavedMatrix(srcMatrix, srcCols, srcRows, waveOverride = null, srcColors = null) {
    const { cols, rows } = this.config;
    if (srcCols === cols && srcRows === rows && srcMatrix.length === cols * rows) {
      return this.applyMatrix(srcMatrix, waveOverride, srcColors);
    }
    const dst = new Uint8Array(cols * rows);
    const dstColors = srcColors ? new Array(cols * rows).fill(null) : null;
    const offX = Math.floor((cols - srcCols) / 2);
    const offY = Math.floor((rows - srcRows) / 2);
    for (let y = 0; y < srcRows; y++) {
      const dy = y + offY;
      if (dy < 0 || dy >= rows) continue;
      for (let x = 0; x < srcCols; x++) {
        const dx = x + offX;
        if (dx < 0 || dx >= cols) continue;
        const sIdx = y * srcCols + x;
        const dIdx = dy * cols + dx;
        dst[dIdx] = srcMatrix[sIdx] ? 1 : 0;
        if (dstColors && srcColors[sIdx]) {
          dstColors[dIdx] = srcColors[sIdx];
        }
      }
    }
    return this.applyMatrix(dst, waveOverride, dstColors);
  }

  /**
   * Sample an HTMLImageElement / ImageBitmap into full-color flip-dot cells.
   */
  loadImage(img, { wave = null, fit = 'contain' } = {}) {
    const { cols, rows } = this.config;
    const w = cols;
    const h = rows;
    this.offscreen.width = w;
    this.offscreen.height = h;
    const octx = this.offCtx;

    octx.clearRect(0, 0, w, h);

    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const scale = fit === 'cover' ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;

    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(img, dx, dy, dw, dh);

    const data = octx.getImageData(0, 0, w, h).data;
    const matrix = new Uint8Array(cols * rows);
    const colors = new Array(cols * rows).fill(null);

    for (let i = 0; i < cols * rows; i++) {
      const p = i * 4;
      const a = data[p + 3];
      if (a < 32) {
        matrix[i] = 0;
        colors[i] = null;
      } else {
        matrix[i] = 1;
        colors[i] = { r: data[p], g: data[p + 1], b: data[p + 2] };
      }
    }

    return this.applyMatrix(matrix, wave, colors);
  }

  /**
   * Apply a 0/1 matrix (and optional per-cell RGB color map) with clear sequential wave / scan cascade timing.
   */
  applyMatrix(matrix, waveOverride = null, colorMap = null) {
    const { cols, rows, wave, speed, reducedMotion } = this.config;
    const mode = waveOverride || wave;
    // Noticeable mechanical scan duration (~0.95s at 1.0x) so sequential flipping is unmistakable
    const totalSpan = reducedMotion ? 0 : 0.95 / Math.max(0.25, speed);
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    const maxDist = Math.hypot(cx, cy) || 1;

    // Collect changed indices first so sequential modes scan smoothly over actual active dots
    const changed = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        const nextVal = matrix[idx] ? 1 : 0;
        const nextCol = nextVal && colorMap && colorMap[idx] ? colorMap[idx] : null;
        const cell = this.cells[idx];
        if (cell.target !== nextVal || (nextVal && !sameColor(cell.targetColor, nextCol))) {
          changed.push({ idx, x, y, nextVal, nextCol });
        }
      }
    }
    if (changed.length === 0) return 0;

    // Normalize spatial bounds of changed dots so the scan wave doesn't waste time on empty margins
    let minX = cols, maxX = 0, minY = rows, maxY = 0;
    for (const c of changed) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);

    for (let k = 0; k < changed.length; k++) {
      const { idx, x, y, nextVal, nextCol } = changed[k];
      const cell = this.cells[idx];
      cell.from = cell.progress >= 0.5 ? cell.target : cell.from;
      cell.fromColor = cell.progress >= 0.5 ? cell.targetColor : cell.fromColor;
      cell.target = nextVal;
      cell.targetColor = nextCol;

      if (reducedMotion || mode === 'instant') {
        cell.delay = reducedMotion ? 0 : Math.abs(this.cellJitter[idx]) * 0.4;
        cell.progress = reducedMotion ? 1 : 0;
        cell.state = reducedMotion ? nextVal : cell.from;
        cell.color = reducedMotion ? nextCol : cell.fromColor;
        cell.sounded = reducedMotion;
      } else {
        let norm = 0;
        if (mode === 'top') {
          // Row-by-row from top to bottom with slight left-to-right ripple inside each row
          norm = ((y - minY) / spanY) * 0.88 + ((x - minX) / spanX) * 0.12;
        } else if (mode === 'serial') {
          // Strictly one-by-one raster scan across changed dots
          norm = k / Math.max(1, changed.length - 1);
        } else if (mode === 'left') {
          norm = ((x - minX) / spanX) * 0.88 + ((y - minY) / spanY) * 0.12;
        } else if (mode === 'diag') {
          norm = (((x - minX) / spanX) + ((y - minY) / spanY)) * 0.5;
        } else if (mode === 'radial') {
          norm = Math.hypot(x - cx, y - cy) / maxDist;
        } else if (mode === 'random') {
          norm = Math.random();
        }
        const jitter = this.cellJitter[idx] * 0.65;
        cell.delay = Math.max(0, norm * totalSpan + jitter);
        cell.progress = 0;
        cell.sounded = false;
      }
    }

    this.needsRender = true;
    return changed.length;
  }

  /**
   * Rasterize text (including Kanji, Hiragana, Katakana, multi-line) into a crisp dot matrix.
   * Crops the actual rendered glyph ink bounding box so scale=1.0 fills the dot matrix edge-to-edge.
   */
  rasterizeText(text, options = {}) {
    const { cols, rows, fontWeight, textScale, threshold } = this.config;
    const scale = options.scale ?? textScale;
    const weight = options.fontWeight ?? fontWeight;
    const thresh = options.threshold ?? threshold;

    const matrix = new Uint8Array(cols * rows);
    const cleaned = String(text ?? '').replace(/\\n/g, '\n');
    if (!cleaned.trim()) return matrix;

    const lines = cleaned.split('\n');
    const lineCount = lines.length;
    const fontFamily = '"Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", system-ui, sans-serif';

    // 1. Render text at high resolution on a scratch canvas to find tight ink bounds
    const scratch = this._scratchCanvas || (this._scratchCanvas = document.createElement('canvas'));
    const sctx = this._scratchCtx || (this._scratchCtx = scratch.getContext('2d', { willReadFrequently: true }));

    const baseFontSize = 180;
    const lineStep = baseFontSize * (lineCount > 1 ? 1.06 : 1.0);
    sctx.font = `${weight} ${baseFontSize}px ${fontFamily}`;

    let maxMeasureW = 64;
    for (const line of lines) {
      const m = sctx.measureText(line || ' ');
      if (m.width > maxMeasureW) maxMeasureW = m.width;
    }

    const sw = Math.ceil(maxMeasureW + baseFontSize * 0.6);
    const sh = Math.ceil(lineStep * lineCount + baseFontSize * 0.8);
    scratch.width = sw;
    scratch.height = sh;

    sctx.fillStyle = '#000000';
    sctx.fillRect(0, 0, sw, sh);
    sctx.font = `${weight} ${baseFontSize}px ${fontFamily}`;
    sctx.fillStyle = '#ffffff';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';

    const totalTextH = lineStep * lineCount;
    const startY = sh / 2 - totalTextH / 2 + lineStep / 2;
    for (let i = 0; i < lineCount; i++) {
      sctx.fillText(lines[i], sw / 2, startY + i * lineStep);
    }

    // Scan tight bounding box of non-black pixels
    const sData = sctx.getImageData(0, 0, sw, sh).data;
    let minX = sw, minY = sh, maxX = -1, maxY = -1;
    for (let y = 0; y < sh; y++) {
      const rowOff = y * sw;
      for (let x = 0; x < sw; x++) {
        if (sData[(rowOff + x) * 4] > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return matrix;

    const inkW = maxX - minX + 1;
    const inkH = maxY - minY + 1;

    // 2. Fit the tight ink box cleanly into the 4x supersampled dot-grid canvas
    const ss = 4;
    const w = cols * ss;
    const h = rows * ss;
    this.offscreen.width = w;
    this.offscreen.height = h;
    const octx = this.offCtx;

    octx.fillStyle = '#000000';
    octx.fillRect(0, 0, w, h);

    const fitScale = Math.min(w / inkW, h / inkH) * scale;
    const drawW = inkW * fitScale;
    const drawH = inkH * fitScale;
    const dx = (w - drawW) / 2;
    const dy = (h - drawH) / 2;

    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(scratch, minX, minY, inkW, inkH, dx, dy, drawW, drawH);

    const imgData = octx.getImageData(0, 0, w, h).data;
    const blockArea = ss * ss;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0;
        const baseY = y * ss;
        const baseX = x * ss;
        for (let sy = 0; sy < ss; sy++) {
          const rowOff = (baseY + sy) * w;
          for (let sx = 0; sx < ss; sx++) {
            const p = (rowOff + baseX + sx) * 4;
            sum += imgData[p];
          }
        }
        const avg = sum / blockArea;
        matrix[y * cols + x] = avg >= thresh ? 1 : 0;
      }
    }

    return matrix;
  }

  setText(text, options = {}) {
    const matrix = this.rasterizeText(text, options);
    return this.applyMatrix(matrix, options.wave || null);
  }

  clear(waveOverride = null) {
    const matrix = new Uint8Array(this.config.cols * this.config.rows);
    return this.applyMatrix(matrix, waveOverride);
  }

  fill(waveOverride = null) {
    const matrix = new Uint8Array(this.config.cols * this.config.rows).fill(1);
    return this.applyMatrix(matrix, waveOverride);
  }

  invert(waveOverride = null) {
    const snap = this.getSnapshot();
    const { matrix, colors } = snap;
    if (colors) {
      // For color images / multi-color art: keep transparent (OFF) cells transparent,
      // and invert the RGB colors of painted/image cells.
      const invColors = new Array(matrix.length).fill(null);
      for (let i = 0; i < matrix.length; i++) {
        if (matrix[i] && colors[i]) {
          invColors[i] = {
            r: 255 - colors[i].r,
            g: 255 - colors[i].g,
            b: 255 - colors[i].b,
          };
        }
      }
      return this.applyMatrix(matrix, waveOverride, invColors);
    }
    for (let i = 0; i < matrix.length; i++) matrix[i] = matrix[i] ? 0 : 1;
    return this.applyMatrix(matrix, waveOverride);
  }

  setDot(x, y, val, instant = false, hexColor = null) {
    const { cols, rows } = this.config;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= cols || iy < 0 || iy >= rows) return false;
    const idx = iy * cols + ix;
    const cell = this.cells[idx];
    const nextVal = val ? 1 : 0;
    const nextCol = nextVal && hexColor ? hexToRgb(hexColor) : null;
    if (cell.target === nextVal && sameColor(cell.targetColor, nextCol)) return false;
    cell.from = cell.state;
    cell.fromColor = cell.color;
    cell.target = nextVal;
    cell.targetColor = nextCol;
    cell.delay = 0;
    cell.progress = instant || this.config.reducedMotion ? 1 : 0;
    cell.state = instant || this.config.reducedMotion ? nextVal : cell.from;
    cell.color = instant || this.config.reducedMotion ? nextCol : cell.fromColor;
    cell.sounded = instant || this.config.reducedMotion;
    this.needsRender = true;
    return true;
  }

  drawRect(x, y, w, h, val = 1) {
    const matrix = this.getMatrix();
    const { cols, rows } = this.config;
    const v = val ? 1 : 0;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const px = Math.floor(x + dx);
        const py = Math.floor(y + dy);
        if (px >= 0 && px < cols && py >= 0 && py < rows) {
          matrix[py * cols + px] = v;
        }
      }
    }
    return this.applyMatrix(matrix);
  }

  /**
   * Convert pointer client coordinates to grid (x, y) for direct painting.
   */
  clientToCell(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const cx = ((clientX - rect.left) / rect.width) * this.config.width;
    const cy = ((clientY - rect.top) / rect.height) * this.config.height;
    const gx = Math.floor((cx - this.layout.boardX) / this.layout.cellSize);
    const gy = Math.floor((cy - this.layout.boardY) / this.layout.cellSize);
    if (gx < 0 || gx >= this.config.cols || gy < 0 || gy >= this.config.rows) return null;
    return { x: gx, y: gy };
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this._step(dt);
      if (this.needsRender) {
        this.render();
        this.needsRender = false;
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  hasActiveAnimations() {
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i].progress < 1) return true;
    }
    return false;
  }

  getRemainingAnimationTime() {
    const flipDuration = 0.24 / Math.max(0.25, this.config.speed);
    let maxRem = 0;
    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i];
      if (cell.progress >= 1) continue;
      const rem = Math.max(0, cell.delay) + (1 - cell.progress) * flipDuration;
      if (rem > maxRem) maxRem = rem;
    }
    return maxRem;
  }

  _step(dt) {
    const flipDuration = 0.24 / Math.max(0.25, this.config.speed);
    let anyActive = false;

    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i];
      if (cell.progress >= 1) continue;
      anyActive = true;

      if (cell.delay > 0) {
        cell.delay -= dt;
        continue;
      }

      cell.progress += dt / flipDuration;
      if (cell.progress >= 0.5 && !cell.sounded) {
        cell.sounded = true;
        cell.state = cell.target;
        cell.color = cell.targetColor;
        if (this.audio) {
          this.audio.playFlip(0.72);
        }
        if (this.onFlip) {
          this.onFlip();
        }
      }
      if (cell.progress >= 1) {
        cell.progress = 1;
        cell.state = cell.target;
        cell.from = cell.target;
        cell.color = cell.targetColor;
        cell.fromColor = cell.targetColor;
      }
    }

    if (anyActive) {
      this.needsRender = true;
    }
  }

  render() {
    const ctx = this.ctx;
    const { width, height, cols, rows, onColor, offColor, frameColor, bgColor, shape, axis, frame } = this.config;
    const { boardX, boardY, boardW, boardH, cellSize } = this.layout;

    // 1. Background fill
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    // Subtle studio vignette
    const bgGrad = ctx.createRadialGradient(
      width * 0.5, height * 0.45, Math.min(width, height) * 0.1,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.72
    );
    bgGrad.addColorStop(0, 'rgba(255,255,255,0.035)');
    bgGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Frame / Enclosure
    if (frame === 'sign') {
      this._drawRoadSignFrame(ctx, width, height, boardX, boardY, boardW, boardH);
    } else if (frame === 'panel') {
      this._drawPanelFrame(ctx, boardX, boardY, boardW, boardH, frameColor);
    }

    // 3. Matrix backing plate
    ctx.fillStyle = frameColor;
    ctx.fillRect(boardX - 2, boardY - 2, boardW + 4, boardH + 4);

    // Precompute RGB colors
    const onRgb = hexToRgb(onColor);
    const offRgb = hexToRgb(offColor);
    const frameRgb = hexToRgb(frameColor);
    const cavityColor = shadeRgb(frameRgb, 0.42);
    const gridLineColor = shadeRgb(frameRgb, 0.72);

    const gap = Math.max(1.2, cellSize * (shape === 'grid' ? 0.08 : 0.1));
    const drawSize = Math.max(2, cellSize - gap * 2);
    const halfCell = cellSize * 0.5;
    const halfDraw = drawSize * 0.5;

    // 4. Render every flip-dot cell
    for (let y = 0; y < rows; y++) {
      const cy = boardY + y * cellSize + halfCell;
      for (let x = 0; x < cols; x++) {
        const cx = boardX + x * cellSize + halfCell;
        const cell = this.cells[y * cols + x];

        // Recess / cavity behind flap
        ctx.fillStyle = cavityColor;
        if (shape === 'disc') {
          ctx.beginPath();
          ctx.arc(cx, cy, halfDraw * 1.02, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(cx - halfDraw, cy - halfDraw, drawSize, drawSize);
        }

        // Compute flip angle with slight springy settle near end
        let p = cell.progress;
        let angle = 0;
        if (p < 1 && cell.delay <= 0) {
          // Ease out back slightly for physical mechanical snap
          const eased = p < 0.85
            ? (p / 0.85) * (p / 0.85) * (3 - 2 * (p / 0.85)) * 0.96
            : 0.96 + Math.sin(((p - 0.85) / 0.15) * Math.PI) * 0.06 + ((p - 0.85) / 0.15) * 0.04;
          angle = Math.min(Math.PI * 1.03, eased * Math.PI);
        }

        const isSecondHalf = angle >= Math.PI * 0.5;
        const useTarget = p >= 1 || (cell.delay <= 0 && isSecondHalf);
        const showingVal = useTarget ? cell.target : cell.from;
        const showingColor = useTarget ? cell.targetColor : cell.fromColor;

        const baseRgb = showingVal ? (showingColor || onRgb) : offRgb;
        const cosA = Math.abs(Math.cos(angle));
        const sinA = Math.abs(Math.sin(angle));

        // Realistic lighting: darken as flap tilts away, add specular catch at steep angle
        const shadeFactor = 0.62 + 0.38 * cosA;
        let faceColor = shadeRgb(baseRgb, shadeFactor);
        if (sinA > 0.18 && p < 1 && cell.delay <= 0) {
          const spec = Math.min(0.45, sinA * 0.38);
          faceColor = mixRgb(
            {
              r: baseRgb.r * shadeFactor,
              g: baseRgb.g * shadeFactor,
              b: baseRgb.b * shadeFactor,
            },
            { r: 255, g: 255, b: 255 },
            spec
          );
        }

        ctx.save();
        ctx.translate(cx, cy);

        // Apply rotation axis transform with subtle pop-out scale during mid-flip
        const lift = (p < 1 && cell.delay <= 0) ? 1 + sinA * 0.14 : 1;
        if (axis === 'diagonal') {
          ctx.rotate(-Math.PI / 4);
          ctx.scale(lift, Math.max(0.06, cosA) * lift);
          ctx.rotate(Math.PI / 4);
        } else if (axis === 'vertical') {
          ctx.scale(Math.max(0.06, cosA) * lift, lift);
        } else {
          // horizontal (top-to-bottom flip like road sign video)
          ctx.scale(lift, Math.max(0.06, cosA) * lift);
        }

        // Lightweight cast shadow inside cavity while mid-flip (avoids expensive ctx.shadowBlur per cell)
        if (sinA > 0.12 && p < 1 && cell.delay <= 0) {
          ctx.fillStyle = `rgba(0,0,0,${(0.35 * sinA).toFixed(2)})`;
          const sOff = cellSize * 0.12 * sinA;
          if (shape === 'disc') {
            ctx.beginPath();
            ctx.arc(0, sOff, halfDraw * 0.94, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-halfDraw, -halfDraw + sOff, drawSize, drawSize);
          }
        }

        // Draw flap shape
        ctx.fillStyle = faceColor;
        if (shape === 'disc') {
          ctx.beginPath();
          ctx.arc(0, 0, halfDraw * 0.94, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'square') {
          const r = Math.max(1.5, drawSize * 0.14);
          this._roundRect(ctx, -halfDraw, -halfDraw, drawSize, drawSize, r);
          ctx.fill();
        } else {
          // 'grid': road-sign Flip-Design style — full rounded-square flap when ON, circular aperture look when OFF
          const r = showingVal ? Math.max(1.2, drawSize * 0.16) : halfDraw * 0.92;
          const sz = showingVal ? drawSize * 0.96 : drawSize * 0.84;
          const hs = sz * 0.5;
          this._roundRect(ctx, -hs, -hs, sz, sz, Math.min(r, hs));
          ctx.fill();
        }

        // Subtle top-edge highlight on resting flaps for tactile depth
        if (cellSize >= 10 && sinA < 0.2) {
          ctx.strokeStyle = showingVal ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.08)';
          ctx.lineWidth = Math.max(0.8, cellSize * 0.04);
          if (shape === 'disc') {
            ctx.beginPath();
            ctx.arc(0, 0, halfDraw * 0.88, -Math.PI * 0.85, -Math.PI * 0.15);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(-halfDraw * 0.72, -halfDraw * 0.84);
            ctx.lineTo(halfDraw * 0.72, -halfDraw * 0.84);
            ctx.stroke();
          }
        }

        ctx.restore();

        // In 'grid' style, draw subtle bezel divider around each cell
        if (shape === 'grid' && cellSize >= 9) {
          ctx.strokeStyle = gridLineColor;
          ctx.lineWidth = Math.max(1, cellSize * 0.055);
          ctx.strokeRect(
            boardX + x * cellSize + 0.5,
            boardY + y * cellSize + 0.5,
            cellSize - 1,
            cellSize - 1
          );
        }
      }
    }
  }

  _drawPanelFrame(ctx, bx, by, bw, bh, frameColor) {
    const pad = Math.max(14, Math.min(bw, bh) * 0.045);
    const rx = bx - pad;
    const ry = by - pad;
    const rw = bw + pad * 2;
    const rh = bh + pad * 2;
    const radius = Math.min(20, pad * 0.85);

    ctx.save();
    // Outer metallic housing shadow
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;

    const grad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    grad.addColorStop(0, '#2a2f38');
    grad.addColorStop(0.5, '#1b1f26');
    grad.addColorStop(1, '#111419');
    ctx.fillStyle = grad;
    this._roundRect(ctx, rx, ry, rw, rh, radius);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, rx + 0.75, ry + 0.75, rw - 1.5, rh - 1.5, radius);
    ctx.stroke();

    // Inner recessed lip
    ctx.fillStyle = frameColor;
    this._roundRect(ctx, bx - 5, by - 5, bw + 10, bh + 10, Math.max(4, radius * 0.3));
    ctx.fill();
    ctx.restore();
  }

  _drawRoadSignFrame(ctx, width, height, bx, by, bw, bh) {
    const cx = width / 2;
    const cy = height / 2;
    const minDim = Math.min(width, height);
    const outerR = minDim * 0.46;
    const redRingW = minDim * 0.085;

    ctx.save();
    // Outer metallic casing
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    const rimGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
    rimGrad.addColorStop(0, '#dfe3ea');
    rimGrad.addColorStop(0.5, '#9ea6b3');
    rimGrad.addColorStop(1, '#68707d');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';

    // White retroreflective face
    ctx.fillStyle = '#f1f3f6';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - minDim * 0.018, 0, Math.PI * 2);
    ctx.fill();

    // Red speed-limit ring
    ctx.strokeStyle = '#c81922';
    ctx.lineWidth = redRingW;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - minDim * 0.018 - redRingW * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle glass sheen across sign
    const sheen = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR * 0.4, cy + outerR * 0.6);
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.03)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.05)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - minDim * 0.018, 0, Math.PI * 2);
    ctx.fill();

    // Dark recessed cutout for the flip-dot display
    ctx.fillStyle = '#0f1217';
    this._roundRect(ctx, bx - 6, by - 6, bw + 12, bh + 12, 6);
    ctx.fill();
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}

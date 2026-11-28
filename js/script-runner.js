import { decodeMatrixHex, decodeColorGrid } from './engine.js?v=20261128i';

/**
 * Simple line-based DSL ("FlipScript") runner for controlling the Flip-Dot Display.
 *
 * Example:
 *   color #1652d8 #edf0f5
 *   wave top
 *   text "東京" scale=0.85
 *   wait 1.2
 *   invert
 *   dot 10 5 1
 *   rect 2 2 8 4 1
 *   clear
 */

function tokenizeLine(line) {
  const tokens = [];
  let current = '';
  let inQuote = false;
  let quoteChar = '';

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '\\' && i + 1 < line.length) {
        const next = line[i + 1];
        if (next === 'n') {
          current += '\n';
          i++;
          continue;
        }
        if (next === quoteChar || next === '\\') {
          current += next;
          i++;
          continue;
        }
      }
      if (ch === quoteChar) {
        inQuote = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '#') {
        break;
      }
      if (ch === '"' || ch === "'") {
        inQuote = true;
        quoteChar = ch;
      } else if (/\s/.test(ch)) {
        if (current.length > 0) {
          tokens.push(current);
          current = '';
        }
      } else {
        current += ch;
      }
    }
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

export function parseFlipScript(source) {
  const lines = String(source || '').split(/\r?\n/);
  const commands = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('//')) continue;

    const tokens = tokenizeLine(raw);
    if (tokens.length === 0) continue;

    const cmd = tokens[0].toLowerCase();
    const args = [];
    const opts = {};

    for (let j = 1; j < tokens.length; j++) {
      const tok = tokens[j];
      const eq = tok.indexOf('=');
      if (eq > 0 && !tok.startsWith('#')) {
        const k = tok.slice(0, eq).toLowerCase();
        const v = tok.slice(eq + 1);
        opts[k] = v;
      } else {
        args.push(tok);
      }
    }

    commands.push({ line: i + 1, cmd, args, opts });
  }
  return commands;
}

export class FlipScriptRunner {
  constructor(engine, onSyncUI = null) {
    this.engine = engine;
    this.onSyncUI = onSyncUI;
    this.running = false;
    this.abortController = null;
  }

  stop() {
    this.running = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  async run(source, { loop = false, onStep = null } = {}) {
    this.stop();
    const commands = parseFlipScript(source);
    if (commands.length === 0) return;

    this.running = true;
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    const sleep = (ms) => new Promise((resolve, reject) => {
      if (signal.aborted) return reject(new Error('ABORTED'));
      const id = setTimeout(resolve, ms);
      signal.addEventListener('abort', () => {
        clearTimeout(id);
        reject(new Error('ABORTED'));
      }, { once: true });
    });

    try {
      do {
        for (const item of commands) {
          if (signal.aborted) break;
          if (onStep) onStep(item);

          const { cmd, args, opts } = item;
          if (cmd === 'wait' || cmd === 'sleep') {
            const sec = Math.max(0.05, Math.min(30, parseFloat(args[0]) || 1));
            const startMs = performance.now();
            while (this.engine.hasActiveAnimations() && !signal.aborted) {
              await sleep(50);
            }
            const elapsed = performance.now() - startMs;
            const remMs = Math.max(350, sec * 1000 - elapsed);
            await sleep(remMs);
          } else if (cmd === 'text') {
            const text = args.join(' ');
            const scale = opts.scale ? parseFloat(opts.scale) : undefined;
            const wave = opts.wave || undefined;
            this.engine.setText(text, { scale, wave });
            if (this.onSyncUI) this.onSyncUI({ text });
          } else if (cmd === 'color' || cmd === 'colors') {
            const patch = {};
            if (args[0]) patch.onColor = args[0];
            if (args[1]) patch.offColor = args[1];
            if (args[2]) patch.frameColor = args[2];
            if (args[3]) patch.bgColor = args[3];
            this.engine.updateConfig(patch);
            if (this.onSyncUI) this.onSyncUI(patch);
          } else if (cmd === 'wave') {
            const wave = args[0] || 'top';
            this.engine.updateConfig({ wave });
            if (this.onSyncUI) this.onSyncUI({ wave });
          } else if (cmd === 'axis') {
            const axis = args[0] || 'horizontal';
            this.engine.updateConfig({ axis });
            if (this.onSyncUI) this.onSyncUI({ axis });
          } else if (cmd === 'shape') {
            const shape = args[0] || 'grid';
            this.engine.updateConfig({ shape });
            if (this.onSyncUI) this.onSyncUI({ shape });
          } else if (cmd === 'frame' || cmd === 'style') {
            const frame = args[0] || 'panel';
            this.engine.updateConfig({ frame });
            if (this.onSyncUI) this.onSyncUI({ frame });
          } else if (cmd === 'speed') {
            const speed = Math.max(0.25, Math.min(3.5, parseFloat(args[0]) || 1));
            this.engine.updateConfig({ speed });
            if (this.onSyncUI) this.onSyncUI({ speed });
          } else if (cmd === 'grid') {
            const cols = parseInt(args[0], 10);
            const rows = parseInt(args[1], 10);
            if (cols && rows) {
              this.engine.updateConfig({ cols, rows });
              if (this.onSyncUI) this.onSyncUI({ cols, rows });
            }
          } else if (cmd === 'size') {
            const width = parseInt(args[0], 10);
            const height = parseInt(args[1], 10);
            if (width && height) {
              this.engine.updateConfig({ width, height });
              if (this.onSyncUI) this.onSyncUI({ width, height });
            }
          } else if (cmd === 'clear') {
            this.engine.clear(opts.wave || null);
          } else if (cmd === 'fill') {
            this.engine.fill(opts.wave || null);
          } else if (cmd === 'invert') {
            this.engine.invert(opts.wave || null);
          } else if (cmd === 'dot') {
            const x = parseInt(args[0], 10);
            const y = parseInt(args[1], 10);
            const v = args[2] === undefined ? 1 : parseInt(args[2], 10);
            this.engine.setDot(x, y, v);
          } else if (cmd === 'rect') {
            const x = parseInt(args[0], 10) || 0;
            const y = parseInt(args[1], 10) || 0;
            const w = parseInt(args[2], 10) || 1;
            const h = parseInt(args[3], 10) || 1;
            const v = args[4] === undefined ? 1 : parseInt(args[4], 10);
            this.engine.drawRect(x, y, w, h, v);
          } else if (cmd === 'bitmap') {
            const dim = String(args[0] || '').split('x');
            const c = parseInt(dim[0], 10);
            const r = parseInt(dim[1], 10);
            const hex = args[1] || '';
            if (c > 0 && r > 0 && hex) {
              const mat = decodeMatrixHex(hex, c * r);
              this.engine.applySavedMatrix(mat, c, r, opts.wave || null);
            }
          } else if (cmd === 'colorgrid') {
            const dim = String(args[0] || '').split('x');
            const c = parseInt(dim[0], 10);
            const r = parseInt(dim[1], 10);
            const encoded = args[1] || '';
            if (c > 0 && r > 0 && encoded) {
              const { matrix, colors } = decodeColorGrid(encoded, c * r);
              this.engine.applySavedMatrix(matrix, c, r, opts.wave || null, colors);
            }
          } else if (cmd === 'loop') {
            loop = true;
          }
        }
      } while (loop && !signal.aborted);
    } catch (err) {
      if (err?.message !== 'ABORTED') {
        throw err;
      }
    } finally {
      this.running = false;
    }
  }
}

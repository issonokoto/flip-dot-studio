/**
 * Canvas + Web Audio video recorder with automatic MP4 / WebM format selection.
 */
export class FlipVideoRecorder {
  constructor(canvas, audioEngine = null) {
    this.canvas = canvas;
    this.audio = audioEngine;
    this.recorder = null;
    this.chunks = [];
    this.isRecording = false;
    this.startTime = 0;
    this.mimeType = '';
  }

  getSupportedFormats() {
    const candidates = [
      { id: 'mp4', label: 'MP4 (H.264)', ext: 'mp4', mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' },
      { id: 'mp4-basic', label: 'MP4', ext: 'mp4', mime: 'video/mp4' },
      { id: 'webm-vp9', label: 'WebM (VP9 高画質)', ext: 'webm', mime: 'video/webm;codecs=vp9,opus' },
      { id: 'webm-vp8', label: 'WebM (VP8 互換)', ext: 'webm', mime: 'video/webm;codecs=vp8,opus' },
      { id: 'webm', label: 'WebM', ext: 'webm', mime: 'video/webm' },
    ];
    if (typeof MediaRecorder === 'undefined') return [];
    const seen = new Set();
    return candidates.filter((c) => {
      if (!MediaRecorder.isTypeSupported(c.mime)) return false;
      if (seen.has(c.ext) && c.ext === 'mp4') return false;
      seen.add(c.ext);
      return true;
    });
  }

  pickFormat(preferred = 'auto') {
    const supported = this.getSupportedFormats();
    if (supported.length === 0) return null;
    if (preferred === 'mp4') {
      return supported.find((f) => f.ext === 'mp4') || supported[0];
    }
    if (preferred === 'webm') {
      return supported.find((f) => f.ext === 'webm') || supported[0];
    }
    // Prefer MP4 if natively supported, otherwise VP9 WebM
    return supported.find((f) => f.ext === 'mp4') || supported[0];
  }

  start({ fps = 60, includeAudio = true, preferredFormat = 'auto', bitrate = 8_000_000 } = {}) {
    if (this.isRecording) return false;
    if (typeof MediaRecorder === 'undefined' || !this.canvas.captureStream) {
      throw new Error('このブラウザは Canvas 動画録画（MediaRecorder）に対応していません。');
    }

    const fmt = this.pickFormat(preferredFormat);
    if (!fmt) {
      throw new Error('利用可能な動画コーデックが見つかりません。');
    }

    const videoStream = this.canvas.captureStream(fps);
    const tracks = [...videoStream.getVideoTracks()];

    if (includeAudio && this.audio) {
      const audioTrack = this.audio.getAudioStreamTrack();
      if (audioTrack) tracks.push(audioTrack);
    }

    const combined = new MediaStream(tracks);
    this.chunks = [];
    this.mimeType = fmt.mime;
    this.fileExt = fmt.ext;

    this.recorder = new MediaRecorder(combined, {
      mimeType: fmt.mime,
      videoBitsPerSecond: bitrate,
    });

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.isRecording = true;
    this.startTime = performance.now();
    this.recorder.start(100);
    return fmt;
  }

  stop(filenamePrefix = 'flipdot') {
    return new Promise((resolve, reject) => {
      if (!this.isRecording || !this.recorder) {
        resolve(null);
        return;
      }
      this.recorder.onstop = () => {
        this.isRecording = false;
        const blob = new Blob(this.chunks, { type: this.mimeType || 'video/webm' });
        const ext = this.fileExt || 'webm';
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const filename = `${filenamePrefix}-${stamp}.${ext}`;
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);

        resolve({ blob, filename, size: blob.size, ext });
      };
      this.recorder.onerror = (e) => {
        this.isRecording = false;
        reject(e);
      };
      this.recorder.stop();
    });
  }
}

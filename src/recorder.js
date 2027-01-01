// Nimmt im Originalformat des Browsers auf (Safari: MP4/AAC, Chrome/Firefox: WebM/Opus).
// Der Mikrofon-Stream bleibt zwischen Aufnahmen offen (open/release/close) und liefert einen Pegel.
const TYPES = [
  ['audio/mp4', 'm4a'],
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/webm', 'webm'],
  ['audio/ogg;codecs=opus', 'ogg']
];

const setSession = type => {
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* nicht unterstützt */ }
};

export class Recorder {
  constructor() {
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.buf = null;
    this.rec = null;
    this.chunks = [];
    this.ext = 'webm';
    this.t0 = 0;
    this.idle = null;
  }

  async open() {
    clearTimeout(this.idle);
    if (this.stream && this.stream.active) return;
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error('Mikrofon nicht verfügbar (HTTPS erforderlich)');
    setSession('play-and-record');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      setSession('playback');
      throw e;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.ctx.createMediaStreamSource(this.stream).connect(this.analyser);
    this.buf = new Uint8Array(this.analyser.fftSize);
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  async start() {
    await this.open();
    const t = window.MediaRecorder
      ? TYPES.find(([m]) => MediaRecorder.isTypeSupported(m))
      : null;
    this.ext = t ? t[1] : 'webm';
    this.rec = new MediaRecorder(this.stream, t ? { mimeType: t[0] } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.start();
    this.t0 = performance.now();
  }

  // Pegel 0..1 (Spitzenwert der letzten Abtastung).
  level() {
    if (!this.analyser) return 0;
    this.analyser.getByteTimeDomainData(this.buf);
    let peak = 0;
    for (const v of this.buf) peak = Math.max(peak, Math.abs(v - 128));
    return peak / 128;
  }

  elapsed() {
    return (performance.now() - this.t0) / 1000;
  }

  stop() {
    return new Promise(resolve => {
      this.rec.onstop = () => {
        const type = this.rec.mimeType || 'audio/webm';
        resolve({ blob: new Blob(this.chunks, { type }), ext: this.ext });
      };
      this.rec.stop();
    });
  }

  // Schließt das Mikrofon nach ms Millisekunden ohne neue Aufnahme.
  release(ms) {
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.close(), ms);
  }

  close() {
    clearTimeout(this.idle);
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    if (this.ctx) this.ctx.close().catch(() => {});
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    setSession('playback');
  }
}

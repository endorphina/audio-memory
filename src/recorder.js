// Nimmt im Originalformat des Browsers auf (Safari: MP4/AAC, Chrome/Firefox: WebM/Opus).
const TYPES = [
  ['audio/mp4', 'm4a'],
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/webm', 'webm'],
  ['audio/ogg;codecs=opus', 'ogg']
];

export class Recorder {
  async start() {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error('Mikrofon nicht verfügbar (HTTPS erforderlich)');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const t = window.MediaRecorder
      ? TYPES.find(([m]) => MediaRecorder.isTypeSupported(m))
      : null;
    this.ext = t ? t[1] : 'webm';
    this.rec = new MediaRecorder(this.stream, t ? { mimeType: t[0] } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.start();
  }

  stop() {
    return new Promise(resolve => {
      this.rec.onstop = () => {
        this.stream.getTracks().forEach(t => t.stop());
        const type = this.rec.mimeType || 'audio/webm';
        resolve({ blob: new Blob(this.chunks, { type }), ext: this.ext });
      };
      this.rec.stop();
    });
  }
}

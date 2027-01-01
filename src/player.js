import { getAudio } from './db.js';

const decode = (ctx, ab) => new Promise((resolve, reject) => {
  const r = ctx.decodeAudioData(ab, resolve, reject);
  if (r && r.catch) r.catch(reject);
});

export class Player {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.src = null;
  }

  // Muss synchron im Klick-Handler aufgerufen werden (iOS-Autoplay-Sperre).
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
    const s = this.ctx.createBufferSource();
    s.buffer = this.ctx.createBuffer(1, 1, 22050);
    s.connect(this.ctx.destination);
    s.start(0);
  }

  // Dekodiert alle Audios vorab, damit die Wiedergabe ohne Verzögerung startet.
  async loadSet(set) {
    this.buffers.clear();
    const names = new Set();
    for (const p of set.pairs)
      for (const k of ['audio', 'audioA', 'audioB']) if (p[k]) names.add(p[k]);
    const failed = [];
    await Promise.all([...names].map(async n => {
      try {
        const blob = await getAudio(set.id, n);
        this.buffers.set(n, await decode(this.ctx, await blob.arrayBuffer()));
      } catch (e) {
        failed.push(n);
      }
    }));
    return failed;
  }

  play(name) {
    const buf = this.buffers.get(name);
    if (!buf) return false;
    this.stop();
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.connect(this.ctx.destination);
    s.start(0);
    this.src = s;
    return true;
  }

  stop() {
    try { this.src?.stop(); } catch (e) { /* bereits beendet */ }
    this.src = null;
  }
}

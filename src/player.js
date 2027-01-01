import { getAudio } from './db.js';

// iOS/Safari (ab 16.4): Audio als Medienwiedergabe einstufen, damit der Stummschalter keinen Einfluss hat.
try {
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
} catch (e) { /* nicht unterstützt */ }

const decode = (ctx, ab) => new Promise((resolve, reject) => {
  const r = ctx.decodeAudioData(ab, resolve, reject);
  if (r && r.catch) r.catch(reject);
});

// Fallback für ältere iOS-Versionen ohne audioSession: ein stummes, geloopt abgespieltes
// Audio-Element sorgt dafür, dass iOS die Seite wie einen Mediaplayer behandelt.
function silentWavUrl() {
  const buf = new ArrayBuffer(46);
  const v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 38, true); w(8, 'WAVE');
  w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, 2, true); v.setUint16(44, 0, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

export class Player {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.src = null;
    this.keepAlive = null;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.resume();
    });
  }

  get state() {
    return this.ctx ? this.ctx.state : 'none';
  }

  resume() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.keepAlive && this.keepAlive.paused) this.keepAlive.play().catch(() => {});
  }

  // Muss synchron im Klick-Handler aufgerufen werden (iOS-Autoplay-Sperre).
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.ctx.onstatechange = () => this.resume();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    const s = this.ctx.createBufferSource();
    s.buffer = this.ctx.createBuffer(1, 1, 22050);
    s.connect(this.ctx.destination);
    s.start(0);
    if (!navigator.audioSession) {
      if (!this.keepAlive) {
        this.keepAlive = new Audio(silentWavUrl());
        this.keepAlive.loop = true;
        this.keepAlive.setAttribute('playsinline', '');
      }
      this.keepAlive.play().catch(() => {});
    }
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
    this.resume();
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

import { Recorder } from './recorder.js';
import { getSet, getAudio, saveSetFiles } from './db.js';
import { MAX_PAIRS, audioKeyFor, textFor, pairIsSame } from './model.js';
import { assignAudio, removeAudio, audioName } from './cards.js';
import { setText, setSharedText } from './texts.js';
import { setStatus } from './status.js';
import { initDropImport } from './dropimport.js';

const $ = id => document.getElementById(id);
const pad3 = n => String(n).padStart(3, '0');
const MAX_SEC = 30;
const IDLE_MS = 120000;

// Karten-Editor: Übersichtsraster, Aufnahme, Anhören/Löschen, Text und Drop-Import.
export function initEditor({ onSaved, open }) {
  const rec = new Recorder();
  const listen = new Audio();
  let sel = { nr: 1, side: 'A' };
  let take = null;
  let takeUrl = null;
  let listenUrl = null;
  let recording = false;
  let raf = 0;
  let hasAudio = false;
  let uiState = 'idle';
  const status = t => setStatus(t);
  const currentSet = () => getSet($('sets').value);
  const nextCard = same => {
    if (!same && sel.side === 'A') return { nr: sel.nr, side: 'B' };
    if (sel.nr < MAX_PAIRS) return { nr: sel.nr + 1, side: 'A' };
    return sel;
  };

  function buildGrid() {
    const g = $('grid');
    for (let nr = 1; nr <= MAX_PAIRS; nr++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      const num = document.createElement('span');
      num.textContent = String(nr).padStart(2, '0');
      cell.append(num);
      for (const side of ['A', 'B']) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.dataset.nr = nr;
        b.dataset.side = side;
        b.textContent = side;
        cell.append(b);
      }
      g.append(cell);
    }
    g.addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (b) select(Number(b.dataset.nr), b.dataset.side);
    });
  }

  function setUi(state) {
    uiState = state;
    $('recBtn').textContent = state === 'recording' ? 'Aufnahme stoppen' : 'Aufnahme starten';
    $('recBtn').hidden = state === 'review';
    $('recPreview').hidden = state !== 'review';
    $('recSave').hidden = state !== 'review';
    $('recDiscard').hidden = state !== 'review';
    $('playBtn').disabled = state !== 'idle' || !hasAudio;
    $('delBtn').disabled = state !== 'idle' || !hasAudio;
    if (state !== 'recording') {
      $('meterBar').style.width = '0';
      $('recTime').textContent = '';
    }
  }

  function updateHint() {
    $('txtInput').placeholder = $('edSame').checked
      ? 'Text für beide Karten (A und B)'
      : 'Text der Karte (leer lassen zum Löschen)';
  }

  async function refresh() {
    const set = await currentSet();
    const p = set ? set.pairs.find(x => x.nr === sel.nr) : null;
    for (const b of $('grid').querySelectorAll('.chip')) {
      const nr = Number(b.dataset.nr);
      const side = b.dataset.side;
      b.classList.toggle('audio', !!set && !!audioKeyFor(set, nr, side));
      b.classList.toggle('text', !!set && !!textFor(set, nr, side));
      b.classList.toggle('sel', nr === sel.nr && side === sel.side);
    }
    if (p && (p.audio || p.audioA || p.audioB)) $('edSame').checked = pairIsSame(set, p);
    hasAudio = !!set && !!audioKeyFor(set, sel.nr, sel.side);
    $('edTitle').textContent = `Karte ${pad3(sel.nr)}:${sel.side}`;
    $('editSet').textContent = set ? set.name : '';
    $('txtInput').value = set ? textFor(set, sel.nr, sel.side) : '';
    $('recBtn').disabled = !set;
    $('txtSave').disabled = !set;
    updateHint();
    setUi(uiState);
  }

  function discardTake() {
    if (takeUrl) URL.revokeObjectURL(takeUrl);
    takeUrl = null;
    take = null;
    $('recPreview').removeAttribute('src');
    setUi('idle');
  }

  async function select(nr, side) {
    if (recording) {
      status('Erst die Aufnahme beenden');
      return;
    }
    discardTake();
    listen.pause();
    sel = { nr, side };
    await refresh();
  }

  function tick() {
    if (!recording) return;
    const s = rec.elapsed();
    $('meterBar').style.width = `${Math.min(100, rec.level() * 140)}%`;
    $('recTime').textContent = `${s.toFixed(1)} s`;
    if (s >= MAX_SEC) {
      finishRecording();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  async function finishRecording() {
    if (!recording) return;
    recording = false;
    cancelAnimationFrame(raf);
    take = await rec.stop();
    rec.release(IDLE_MS);
    takeUrl = URL.createObjectURL(take.blob);
    $('recPreview').src = takeUrl;
    setUi('review');
    status('Anhören, dann speichern oder verwerfen');
    $('recPreview').play().catch(() => {});
  }

  async function abortRecording() {
    if (recording) {
      recording = false;
      cancelAnimationFrame(raf);
      await rec.stop();
    }
    discardTake();
  }

  $('recBtn').addEventListener('click', async () => {
    if (!recording) {
      try {
        await rec.start();
      } catch (e) {
        status(`Mikrofon-Fehler: ${e.message}`);
        return;
      }
      recording = true;
      setUi('recording');
      status('Aufnahme läuft ...');
      tick();
      return;
    }
    await finishRecording();
  });

  $('recDiscard').addEventListener('click', () => {
    discardTake();
    status('');
  });

  $('recSave').addEventListener('click', async () => {
    const set = await currentSet();
    if (!set || !take) return;
    const same = $('edSame').checked;
    const { nr, side } = sel;
    const name = audioName(nr, same, side, take.ext);
    const stale = assignAudio(set, nr, same, side, name, m => confirm(m));
    if (stale === null) return;
    try {
      await saveSetFiles(set, new Map([[name, take.blob]]), stale);
    } catch (e) {
      status(`Speichern fehlgeschlagen: ${e.message}`);
      return;
    }
    discardTake();
    status(`Gespeichert: ${name}`);
    sel = nextCard(same);
    await onSaved(set, true);
    await refresh();
  });

  $('playBtn').addEventListener('click', async () => {
    const set = await currentSet();
    const name = set ? audioKeyFor(set, sel.nr, sel.side) : null;
    if (!name) return;
    const blob = await getAudio(set.id, name);
    if (!blob) {
      status('Audiodatei fehlt');
      return;
    }
    if (listenUrl) URL.revokeObjectURL(listenUrl);
    listenUrl = URL.createObjectURL(blob);
    listen.src = listenUrl;
    listen.play().catch(e => status(`Wiedergabe fehlgeschlagen: ${e.message}`));
  });

  $('delBtn').addEventListener('click', async () => {
    const set = await currentSet();
    if (!set) return;
    const p = set.pairs.find(x => x.nr === sel.nr);
    const shared = p && pairIsSame(set, p);
    const msg = shared
      ? 'Das gemeinsame Audio von A und B löschen?'
      : `Audio der Karte ${pad3(sel.nr)}:${sel.side} löschen?`;
    if (!confirm(msg)) return;
    const names = removeAudio(set, sel.nr, sel.side);
    await saveSetFiles(set, new Map(), names);
    status('Audio gelöscht');
    await onSaved(set, true);
    await refresh();
  });

  $('txtSave').addEventListener('click', async () => {
    const set = await currentSet();
    if (!set) return;
    const same = $('edSame').checked;
    const text = $('txtInput').value.trim();
    const changed = same
      ? setSharedText(set, sel.nr, text)
      : setText(set, sel.nr, sel.side, text);
    if (!changed) {
      status('Nichts zu speichern');
      return;
    }
    await saveSetFiles(set);
    if (!text) status('Text gelöscht');
    else status(same ? `Text gespeichert: ${pad3(sel.nr)} (A und B)` : `Text gespeichert: ${pad3(sel.nr)}:${sel.side}`);
    await onSaved(set, false);
    await refresh();
  });

  $('edSame').addEventListener('change', updateHint);

  $('nextBtn').addEventListener('click', () => {
    const n = nextCard($('edSame').checked);
    select(n.nr, n.side);
  });

  $('sets').addEventListener('change', async () => {
    await abortRecording();
    await refresh();
  });

  buildGrid();
  initDropImport({
    open,
    onSaved: async set => {
      await onSaved(set, true);
      await refresh();
    }
  });
  setUi('idle');
  return {
    refresh,
    leave: async () => {
      await abortRecording();
      rec.close();
    }
  };
}

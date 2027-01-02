import QrScanner from 'qr-scanner';
import { parseCode, audioKeyFor, textFor } from './model.js';
import { listSets, getSet, deleteSet, saveSet } from './db.js';
import { importZip } from './importer.js';
import { exportSet } from './exporter.js';
import { Player } from './player.js';
import { initEditor } from './recording.js';
import { initUi } from './ui.js';
import { setStatus } from './status.js';

const $ = id => document.getElementById(id);
const player = new Player();
const newId = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0');
const CAMERA_KEY = 'audio-memory.camera';
let scanner = null;
let active = null;
let editor = null;
let last = { text: '', t: 0 };
let clearTimer = null;
let facing = 'environment';
try { if (localStorage.getItem(CAMERA_KEY) === 'user') facing = 'user'; } catch (e) { /* kein Speicher */ }

function updateFlipLabel() {
  $('flip').textContent = facing === 'user' ? 'Kamera: Front' : 'Kamera: Rück';
}

function show(ok, text) {
  const f = $('feedback');
  f.textContent = ok ? '\u2714' : '\u2716';
  f.style.color = ok ? 'green' : 'red';
  $('status').textContent = text || '';
  clearTimeout(clearTimer);
  clearTimer = setTimeout(() => { f.textContent = ''; }, 1500);
}

async function refreshSets(selectId) {
  const sets = await listSets();
  const sel = $('sets');
  sel.replaceChildren(...sets.map(s =>
    new Option(`${s.name} (${s.pairs.length} Paare, ${s.mode})`, s.id)));
  if (selectId) sel.value = selectId;
  $('start').disabled = sets.length === 0;
  $('delete').disabled = sets.length === 0;
  $('export').disabled = sets.length === 0;
  if (editor) await editor.refresh();
}

// Macht ein Set zum aktiven Set (Audios vorladen). Gibt false zurück, wenn es nicht existiert.
async function activateSet(id) {
  const set = await getSet(id);
  if (!set) return false;
  active = set;
  $('cardText').textContent = '';
  $('status').textContent = 'Lade Audios ...';
  const failed = await player.loadSet(set);
  $('status').textContent = failed.length
    ? `Nicht dekodierbar: ${failed.join(', ')}`
    : `Bereit: ${set.name} (Audio: ${player.state})`;
  return true;
}

function stopScanner() {
  if (scanner) scanner.stop();
  scanner = null;
  $('cardText').textContent = '';
  $('start').textContent = 'Scannen starten';
}

async function selectSet(id) {
  await refreshSets(id);
  if (scanner) await activateSet(id);
}

function onScan(result) {
  const now = Date.now();
  if (result.data === last.text && now - last.t < 1000) return;
  last = { text: result.data, t: now };
  const card = parseCode(result.data);
  if (!card || !active) {
    $('cardText').textContent = '';
    show(false, 'Unbekannte Karte');
    return;
  }
  const label = `${card.pair}${card.side}`;
  const name = audioKeyFor(active, card.pair, card.side);
  const played = !!name && player.play(name);
  const text = textFor(active, card.pair, card.side);
  $('cardText').textContent = text;
  if (played) show(true, `Karte ${label}`);
  else if (text) show(true, `Karte ${label} (nur Text)`);
  else show(false, `Kein Audio für ${label}`);
}

$('sets').addEventListener('change', async () => {
  if (scanner) await activateSet($('sets').value);
});

$('flip').addEventListener('click', async () => {
  facing = facing === 'user' ? 'environment' : 'user';
  try { localStorage.setItem(CAMERA_KEY, facing); } catch (e) { /* kein Speicher */ }
  updateFlipLabel();
  if (!scanner) return;
  try {
    await scanner.setCamera(facing);
  } catch (err) {
    $('status').textContent = `Kamera-Wechsel fehlgeschlagen: ${err.message || err}`;
  }
});

$('import').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const set = await importZip(file);
    await selectSet(set.id);
    setStatus(`Importiert: ${set.name}`);
  } catch (err) {
    setStatus(`Import fehlgeschlagen: ${err.message}`);
  }
  e.target.value = '';
});

$('export').addEventListener('click', async () => {
  try {
    const r = await exportSet($('sets').value);
    setStatus(r.cancelled
      ? 'Export abgebrochen'
      : `Exportiert: ${r.filename} (${r.count} Audios)`);
  } catch (err) {
    setStatus(`Export fehlgeschlagen: ${err.message}`);
  }
});

$('newSet').addEventListener('click', async () => {
  const name = prompt('Name des neuen Sets:');
  if (!name || !name.trim()) return;
  const set = { id: newId(), name: name.trim(), mode: 'pair', pairs: [] };
  await saveSet(set, new Map());
  await selectSet(set.id);
  ui.showView('edit');
});

$('delete').addEventListener('click', async () => {
  const id = $('sets').value;
  if (id && confirm('Set wirklich löschen?')) {
    await deleteSet(id);
    await refreshSets();
    if (scanner) {
      const next = $('sets').value;
      if (next) await activateSet(next);
      else { stopScanner(); active = null; }
    }
  }
});

$('start').addEventListener('click', async () => {
  if (scanner) {
    stopScanner();
    return;
  }
  player.unlock();
  if (!(await activateSet($('sets').value))) return;
  scanner = new QrScanner($('cam'), onScan, {
    preferredCamera: facing,
    maxScansPerSecond: 15,
    returnDetailedScanResult: true
  });
  await scanner.start();
  $('start').textContent = 'Scannen beenden';
});

const ui = initUi({
  onView: v => {
    if (v === 'edit') stopScanner();
    if (!editor) return;
    if (v === 'edit') editor.refresh(); else editor.leave();
  }
});

editor = initEditor({
  open: () => ui.showView('edit'),
  onSaved: async (set, audioChanged) => {
    await refreshSets(set.id);
    if (scanner && active && active.id === set.id) {
      active = set;
      if (audioChanged) await player.loadSet(active);
    }
  }
});

updateFlipLabel();
refreshSets();
if ('storage' in navigator && navigator.storage.persist) navigator.storage.persist();

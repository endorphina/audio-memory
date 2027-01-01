import QrScanner from 'qr-scanner';
import { parseCode, audioKeyFor } from './model.js';
import { listSets, getSet, deleteSet, saveSet } from './db.js';
import { importZip } from './importer.js';
import { exportSet } from './exporter.js';
import { Player } from './player.js';
import { initRecording } from './recording.js';

const $ = id => document.getElementById(id);
const player = new Player();
const newId = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0');
let scanner = null;
let active = null;
let last = { text: '', t: 0 };
let clearTimer = null;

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
  $('recBtn').disabled = sets.length === 0;
}

function onScan(result) {
  const now = Date.now();
  if (result.data === last.text && now - last.t < 1000) return;
  last = { text: result.data, t: now };
  const card = parseCode(result.data);
  if (!card || !active) {
    show(false, 'Unbekannte Karte');
    return;
  }
  const name = audioKeyFor(active, card.pair, card.side);
  const ok = !!name && player.play(name);
  show(ok, ok ? `Karte ${card.pair}${card.side}` : `Kein Audio für ${card.pair}${card.side}`);
}

$('import').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const set = await importZip(file);
    await refreshSets(set.id);
    $('status').textContent = `Importiert: ${set.name}`;
  } catch (err) {
    $('status').textContent = `Import fehlgeschlagen: ${err.message}`;
  }
  e.target.value = '';
});

$('export').addEventListener('click', async () => {
  try {
    const r = await exportSet($('sets').value);
    $('status').textContent = r.cancelled
      ? 'Export abgebrochen'
      : `Exportiert: ${r.filename} (${r.count} Audios)`;
  } catch (err) {
    $('status').textContent = `Export fehlgeschlagen: ${err.message}`;
  }
});

$('newSet').addEventListener('click', async () => {
  const name = prompt('Name des neuen Sets:');
  if (!name || !name.trim()) return;
  const set = { id: newId(), name: name.trim(), mode: 'pair', pairs: [] };
  await saveSet(set, new Map());
  await refreshSets(set.id);
});

$('delete').addEventListener('click', async () => {
  const id = $('sets').value;
  if (id && confirm('Set wirklich löschen?')) {
    await deleteSet(id);
    await refreshSets();
  }
});

$('start').addEventListener('click', async () => {
  if (scanner) {
    scanner.stop();
    scanner = null;
    $('start').textContent = 'Scannen starten';
    return;
  }
  player.unlock();
  active = await getSet($('sets').value);
  if (!active) return;
  $('status').textContent = 'Lade Audios ...';
  const failed = await player.loadSet(active);
  $('status').textContent = failed.length ? `Nicht dekodierbar: ${failed.join(', ')}` : 'Bereit';
  scanner = new QrScanner($('cam'), onScan, {
    preferredCamera: 'environment',
    maxScansPerSecond: 15,
    returnDetailedScanResult: true
  });
  await scanner.start();
  $('start').textContent = 'Scannen beenden';
});

initRecording({
  onSaved: async set => {
    await refreshSets(set.id);
    if (scanner && active && active.id === set.id) {
      active = set;
      await player.loadSet(active);
    }
  }
});

refreshSets();
if ('storage' in navigator && navigator.storage.persist) navigator.storage.persist();

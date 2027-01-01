import QrScanner from 'qr-scanner';
import { parseCode, audioKeyFor } from './model.js';
import { listSets, getSet, deleteSet } from './db.js';
import { importZip } from './importer.js';
import { Player } from './player.js';

const $ = id => document.getElementById(id);
const player = new Player();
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
}

function onScan(result) {
  const now = Date.now();
  if (result.data === last.text && now - last.t < 1000) return;
  last = { text: result.data, t: now };
  const card = parseCode(result.data);
  if (!card || !active || card.setId !== active.id) {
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

refreshSets();
if ('storage' in navigator && navigator.storage.persist) navigator.storage.persist();

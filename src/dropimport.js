import { getSet, saveSetFiles } from './db.js';
import { MAX_PAIRS, audioKeyFor } from './model.js';
import { assignAudio, audioName } from './cards.js';
import { setStatus } from './status.js';

const $ = id => document.getElementById(id);
const MIME = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac',
  wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm'
};
const NAME = /^(\d{1,3})([AB])?\.[a-z0-9]+$/i;
const extOf = n => n.split('.').pop().toLowerCase();
const SIDES = [['A', 'Karte A'], ['B', 'Karte B'], ['S', 'A und B'], ['X', 'überspringen']];
let ctx = null;

async function decodable(file) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = ctx || new AC();
    const ab = await file.arrayBuffer();
    await new Promise((res, rej) => {
      const r = ctx.decodeAudioData(ab, res, rej);
      if (r && r.catch) r.catch(rej);
    });
    return true;
  } catch (e) {
    return false;
  }
}

function* freeSlots(set, used) {
  for (let nr = 1; nr <= MAX_PAIRS; nr++)
    for (const side of ['A', 'B'])
      if (!audioKeyFor(set, nr, side) && !used.has(`${nr}${side}`)) yield { nr, side };
}

export function initDropImport({ onSaved, open }) {
  let items = [];
  const status = t => setStatus(t);

  function render(set) {
    const rows = $('dropRows');
    rows.replaceChildren();
    for (const it of items) {
      const row = document.createElement('div');
      row.className = 'dropRow';
      const name = document.createElement('div');
      name.className = 'dropName';
      name.textContent = it.file.name;
      const nr = document.createElement('select');
      for (let i = 1; i <= MAX_PAIRS; i++) nr.append(new Option(`Paar ${i}`, i));
      nr.value = it.nr;
      nr.addEventListener('change', () => { it.nr = Number(nr.value); render(set); });
      const side = document.createElement('select');
      for (const [v, l] of SIDES) side.append(new Option(l, v));
      side.value = it.side;
      side.addEventListener('change', () => { it.side = side.value; render(set); });
      const info = document.createElement('div');
      info.className = 'dropInfo';
      if (it.error) info.textContent = it.error;
      else if (it.side === 'X') info.textContent = 'wird übersprungen';
      else info.textContent = audioKeyFor(set, it.nr, it.side === 'S' ? 'A' : it.side)
        ? 'ersetzt vorhandenes Audio' : 'neu';
      row.append(name, nr, side, info);
      rows.append(row);
    }
    $('dropList').hidden = items.length === 0;
  }

  async function prepare(files) {
    const set = await getSet($('sets').value);
    if (!set) {
      status('Erst ein Set anlegen oder importieren');
      return;
    }
    const valid = files.filter(f => MIME[extOf(f.name)]);
    const skipped = files.length - valid.length;
    valid.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const used = new Set();
    const list = [];
    for (const f of valid) {
      const m = NAME.exec(f.name);
      const nr = m ? Number(m[1]) : 0;
      if (m && nr >= 1 && nr <= MAX_PAIRS) {
        const side = (m[2] ?? 'S').toUpperCase();
        list.push({ file: f, nr, side });
        if (side === 'S') { used.add(`${nr}A`); used.add(`${nr}B`); } else used.add(`${nr}${side}`);
      } else {
        list.push({ file: f, nr: 1, side: 'A', auto: true });
      }
    }
    const slots = freeSlots(set, used);
    for (const it of list) {
      if (!it.auto) continue;
      const n = slots.next();
      if (n.done) { it.side = 'X'; continue; }
      it.nr = n.value.nr;
      it.side = n.value.side;
      used.add(`${it.nr}${it.side}`);
    }
    for (const it of list) {
      if (!(await decodable(it.file))) {
        it.side = 'X';
        it.error = 'nicht dekodierbar, wird übersprungen';
      }
    }
    items = list;
    render(set);
    status(skipped ? `${skipped} Datei(en) ohne unterstütztes Audioformat ignoriert` : `${list.length} Datei(en) bereit zum Import`);
  }

  $('dropCancel').addEventListener('click', () => {
    items = [];
    $('dropList').hidden = true;
    status('');
  });

  $('dropGo').addEventListener('click', async () => {
    const set = await getSet($('sets').value);
    if (!set) return;
    const files = new Map();
    const stale = [];
    let count = 0;
    for (const it of items) {
      if (it.side === 'X') continue;
      const same = it.side === 'S';
      const side = same ? 'A' : it.side;
      const ext = extOf(it.file.name);
      const name = audioName(it.nr, same, side, ext);
      const s = assignAudio(set, it.nr, same, side, name, m => confirm(`Paar ${it.nr}: ${m}`));
      if (s === null) continue;
      for (const n of s) files.delete(n);
      files.set(name, new Blob([it.file], { type: MIME[ext] }));
      stale.push(...s);
      count++;
    }
    if (!count) {
      status('Nichts importiert');
      return;
    }
    try {
      await saveSetFiles(set, files, stale);
    } catch (e) {
      status(`Import fehlgeschlagen: ${e.message}`);
      return;
    }
    items = [];
    $('dropList').hidden = true;
    status(`${count} Audio(s) importiert`);
    await onSaved(set);
  });

  $('dropFiles').addEventListener('change', async e => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (files.length) {
      open();
      await prepare(files);
    }
  });

  let depth = 0;
  const hasFiles = e => Array.from(e.dataTransfer?.types ?? []).includes('Files');
  window.addEventListener('dragenter', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth++;
    document.body.classList.add('dragging');
  });
  window.addEventListener('dragleave', e => {
    if (!hasFiles(e)) return;
    depth = Math.max(0, depth - 1);
    if (!depth) document.body.classList.remove('dragging');
  });
  window.addEventListener('dragover', e => {
    if (hasFiles(e)) e.preventDefault();
  });
  window.addEventListener('drop', async e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    document.body.classList.remove('dragging');
    const files = Array.from(e.dataTransfer.items)
      .filter(i => i.kind === 'file')
      .map(i => i.getAsFile())
      .filter(Boolean);
    open();
    await prepare(files);
  });
}

import { getSet, saveSet } from './db.js';
import { MAX_PAIRS, textFor } from './model.js';

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(3, '0');
const FIELDS = ['audio', 'audioA', 'audioB', 'text', 'textA', 'textB'];

export function initTexts({ onSaved }) {
  const status = t => { $('status').textContent = t; };

  async function load() {
    const set = await getSet($('sets').value);
    const nr = parseInt($('txtNr').value, 10);
    $('txtInput').value = set && nr >= 1 ? textFor(set, nr, $('txtSide').value) : '';
  }

  $('txtNr').addEventListener('change', load);
  $('txtSide').addEventListener('change', load);
  $('sets').addEventListener('change', load);
  $('txt').addEventListener('toggle', load);

  $('txtSave').addEventListener('click', async () => {
    const set = await getSet($('sets').value);
    if (!set) {
      status('Kein Set ausgewählt');
      return;
    }
    const nr = parseInt($('txtNr').value, 10);
    if (!(nr >= 1 && nr <= MAX_PAIRS)) {
      status(`Paar muss 1 bis ${MAX_PAIRS} sein`);
      return;
    }
    const side = $('txtSide').value;
    const field = side === 'A' ? 'textA' : 'textB';
    const other = side === 'A' ? 'textB' : 'textA';
    const text = $('txtInput').value.trim();

    let p = set.pairs.find(x => x.nr === nr);
    if (!p) {
      if (!text) {
        status('Nichts zu speichern');
        return;
      }
      p = { nr, mode: set.mode };
      set.pairs.push(p);
      set.pairs.sort((a, b) => a.nr - b.nr);
    }
    if (p.text !== undefined) {
      if (p[other] === undefined) p[other] = p.text;
      delete p.text;
    }
    if (text) p[field] = text; else delete p[field];
    if (!FIELDS.some(k => p[k])) set.pairs = set.pairs.filter(x => x !== p);

    await saveSet(set, new Map());
    status(text ? `Text gespeichert: ${pad(nr)}:${side}` : `Text gelöscht: ${pad(nr)}:${side}`);

    if (side === 'A') {
      $('txtSide').value = 'B';
    } else if (nr < MAX_PAIRS) {
      $('txtNr').value = nr + 1;
      $('txtSide').value = 'A';
    }
    await load();
    onSaved(set);
  });
}

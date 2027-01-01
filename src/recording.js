import { Recorder } from './recorder.js';
import { getSet, saveRecording } from './db.js';
import { MAX_PAIRS } from './model.js';

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');

export function initRecording({ onSaved }) {
  const rec = new Recorder();
  let take = null;
  let url = null;
  let recording = false;
  const status = t => { $('status').textContent = t; };

  function setUi(state) {
    $('recBtn').textContent = state === 'recording' ? 'Aufnahme stoppen' : 'Aufnahme starten';
    $('recBtn').hidden = state === 'review';
    $('recPreview').hidden = state !== 'review';
    $('recSave').hidden = state !== 'review';
    $('recDiscard').hidden = state !== 'review';
  }

  function discard() {
    if (url) URL.revokeObjectURL(url);
    url = null;
    take = null;
    $('recPreview').removeAttribute('src');
    setUi('idle');
  }

  $('recBtn').addEventListener('click', async () => {
    if (!recording) {
      try {
        await rec.start();
        recording = true;
        setUi('recording');
        status('Aufnahme läuft ...');
      } catch (e) {
        status(`Mikrofon-Fehler: ${e.message}`);
      }
      return;
    }
    recording = false;
    take = await rec.stop();
    url = URL.createObjectURL(take.blob);
    $('recPreview').src = url;
    setUi('review');
    status('Anhören, dann speichern oder verwerfen');
  });

  $('recDiscard').addEventListener('click', () => {
    discard();
    status('');
  });

  $('recSave').addEventListener('click', async () => {
    const set = await getSet($('sets').value);
    if (!set || !take) return;
    const nr = parseInt($('recNr').value, 10);
    if (!(nr >= 1 && nr <= MAX_PAIRS)) {
      status(`Paar muss 1 bis ${MAX_PAIRS} sein`);
      return;
    }
    const side = $('recSide').value;
    const same = side === 'S';
    const field = same ? 'audio' : (side === 'A' ? 'audioA' : 'audioB');
    const name = same ? `${pad(nr)}.${take.ext}` : `${pad(nr)}${side}.${take.ext}`;
    const mode = same ? 'same' : 'pair';

    let p = set.pairs.find(x => x.nr === nr);
    const stale = [];
    if (p) {
      const current = p.mode ?? set.mode;
      const other = mode === 'same' ? [p.audioA, p.audioB] : [p.audio];
      if (current !== mode && other.some(Boolean)) {
        if (!confirm('Dieses Paar wechselt den Modus. Vorhandene Aufnahmen des Paars werden gelöscht. Fortfahren?')) return;
        stale.push(...other);
        if (mode === 'same') { delete p.audioA; delete p.audioB; } else { delete p.audio; }
      }
      stale.push(p[field]);
    } else {
      p = { nr };
      set.pairs.push(p);
      set.pairs.sort((a, b) => a.nr - b.nr);
    }
    p.mode = mode;
    p[field] = name;
    try {
      await saveRecording(set, name, take.blob, stale.filter(n => n && n !== name));
    } catch (e) {
      status(`Speichern fehlgeschlagen: ${e.message}`);
      return;
    }
    discard();
    status(`Gespeichert: ${name}`);
    if (side === 'A') {
      $('recSide').value = 'B';
    } else if (nr < MAX_PAIRS) {
      $('recNr').value = nr + 1;
      $('recSide').value = same ? 'S' : 'A';
    }
    onSaved(set);
  });

  setUi('idle');
}

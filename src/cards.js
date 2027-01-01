import { dropIfEmpty, pairIsSame } from './model.js';

const pad2 = n => String(n).padStart(2, '0');
const fieldFor = (same, side) => (same ? 'audio' : (side === 'A' ? 'audioA' : 'audioB'));

export const audioName = (nr, same, side, ext) =>
  (same ? `${pad2(nr)}.${ext}` : `${pad2(nr)}${side}.${ext}`);

// Weist einer Karte (bzw. beiden Seiten bei same) einen Audio-Dateinamen zu.
// Gibt die Namen veralteter Dateien zurück, die gelöscht werden müssen, oder null bei Abbruch.
export function assignAudio(set, nr, same, side, name, ask) {
  const field = fieldFor(same, side);
  const mode = same ? 'same' : 'pair';
  let p = set.pairs.find(x => x.nr === nr);
  const stale = [];
  if (p) {
    const current = p.mode ?? set.mode;
    const other = mode === 'same' ? [p.audioA, p.audioB] : [p.audio];
    if (current !== mode && other.some(Boolean)) {
      if (!ask('Dieses Paar wechselt den Modus. Vorhandene Aufnahmen des Paars werden gelöscht. Fortfahren?')) return null;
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
  return stale.filter(n => n && n !== name);
}

// Entfernt das Audio einer Karte (bei same: für beide Seiten). Gibt die zu löschenden Dateinamen zurück.
export function removeAudio(set, nr, side) {
  const p = set.pairs.find(x => x.nr === nr);
  if (!p) return [];
  const field = fieldFor(pairIsSame(set, p), side);
  const names = p[field] ? [p[field]] : [];
  delete p[field];
  dropIfEmpty(set, p);
  return names;
}

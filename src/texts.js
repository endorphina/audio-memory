import { dropIfEmpty } from './model.js';

// Setzt oder löscht den Text einer Karte. Gibt false zurück, wenn nichts zu tun ist.
export function setText(set, nr, side, text) {
  const field = side === 'A' ? 'textA' : 'textB';
  const other = side === 'A' ? 'textB' : 'textA';
  let p = set.pairs.find(x => x.nr === nr);
  if (!p) {
    if (!text) return false;
    p = { nr, mode: set.mode };
    set.pairs.push(p);
    set.pairs.sort((a, b) => a.nr - b.nr);
  }
  if (p.text !== undefined) {
    if (p[other] === undefined) p[other] = p.text;
    delete p.text;
  }
  if (text) p[field] = text; else delete p[field];
  dropIfEmpty(set, p);
  return true;
}

// Setzt oder löscht einen gemeinsamen Text für A und B (Feld text). Gibt false zurück, wenn nichts zu tun ist.
export function setSharedText(set, nr, text) {
  let p = set.pairs.find(x => x.nr === nr);
  if (!p) {
    if (!text) return false;
    p = { nr, mode: set.mode };
    set.pairs.push(p);
    set.pairs.sort((a, b) => a.nr - b.nr);
  }
  delete p.textA;
  delete p.textB;
  if (text) p.text = text; else delete p.text;
  dropIfEmpty(set, p);
  return true;
}

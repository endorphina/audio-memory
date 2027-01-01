// Datenmodell: Set -> Paare -> Karten (A/B). Modus 'same' oder 'pair'.
// QR-Inhalt (universell, ohne Set-ID): "<nr>:<seite>", z. B. "017:A"
// Text pro Karte: Paar-Felder textA / textB (Fallback: gemeinsames Feld text).

export const MAX_PAIRS = 32; // 64 Karten

export function parseCode(text) {
  const m = /^(\d{1,3})\s*:\s*([AB])$/i.exec(text.trim());
  if (!m) return null;
  return { pair: parseInt(m[1], 10), side: m[2].toUpperCase() };
}

export function buildCode(pair, side) {
  return `${String(pair).padStart(3, '0')}:${side}`;
}

// Liefert den Dateinamen der Audiodatei einer Karte.
export function audioKeyFor(set, pair, side) {
  const p = set.pairs.find(x => x.nr === pair);
  if (!p) return null;
  const mode = p.mode ?? set.mode;
  return mode === 'same' ? p.audio : (side === 'A' ? p.audioA : p.audioB);
}

// Liefert den Text einer Karte (leerer String, wenn keiner hinterlegt ist).
export function textFor(set, pair, side) {
  const p = set.pairs.find(x => x.nr === pair);
  if (!p) return '';
  return (side === 'A' ? p.textA : p.textB) ?? p.text ?? '';
}

// Zwei gescannte Karten passen zusammen: gleiche Nummer, verschiedene Seite.
export function isMatch(a, b) {
  return a.pair === b.pair && a.side !== b.side;
}

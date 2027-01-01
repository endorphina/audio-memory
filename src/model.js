// Datenmodell: Set -> Paare -> Karten (A/B). Modus 'same' oder 'pair'.
// QR-Inhalt: "<setId>:<nr>:<seite>", z. B. "k3f9:017:A"

export const MAX_PAIRS = 32; // 64 Karten

export function parseCode(text) {
  const m = /^([a-z0-9]+):(\d{1,3}):([AB])$/.exec(text.trim());
  if (!m) return null;
  return { setId: m[1], pair: parseInt(m[2], 10), side: m[3] };
}

export function buildCode(setId, pair, side) {
  return `${setId}:${String(pair).padStart(3, '0')}:${side}`;
}

// Liefert den Dateinamen der Audiodatei einer Karte.
export function audioKeyFor(set, pair, side) {
  const p = set.pairs.find(x => x.nr === pair);
  if (!p) return null;
  const mode = p.mode ?? set.mode;
  return mode === 'same' ? p.audio : (side === 'A' ? p.audioA : p.audioB);
}

// Zwei gescannte Karten passen zusammen: gleiche Nummer, verschiedene Seite.
export function isMatch(a, b) {
  return a.setId === b.setId && a.pair === b.pair && a.side !== b.side;
}

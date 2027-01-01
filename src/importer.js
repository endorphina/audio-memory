import { unzipSync } from 'fflate';
import { MAX_PAIRS } from './model.js';
import { saveSet } from './db.js';

const MIME = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac',
  wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm'
};
const base = p => p.split('/').pop();
const ext = n => n.split('.').pop().toLowerCase();
const newId = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0');
const title = n => n.replace(/\.zip$/i, '');
const hasText = p => ['text', 'textA', 'textB'].some(k => p[k]);

function fromManifest(m, filename) {
  if (!Array.isArray(m.pairs)) throw new Error('manifest.json: pairs fehlt');
  return {
    id: /^[a-z0-9]+$/.test(m.id ?? '') ? m.id : newId(),
    name: m.name ?? title(filename),
    mode: m.mode === 'same' ? 'same' : 'pair',
    pairs: m.pairs.map(p => ({ ...p, nr: Number(p.nr) }))
  };
}

function fromNames(names, filename) {
  const groups = new Map();
  for (const n of names) {
    const m = /^(\d{1,3})([AB])?\.[a-z0-9]+$/i.exec(n);
    if (!m) continue;
    const nr = parseInt(m[1], 10);
    const g = groups.get(nr) ?? {};
    g[(m[2] ?? 'S').toUpperCase()] = n;
    groups.set(nr, g);
  }
  const pairs = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([nr, g]) =>
    g.S ? { nr, mode: 'same', audio: g.S } : { nr, mode: 'pair', audioA: g.A, audioB: g.B });
  const mode = pairs.some(p => p.mode === 'pair') ? 'pair' : 'same';
  return { id: newId(), name: title(filename), mode, pairs };
}

// Unvollständige Paare (nur A oder nur B) sind erlaubt, referenzierte Dateien müssen aber existieren.
// Paare ohne Audio sind erlaubt, wenn sie einen Text haben.
function validate(set, files) {
  if (set.pairs.length < 1 || set.pairs.length > MAX_PAIRS)
    throw new Error(`Anzahl Paare muss 1 bis ${MAX_PAIRS} sein (gefunden: ${set.pairs.length})`);
  for (const p of set.pairs) {
    const mode = p.mode ?? set.mode;
    const fields = mode === 'same' ? ['audio'] : ['audioA', 'audioB'];
    const refs = fields.map(f => p[f]).filter(Boolean);
    if (!refs.length && !hasText(p))
      throw new Error(`Paar ${p.nr}: keine Audiodatei (Modus '${mode}' erwartet ${fields.join(' / ')})`);
    for (const f of refs)
      if (!files.has(f)) throw new Error(`Datei fehlt bei Paar ${p.nr}: ${f}`);
  }
}

export async function importZip(file) {
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const files = new Map();
  let manifest = null;
  for (const [path, data] of Object.entries(entries)) {
    if (path.startsWith('__MACOSX/') || path.endsWith('/')) continue;
    const name = base(path);
    if (name.startsWith('.')) continue;
    if (name.toLowerCase() === 'manifest.json') {
      manifest = JSON.parse(new TextDecoder().decode(data));
    } else if (MIME[ext(name)]) {
      files.set(name, new Blob([data], { type: MIME[ext(name)] }));
    }
  }
  const set = manifest ? fromManifest(manifest, file.name) : fromNames([...files.keys()], file.name);
  validate(set, files);
  await saveSet(set, files);
  return set;
}

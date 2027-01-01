import { zipSync } from 'fflate';
import { getSet, getAudio } from './db.js';

const AUDIO_FIELDS = ['audio', 'audioA', 'audioB'];
const EXTRA_FIELDS = ['image', 'text', 'textA', 'textB'];

// Exportiert ein Set als ZIP (manifest.json + Audios im Originalformat).
// iPad/iPhone: Teilen-Dialog, sonst normaler Download.
export async function exportSet(id) {
  const set = await getSet(id);
  if (!set) throw new Error('Set nicht gefunden');
  if (!set.pairs.length) throw new Error('Das Set ist leer');

  const files = {};
  const pairs = [];
  for (const p of set.pairs) {
    const q = { nr: p.nr, mode: p.mode ?? set.mode };
    for (const f of AUDIO_FIELDS) {
      if (!p[f]) continue;
      const blob = await getAudio(set.id, p[f]);
      if (!blob) continue;
      files[p[f]] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
      q[f] = p[f];
    }
    for (const k of EXTRA_FIELDS) if (p[k] !== undefined) q[k] = p[k];
    pairs.push(q);
  }
  const count = Object.keys(files).length;
  if (!count) throw new Error('Das Set enthält keine Audios');

  const manifest = { version: 1, id: set.id, name: set.name, mode: set.mode, pairs };
  files['manifest.json'] = [new TextEncoder().encode(JSON.stringify(manifest, null, 2)), { level: 6 }];

  const blob = new Blob([zipSync(files)], { type: 'application/zip' });
  const safe = set.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'set';
  const filename = `${safe}.zip`;
  const file = new File([blob], filename, { type: 'application/zip' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: set.name });
      return { filename, count };
    } catch (e) {
      if (e.name === 'AbortError') return { filename, count, cancelled: true };
    }
  }

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return { filename, count };
}

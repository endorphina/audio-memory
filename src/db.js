import { openDB } from 'idb';

const dbp = openDB('audio-memory', 1, {
  upgrade(db) {
    db.createObjectStore('sets', { keyPath: 'id' });
    db.createObjectStore('audio');
  }
});

export async function saveSet(set, files) {
  const db = await dbp;
  const tx = db.transaction(['sets', 'audio'], 'readwrite');
  tx.objectStore('sets').put(set);
  for (const [name, blob] of files) tx.objectStore('audio').put(blob, `${set.id}/${name}`);
  await tx.done;
}

export async function saveRecording(set, name, blob, removeNames = []) {
  const db = await dbp;
  const tx = db.transaction(['sets', 'audio'], 'readwrite');
  tx.objectStore('sets').put(set);
  tx.objectStore('audio').put(blob, `${set.id}/${name}`);
  for (const n of removeNames) tx.objectStore('audio').delete(`${set.id}/${n}`);
  await tx.done;
}

// Speichert das Set, neue Audiodateien und löscht veraltete Dateien in einer Transaktion.
export async function saveSetFiles(set, files = new Map(), removeNames = []) {
  const db = await dbp;
  const tx = db.transaction(['sets', 'audio'], 'readwrite');
  tx.objectStore('sets').put(set);
  for (const [name, blob] of files) tx.objectStore('audio').put(blob, `${set.id}/${name}`);
  for (const n of removeNames) if (!files.has(n)) tx.objectStore('audio').delete(`${set.id}/${n}`);
  await tx.done;
}

export async function listSets() {
  return (await dbp).getAll('sets');
}

export async function getSet(id) {
  return (await dbp).get('sets', id);
}

export async function getAudio(setId, name) {
  return (await dbp).get('audio', `${setId}/${name}`);
}

export async function deleteSet(id) {
  const db = await dbp;
  const tx = db.transaction(['sets', 'audio'], 'readwrite');
  tx.objectStore('sets').delete(id);
  tx.objectStore('audio').delete(IDBKeyRange.bound(`${id}/`, `${id}/\uffff`));
  await tx.done;
}

import QrScanner from 'qr-scanner';
import { parseCode } from './model.js';

const video = document.getElementById('cam');
const feedback = document.getElementById('feedback');
let last = { text: '', t: 0 };

function onScan(result) {
  const now = Date.now();
  if (result.data === last.text && now - last.t < 1500) return; // Entprellen
  last = { text: result.data, t: now };
  const card = parseCode(result.data);
  feedback.textContent = card ? '\u2714' : '\u2716';
  feedback.style.color = card ? 'green' : 'red';
  // TODO: Audio aus IndexedDB laden und sofort abspielen (vorgeladene Blob-URLs)
}

document.getElementById('start').addEventListener('click', async () => {
  const scanner = new QrScanner(video, onScan, {
    preferredCamera: 'environment',
    maxScansPerSecond: 15,
    returnDetailedScanResult: true
  });
  await scanner.start();
});

if ('storage' in navigator && navigator.storage.persist) navigator.storage.persist();

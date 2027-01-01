# Audio-Memory

Offline-fähige PWA ohne Backend: QR-Karten nacheinander scannen, zugeordnetes Audio sofort abspielen, Audio aufnehmen, ZIP-Sets importieren und exportieren.

- Bis zu 64 Karten (32 Paare), Modus pro Set umschaltbar: gleiches Audio (`same`) oder zwei passende Audios (`pair`).
- Universelle QR-Codes im Format `001:A` und `001:B` (ohne Set-ID).
- Rückmeldung: grüner Haken / roter Kreuz.
- Ziel: iPad (Safari/PWA), HTTPS erforderlich (außer auf localhost).
- Lizenz: MIT

## Entwicklung

```
npm install
npm run dev
```

Set-Format: siehe [docs/SET-FORMAT.md](docs/SET-FORMAT.md)

# Audio-Memory

Offline-fähige PWA ohne Backend: QR-Karten nacheinander scannen, zugeordnetes Audio sofort abspielen, Audio aufnehmen, ZIP-Sets importieren und exportieren.

- Bis zu 64 Karten (32 Paare), pro Paar umschaltbar: gleiches Audio (`same`) oder zwei passende Audios (`pair`).
- Universelle QR-Codes im Format `001:A` und `001:B` (ohne Set-ID).
- Rückmeldung: grüner Haken / rotes Kreuz.
- Aufnahme im Originalformat des Browsers, Export und Import als ZIP.
- Ziel: iPad (Safari/PWA). Kamera und Mikrofon erfordern HTTPS (außer auf localhost).
- Lizenz: MIT

## Entwicklung

```
npm install
npm run dev
```

Set-Format: siehe [docs/SET-FORMAT.md](docs/SET-FORMAT.md)

## Deployment mit Docker und Traefik

Voraussetzung: ein laufender Traefik mit Docker-Provider, einem HTTPS-Entrypoint und einem Certresolver sowie ein externes Docker-Netzwerk, in dem Traefik hängt.

```
git clone https://github.com/endorphina/audio-memory.git
cd audio-memory
cp .env.example .env    # DOMAIN, Netzwerk, Entrypoint und Certresolver anpassen
docker compose up -d --build
```

Update auf den aktuellen Stand:

```
docker compose build --pull --no-cache && docker compose up -d
```

Der Container liefert nur statische Dateien über nginx (Port 8080, ohne Root-Rechte). Alle Daten liegen im Browser des Geräts (IndexedDB), auf dem Server werden keine gespeichert.

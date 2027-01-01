# Set-Format (ZIP)

```
meinset.zip
  manifest.json
  01A.mp3
  01B.mp3
  02A.mp3
  ...
```

## manifest.json

```json
{
  "version": 1,
  "id": "k3f9",
  "name": "Ja / Yes",
  "mode": "pair",
  "pairs": [
    { "nr": 1, "audioA": "01A.mp3", "audioB": "01B.mp3" },
    { "nr": 2, "mode": "same", "audio": "02.mp3" }
  ]
}
```

- `mode`: `same` (A und B spielen dieselbe Datei) oder `pair` (zwei Dateien). Pro Paar überschreibbar.
- Maximal 32 Paare (64 Karten).
- Ohne Manifest: Dateinamen `NNA.ext` / `NNB.ext` (Modus `pair`) bzw. `NN.ext` (Modus `same`).
- Aufnahmen bleiben im Originalformat (WebM/Opus oder MP4/AAC).
- Optional pro Paar: `image`, `text` (Erweiterung).

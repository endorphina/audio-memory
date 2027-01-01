# Set-Format (ZIP)

```
meinset.zip
  manifest.json
  01A.mp3
  01B.mp3
  02.mp3
  ...
```

Die Export-Funktion der App erzeugt genau dieses Format; ein exportiertes Set lässt sich wieder importieren.

## QR-Codes

Die Karten sind universell und enthalten keine Set-ID: `<nr>:<seite>`, z. B. `001:A`, `001:B`, `017:A`.
Welches Audio abgespielt wird, bestimmt das aktuell in der App gewählte Set.

## manifest.json

```json
{
  "version": 1,
  "id": "test01",
  "name": "Ja / Yes",
  "mode": "pair",
  "pairs": [
    { "nr": 1, "audioA": "01A.mp3", "audioB": "01B.mp3" },
    { "nr": 2, "mode": "same", "audio": "02.mp3" }
  ]
}
```

- `id`: optional, nur `a-z` und `0-9`. Interner Schlüssel im Browser-Speicher, nicht Teil der QR-Codes. Derselbe Wert beim erneuten Import überschreibt das vorhandene Set. Fehlt er oder ist er ungültig, wird eine zufällige ID vergeben.
- `mode`: `same` (A und B spielen dieselbe Datei, Feld `audio`) oder `pair` (zwei Dateien, Felder `audioA` und `audioB`). Pro Paar überschreibbar.
- `nr`: 1 bis 999, entspricht der Nummer im QR-Code.
- Maximal 32 Paare (64 Karten).
- Unvollständige Paare sind erlaubt: Im Modus `pair` reicht `audioA` oder `audioB`. Die fehlende Karte zeigt beim Scan ein rotes Kreuz.
- Jede im Manifest genannte Datei muss im ZIP liegen.
- Ohne Manifest: Dateinamen `NNA.ext` / `NNB.ext` (Modus `pair`) bzw. `NN.ext` (Modus `same`).
- Dateinamen im Manifest sind case-sensitive; Ordner im ZIP werden ignoriert.
- Aufnahmen bleiben im Originalformat (`.m4a` aus Safari, `.webm` oder `.ogg` aus anderen Browsern).
- Optional pro Paar: `image`, `text` (Erweiterung).

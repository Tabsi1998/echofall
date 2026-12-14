# CLAUDE.md – ECHOFALL (Codename GIG)

## Zweck
Browser-Ego-Shooter „ECHOFALL“ (Name festgelegt 14.12.2026, im Code noch „GIG“). Ziel: fesselndes ~20-h-Spiel, photorealistische Stimmung, solo → Koop → später PvP-Modus, später zusätzlich Desktop-Installation mit Crossplay.

## Befehle
- Vor jedem Push: `python scripts/local_check.py` (Build, Tests, Geheimnis-Suche) muss grün sein
- `npm ci`, `npm run build` (esbuild → `dist/`), `npm test` (node --test), `npm start` (Server 127.0.0.1:3100)
- Bilder/FPS: `node tests/shots.cjs <ordner> <präfix>` mit `GIG_URL`, `PW_PATH`, `GIG_VIEWS`, `GIG_EVAL`, `GIG_Q`, `GIG_SIZE`, `GIG_UNCAP`; Messwerte in `docs/LEISTUNG.md`
- Rundgang-Video: `node tests/tour.cjs <ordner>`
- Dev-Hooks mit `?dev=1`: `GIGDEV.cam/bot/state/face`, `window.GIGSCENE`, `GIGRAW`

## Festgelegte Richtung (Fabian, 14.12.2026)
- Three.js (0.187) bleibt, TypeScript-Module, Blender headless für Asset-Konvertierung
- Assets nur CC0 / CC-BY / MIT, jede Quelle in `public/CREDITS.md` (Quelle, Datum, Urheber, Lizenz, Änderung). Kein Mixamo.
- Menschen realistisch (Rocketbox, Retarget: Welt-Rotationen direkt kopieren). Stimmen später Piper-TTS.
- Gegner nur Maschinen (6 Klassen × 3 Varianten), USK 16, Alpen, 8 Hubs, 4 Enden, AEGIS trocken-unheimlich
- Waffen realistisch wirkend, modular mit Aufsätzen, EMP/Störgeräte
- Profile Niedrig (Intel-Onboard 30 FPS) bis Ultra (60 FPS); jede Grafikänderung mit Messung
- Meilensteinweise, echte Ingame-Bilder/Videos zur Abnahme, Sprache Deutsch

## Stand
Meilenstein 1 fertig (0.3.0-dev). Gewünscht als Nächstes: interaktiver, bewegter Startbildschirm und Umbenennung im Spiel auf ECHOFALL. Danach (M2): echtes Wächter-Modell in Blender, Ducken/Springen/Lehnen, erste Waffe mit Aufsätzen, Elena mit Stimme, Story-Dokument.

## Fallen
- `postprocessing`-Bloom erzeugt unter r187 Artefakte → Three-eigene Passes verwenden
- Rocketbox-Knochen haben Weltmaßstab 0.01 → Objekte nicht an Knochen hängen, pro Frame platzieren
- Intel-Grafik ist füllratenbegrenzt: Auflösungsskala und Lichtzahl sind die großen Hebel
- ez-tree wird über esbuild-Alias `ez-tree-src` importiert
- Nie fremde Server/Spiele anfassen; Hosting macht Fabian selbst

<p align="center"><img src="public/logo-still.svg" alt="ECHOFALL" width="520"></p>

# ECHOFALL

Atmosphärischer Ego-Survival-Shooter im Browser: Alpen, 2048, verlassener Bahnhof Grayford im Regen, Maschinen jagen die letzten Menschen. Three.js + Colyseus, solo und im Koop.

![Bahnsteig Grayford](public/station.png)

## Stand 0.3.0-dev – Meilenstein 1 „Bahnsteig Grayford“
- Neu aufgebauter Bahnsteig mit Dach, Gleisfeld, Oberleitung, Waggons, Fichtenwald, Bergen, Regen, nassen Flächen und Nebel
- Elena (Microsoft Rocketbox, MIT) mit echten Animationen, Gespräch in der Welt
- Zweibeiniger Wächter mit IK-Gang, Suchscheinwerfer, Patrouille → Jagd → Suche
- Ego-Arme mit ECHO-Gerät, ECHO-Impuls legt Maschinen lahm
- Grafikprofile Niedrig (Intel-Onboard, 30 FPS) bis Ultra

## Starten (Entwicklung)
Voraussetzung: Node.js 24.

```powershell
npm ci
npm run build
npm test
npm start            # http://127.0.0.1:3100
```

Andere Adresse/Port: `node dist/server.cjs <host> <port>`. Heimnetz: Host `0.0.0.0`. Für eine öffentliche Domain `ECHOFALL_ORIGINS=https://deine-domain` setzen (der alte Name `GIG_ORIGINS` gilt weiter) (WebSocket-Herkunftsprüfung).

## Steuerung
WASD laufen · Shift rennen · Maus umsehen · E benutzen/sprechen · Q/G ECHO-Impuls · H Erste Hilfe · M Karte · J Journal · Esc Menü

## Tests und Aufnahmen
- `python scripts/local_check.py` – Pflicht vor jedem Push: Build, Tests, Geheimnis-Suche (gitleaks, sonst einfache Mustersuche). Log in `logs/`.
- `npm test` – Logiktests (Simulation, Kollision, Wächter-KI)
- `tests/audio_check.cjs` – prüft die Audio-Engine im Browser (Pegel, Regler, Knackser bei Schleifen)
- `tests/menu_check.cjs` – prüft das Hauptmenü als lebende Szene in allen Grafikprofilen
- `tests/audio_tour.cjs` – Rundgang durch die Hörzonen, nimmt ein Video mit Ton auf
- `tests/shots.cjs` – Ingame-Bilder + FPS-Messung, `tests/tour.cjs` – Rundgang mit Video. Beide brauchen Playwright (liegt außerhalb des Repos: `PW_PATH` auf das Paket setzen, z. B. `C:/Programmieren/echofall-tools/pw/node_modules/playwright`; genutzt wird das installierte Chrome) und einen laufenden Server; Adresse über `ECHOFALL_URL`.

## Struktur
`src/render` Pipeline, Licht, Himmel, Profile · `src/world` Bahnhof, Natur, Atmosphäre, Ausstattung · `src/actors` Menschen, Wächter, Ego-Arme · `src/audio` Ton (Busse, Aufnahmen, Schleifen) · `src/sim.ts` Spiellogik (Server und Client) · `tools/assets` Asset-Pipeline (Blender headless, Poly Haven) · `public/assets` fertige Modelle/Texturen

## Lizenzen
Erlaubt sind CC0, CC-BY und MIT, bei Ton zusätzlich lizenzfreie Spiel-Lizenzen (Details in `CLAUDE.md`). Fremd-Assets und Bibliotheken: siehe [public/CREDITS.md](public/CREDITS.md) und `public/licenses/`. Eigener Code: alle Rechte vorbehalten (Lizenz noch nicht festgelegt).

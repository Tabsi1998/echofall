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

## Auf einem Server (Docker)
Voraussetzung: Linux-Server mit Docker und Git. Ein Befehl:

```bash
git clone https://github.com/Tabsi1998/echofall.git && cd echofall && ./install.sh
```

Danach läuft das Spiel auf `http://<server>:3100` und startet nach einem Neustart des Servers von selbst.

- **Aktualisieren:** `./update.sh` holt den neuen Stand, baut neu und startet neu. Bricht ab, wenn im Ordner etwas von Hand geändert wurde.
- **Einstellungen:** `.env` (wird beim ersten Start aus `.env.example` angelegt): `PORT`, `BIND`, `ECHOFALL_ORIGINS`. Nach einer Änderung `./update.sh --force`.
- **Domain mit HTTPS:** Reverse-Proxy (Caddy, nginx, Traefik) auf `127.0.0.1:3100` zeigen lassen, WebSocket durchreichen, in `.env` `BIND=127.0.0.1` und `ECHOFALL_ORIGINS=https://deine-domain` setzen. Ohne den Eintrag lehnt der Server die Verbindung ab.
- **Protokoll:** `docker compose logs -f` · **Stoppen:** `docker compose down`
- Das Repo ist privat: Zum Klonen braucht der Server Zugriff (GitHub-Anmeldung oder Deploy-Key).
- Der Container läuft ohne Root-Rechte und mit schreibgeschütztem Dateisystem. Spielstände liegen im Browser der Spieler, auf dem Server wird nichts gespeichert.

## Koop (Story bis 4 Spieler)
Ein Raum fasst bis zu 4 Spieler (8 sind erst für Team-Deathmatch vorgesehen). Wer fällt, liegt 30 s am Boden und wird vom Wächter nicht mehr beschossen; ein Mitspieler hilft mit gehaltenem F (2,5 s, höchstens 2 m entfernt) auf. Läuft die Zeit ab oder steht keiner mehr, geht es zurück zum Start. Spricht einer mit Elena, lesen die anderen in 12 m Umkreis die Zeile mit.

## Desktop-Version (Electron)
Im Ordner `desktop/` liegt eine Electron-Hülle: dasselbe Spiel wie im Browser, startet ohne eigene Wahl auf Ultra.

```powershell
npm run build                   # erzeugt dist/ (Server + Spiel)
cd desktop; npm install         # einmalig, holt Electron und electron-builder
npm start                       # Spiel im Fenster (lokaler Server auf 127.0.0.1)
npm run dist                    # Windows-Installer nach desktop/release/
```

- **Crossplay:** In `%APPDATA%\ECHOFALL\config.json` `"server": "https://deine-domain"` eintragen (oder `--server=…` beim Start). Dann lädt das Programm das Spiel vom Server und spielt im selben Raum wie die Browser-Spieler; neue Spielstände kommen mit `./update.sh` auf dem Server automatisch mit.
- **Anzeige:** Start im Vollbild, F11 wechselt. Fenstergröße wird gemerkt, `--windowed` und `--size=1600x900` gehen beim Start.
- Ohne Serveradresse läuft ein mitgelieferter Server nur auf diesem Rechner (Einzelspiel).

## Steuerung
Menüs: Pfeiltasten oder Steuerkreuz wählen · Enter oder A bestätigen · Esc oder B zurück · links/rechts stellt Regler

Der Wächter schießt, sobald er dich sieht: Wird sein Sensor rot, hast du 0,8 s, um hinter Wagen, Wände oder Stützen zu kommen. Bewegung und Abstand machen ihn ungenauer, aus der Nähe (unter 12 m) legt ihn der ECHO-Impuls 5 s lahm.

WASD laufen · Shift rennen · Leertaste springen (an der Bahnsteigkante: hochziehen) · C ducken · Q/E lehnen · T Scan · 1 Modus am ECHO-Gerät · Maus umsehen · F benutzen/sprechen · F halten an Tor, Zellen, Schaltwarte und Mast · 1/2/3 antworten (F nimmt die erste) · G ECHO-Impuls · 2 Pistole · 1 ECHO-Gerät (auch Mausrad) · Linksklick schießen bzw. Impuls · Rechtsklick zielen · R nachladen · H Erste Hilfe · F halten bei Mitspieler am Boden: aufhelfen · M Karte · J Journal · Esc Menü

## Tests und Aufnahmen
- `python scripts/local_check.py` – Pflicht vor jedem Push: Build, Tests, Geheimnis-Suche (gitleaks, sonst einfache Mustersuche). Log in `logs/`.
- `npm test` – Logiktests (Simulation, Kollision, Wächter-KI)
- `tests/sound_check.cjs` – welche Handlung löst welchen Klang aus (Atem, Kleidung, Landen, Nachhall je Umgebung, Hülse, Wächter-Zustände); prüft die Auslösung, nicht den Höreindruck
- `tests/echo_check.cjs` – ECHO-Modi mit echten Tasten: Scan, Marken und Sichtkegel, Moduswechsel, Akku, Preis
- `tests/move_check.cjs` – Bewegung mit echten Tasten: Ducken, Lehnen, Hochziehen an der Kante, Landen
- `tests/gun_check.cjs` – Pistole im echten Spiel mit Tasten und Maus: Wechsel, Schuss, Nachladen, Trefferzonen, Ausfall des Wächters, Munitionsschachtel
- `tests/fight_check.cjs` – Begegnung mit dem Wächter als Video plus Bilder (Warnung, Salve, Deckung, Treffer, Impuls)
- `tests/audio_check.cjs` – prüft die Audio-Engine im Browser (Pegel, Regler, Knackser bei Schleifen)
- `tests/menu_check.cjs` – prüft das Hauptmenü als lebende Szene in allen Grafikprofilen
- `tests/audio_tour.cjs` – Rundgang durch die Hörzonen, nimmt ein Video mit Ton auf
- `tests/shots.cjs` – Ingame-Bilder + FPS-Messung, `tests/tour.cjs` – Rundgang mit Video. Beide brauchen Playwright (liegt außerhalb des Repos: `PW_PATH` auf das Paket setzen, z. B. `C:/Programmieren/echofall-tools/pw/node_modules/playwright`; genutzt wird das installierte Chrome) und einen laufenden Server; Adresse über `ECHOFALL_URL`.

## Struktur
`src/render` Pipeline, Licht, Himmel, Profile · `src/world` Bahnhof, Natur, Atmosphäre, Ausstattung · `src/actors` Menschen, Wächter, Ego-Arme · `src/audio` Ton (Busse, Aufnahmen, Schleifen) · `src/sim.ts` Spiellogik (Server und Client) · `tools/assets` Asset-Pipeline (Blender headless, Poly Haven) · `public/assets` fertige Modelle/Texturen

## Lizenzen
Erlaubt sind CC0, CC-BY und MIT, bei Ton zusätzlich lizenzfreie Spiel-Lizenzen (Details in `CLAUDE.md`). Fremd-Assets und Bibliotheken: siehe [public/CREDITS.md](public/CREDITS.md) und `public/licenses/`. Eigener Code: alle Rechte vorbehalten (Lizenz noch nicht festgelegt).

# CLAUDE.md – ECHOFALL

## Zweck
Browser-Ego-Shooter „ECHOFALL“ (früherer Codename „GIG“; alte Namen `GIG_*`, `GIGDEV` und Speicher-Schlüssel `gig.*` gelten als Alias weiter, siehe `src/store.ts`, `tests/env.cjs`). Ziel: fesselndes ~20-h-Spiel, photorealistische Stimmung, solo → Koop → später PvP-Modus, später zusätzlich Desktop-Installation mit Crossplay.

## Befehle
- Vor jedem Push: `python scripts/local_check.py` (Build, Tests, Geheimnis-Suche) muss grün sein
- `npm ci`, `npm run build` (esbuild → `dist/`), `npm test` (node --test), `npm start` (Server 127.0.0.1:3100)
- Bilder/FPS: `node tests/shots.cjs <ordner> <präfix>` mit `ECHOFALL_URL`, `PW_PATH`, `ECHOFALL_VIEWS`, `ECHOFALL_EVAL`, `ECHOFALL_Q`, `ECHOFALL_SIZE`, `ECHOFALL_UNCAP`; Messwerte in `docs/LEISTUNG.md`
- Rundgang: `node tests/tour.cjs <ordner>` spielt Kapitel 01 bis zum Ende (Video, Bilder, Exit-Code 1 bei Fehlern)
- Hauptmenü prüfen: `node tests/menu_check.cjs <ordner>` (alle Profile, `ECHOFALL_VIDEO=1` für ein Video). Kamera, Wächter-Strecke und Standort von Jonas stehen in `src/menu.ts`. Prüfbilder der Figur: `node tests/jonas_shots.cjs <ordner>`.
- Texturen zweistufig: Nach neuen oder geänderten Texturen `python tools/assets/build_1k.py` ausführen (erzeugt `<id>/1k/` und `src/render/tex1k.ts`); `sharpen()` in `materials.ts` tauscht bei Hoch/Ultra die volle Datei ein.
- Texturen: `texturesReady()` in `src/render/materials.ts` – der Start wartet darauf. Neue Texturen immer über `tex()`/`pbr()` laden, sonst zählt der Fortschritt sie nicht. Langsame Leitung nachstellen: Playwright mit `Network.emulateNetworkConditions`.
- Wächter-Kampf (#90): alles in `src/sim.ts` (Einzelspiel und Server). Stellwerte in `FIGHT` (Sichtweite, Warnzeit, Salve, Pause, Schaden, Streuung je m Abstand und je m/s Bewegung, Körperbreite, Abstand 8–14 m, Tritt, Schutz nach dem Ausschalten). Ablauf: `sees()` (Kegel + `clear()`/`ray()` gegen `cover`, Bänke decken nicht) → `fight()` dreht, hält Abstand, zählt `aim` bis `FIGHT.warn` → `volley()`/`shoot()` mit Zufall aus `s.seed` (mulberry32, kein `Math.random`) → Einschlag in `bot.shots` (`n`, Ort, Art `hit|cover|ground`, Ziel). Ohne Sichtlinie `go()`: direkt oder per Breitensuche im 1-m-Laufgitter, `stride()` verhindert jedes Hineinlaufen (`R_BOT`). Darstellung: `walker.update(…, s.bot)` (roter Sensor, Zielstrahl, Lauf zielt), `src/actors/gunfire.ts` (Leuchtspur, Funken, Staub), Töne über `events.fight` → `ambience.fight`. Tests `tests/fight.test.mjs`, Browser `node tests/fight_check.cjs <ordner>` (`ECHODEV.bot(x,z,h,true)` lässt ihn von dort kämpfen, `ECHODEV.decoy(x,z)` stellt eine Testfigur als Ziel hin).
- Pistole und Trefferzonen (#17, #18): Regeln in `src/sim.ts`. `fire(s, id, {yaw, pitch, ads})` rechnet einen Schuss (Munition `mag`/`rounds` am Spieler, Schussfolge, Streuung, erster Treffer aus Deckung in Draufsicht, Boden oder Zone der Maschine), `interact(…, 'reload')` lädt nach. Stellwerte in `GUN` (Magazin, Schaden je Zone, Blend-/Hink-Dauer, Hörweite, Ausfall `down` und Neustart `back`), Zonen in `ZONES` im Raum der Maschine (am Modell abgemessen; ändert sich `walker.glb`, dort nachziehen). Schüsse stehen in `s.fire` (wie `bot.shots`), Schäden am Wächter in `bot.hp/blind/slow/stagger/down/struck/zone/boots`. `client.ts`: `weapon` (echo/gun), `shoot()`, `swapTo()`, Maus und Tasten; im Koop geht nur die Blickrichtung als Nachricht `fire` an den Server. Darstellung: Modell, Haltung (`aim`: Lage aus der Hüfte und beim Zielen, Handabstand, Armdrehung), Rückstoß, Nachladen und Mündungsfeuer in `actors/viewmodel.ts`; Leuchtspur, Funken je Zone und Rauch in `actors/gunfire.ts`; Taumeln, Blenden, Hinken und Ausfall in `actors/walker.ts`. Klänge: `python tools/audio/build_gun.py`. Prüfen: `node tests/gun_check.cjs <ordner>` (Entwicklerhaken `ECHODEV.weapon/fire/ads/lookAt/give`).
- Bewegung: `move()` in `src/sim.ts` rechnet Höhe mit Schwerkraft (`JUMP`, `GRAVITY`, `STEP`). Nach unten ist nie gesperrt, nach oben zählt die eigene Höhe `p.y`. Wer Spieler im Test versetzt, setzt `y` mit oder lässt ein paar Schritte fallen. Browserprüfung: `node tests/jump_check.cjs`.
- Gebäudefassaden: `facade()` in `src/world/station.ts` baut die Mauer um Öffnungen herum (Liste aus Lage, Größe, Art) und setzt Gewände, Sockel, Gesimse, Lisenen. Neue Gebäude damit bauen statt mit einer Wandplatte und aufgesetzten Fenstern.
- Wächter-Modell: `blender.exe --background --python tools/models/build_walker.py -- <ordner> --export <ordner>/roh.glb` (mit `--low` die sparsame Fassung), danach `npx gltf-transform meshopt roh.glb public/assets/actors/walker.glb`. `src/actors/walker.ts` holt die Teile nach Namen (body, sensor, hip, thigh, knee, shin, ankle, foot) und bewegt nur die Gruppe darum, weil das verdichtete Netz seine Entpack-Skalierung am Knoten trägt. Video des Schrittzyklus: `node tests/walker_cycle.cjs <ordner>`.
- Schritte/Tropfen/Oberleitung: `python tools/audio/build_steps.py <ordner mit den OGA-Schritten>`; Untergrund und Dachkante in `src/audio/zones.ts`.
- Blender 5.3.1 liegt portabel unter `C:\Programmieren\echofall-tools\blender\blender-5.3.1-windows-x64\blender.exe` (nicht im PATH).
- Merge: Seit 14.12.2026 mergt Claude eigene PRs nach grüner lokaler Prüfung selbst (Merge-Commit), nie direkt nach `main` pushen.
- Menü-Ton: `src/audio/menu.ts`, Dateien aus `python tools/audio/build_menu.py` (numpy + ffmpeg). Prüfen und Video mit Ton: `node tests/menu_sound.cjs <ordner>`. Musik-Richtung: Crysis 2/3 (siehe Issue #11), aktuell nur Skizze v0.
- Texte: Sichtbarer Text steht nur in `src/text/de.ts`, im Code `t('schlüssel', {werte})`, in `index.html` `data-t`. Die Spiellogik (`sim.ts`) liefert Schlüssel. Funkzeilen: `radio('marcus','line.marcus.…')`. `tests/text.test.mjs` prüft, dass kein Schlüssel fehlt.
- Live-Interaktionen (#91): Missionsschritte öffnen kein Fenster mehr, die Welt läuft weiter. Regeln bleiben in `sim.ts` (`near`, `action`, `interact`), die Abläufe stehen in `src/live.ts`: `HOLD` (Sekunden E halten je Ort), `holdStep()` (Fortschritt, Abbruch bei Loslassen/Zielwechsel), `TALK` (Gesprächsknoten mit Zeile, Antworten, Befehl oder Folgeknoten), `gridChoices()`, `FOUND` (Fundstück-Einblendung). `client.ts` zeigt Auswahl (`offer`/`choose`, Tasten über `choiceKey`) und Ring im HUD (`#ask`, `#ring`, `#found` in `index.html`) und schickt den Befehl erst am Ende des Haltens bzw. bei der Wahl über `send()` – solo direkt an `interact`, im Koop an den Server. Die Bewegung in der Welt kommt aus `view.act` (`focus`, `hold`, `v`, `reach`): `dressing.ts` hebt Tor/Zelle, legt Hebel um und lässt das Ziel aufleuchten, `viewmodel.ts` streckt die Hand. Neue Halte-Aktion: Ort in `places` und Befehl in `interact` (sim.ts), Dauer in `HOLD`, Bewegung in `dressing.update` über `held('ort')`, Anker für den Hinweis in `anchors`, Klang über `events()` beim Zustandswechsel. Neues Gespräch: Knoten in `TALK`, Zeilen unter `line.*` in `de.ts`. Prüfen: `node tests/tour.cjs <ordner>` spielt die Mission mit echten Tasten durch.
- Menü-Bedienung: `src/ui/nav.ts` (Fokus, Gamepad), Credits-Leser `src/ui/markdown.ts`. Neue Fenster über `show()` in `client.ts`; Zeilen, die mit `(` beginnen, brauchen davor ein Semikolon (der Client-Code kommt ohne aus).
- Server-Betrieb: `./install.sh`, `./update.sh` (Docker, siehe README). Gemeinsame Teile in `scripts/server_common.sh`. Hosting macht Fabian selbst.
- Logo und Symbole neu erzeugen: `node tools/brand/build_logo.mjs` (PNG-Symbole nur mit `PW_PATH`). `public/logo*.svg`, `favicon.svg` und `icons/` nicht von Hand ändern.
- Audio im Browser prüfen: `node tests/audio_check.cjs` (Server muss laufen); Rundgang mit Ton als Video: `node tests/audio_tour.cjs <ordner>`
- Spielklänge neu schneiden: `python tools/audio/build_grayford.py <ordner mit Rohaufnahmen>` (Rohaufnahmen liegen außerhalb des Repos, auf Fabians PC in `C:\Programmieren\echofall-tools\audio-src`)
- Dev-Hooks mit `?dev=1`: `ECHODEV.cam/bot/state/face`, `window.ECHOSCENE`, `ECHORAW`

## Festgelegte Richtung (Fabian, 14.12.2026)
- Three.js (0.187) bleibt, TypeScript-Module, Blender headless für Asset-Konvertierung
- Assets nur CC0 / CC-BY / MIT (Schriften auch SIL OFL), jede Quelle in `public/CREDITS.md` (Quelle, Datum, Urheber, Lizenz, Änderung). Kein Mixamo.
- Ton zusätzlich (Fabian, 14.12.2026): Quellen mit lizenzfreier Spiel-Lizenz, die kommerzielle Nutzung ohne Namensnennung erlaubt (z. B. Sonniss GDC-Pakete). Vor Nutzung den Lizenztext der Quelle lesen und als `public/licenses/<quelle>.txt` ablegen. Rohdateien nie einzeln weitergeben und nicht ins Repo (`assets-src/`), nur verarbeitete Spieldateien.
- Budget 0 €: keine Bezahl-Assets oder Abos.
- Menschen realistisch (Rocketbox, Retarget: Welt-Rotationen direkt kopieren). Stimmen später Piper-TTS.
- Gegner nur Maschinen (6 Klassen × 3 Varianten), USK 16, Alpen, 8 Hubs, 4 Enden, die KI heißt MORPHEUS (früher AEGIS), Hauptfigur Jonas Falk (früher Daniel Keller)
- Waffen realistisch wirkend, modular mit Aufsätzen, EMP/Störgeräte
- Profile Niedrig (Intel-Onboard 30 FPS) bis Ultra (60 FPS); jede Grafikänderung mit Messung
- Meilensteinweise, echte Ingame-Bilder/Videos zur Abnahme, Sprache Deutsch

## Stand
Meilenstein 1 fertig (0.3.0-dev). Gewünscht als Nächstes: interaktiver, bewegter Startbildschirm und Umbenennung im Spiel auf ECHOFALL. Danach (M2): echtes Wächter-Modell in Blender, Ducken/Springen/Lehnen, erste Waffe mit Aufsätzen, Elena mit Stimme, Story-Dokument.

## Fallen
- Ton nur über `src/audio/engine.ts` (`play`, `loop`, Busse). Kein `speechSynthesis`, keine Oszillator-Platzhalter. Unbekannte Klangnamen werden still übergangen. Hörzonen (im Freien, unter Dach, in Räumen) stehen in `src/audio/zones.ts` und müssen zum Grundriss passen; neue Räume dort eintragen.
- `postprocessing`-Bloom erzeugt unter r187 Artefakte → Three-eigene Passes verwenden
- Rocketbox-Knochen haben Weltmaßstab 0.01 → Objekte nicht an Knochen hängen, pro Frame platzieren
- Intel-Grafik ist füllratenbegrenzt: Auflösungsskala und Lichtzahl sind die großen Hebel
- ez-tree wird über esbuild-Alias `ez-tree-src` importiert
- Nie fremde Server/Spiele anfassen; Hosting macht Fabian selbst

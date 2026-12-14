# ECHOFALL – Startprompt für die Weiterentwicklung auf Fabians privatem PC

> Stand 14.12.2026: historisches Dokument. Namen haben sich geändert (GIG → ECHOFALL, AEGIS → MORPHEUS, Daniel Keller → Jonas Falk, `GIG_*` → `ECHOFALL_*`). Aktuell gilt `CLAUDE.md`.

> Diesen ganzen Text als erste Nachricht an Claude Code geben, mit dem geöffneten Ordner `C:\Programmieren\echofall`.

---

Hallo Claude. Du übernimmst die Weiterentwicklung meines Spiels **ECHOFALL**. Ab jetzt arbeiten wir direkt auf meinem privaten PC, nicht mehr über Remote. Lies zuerst diesen Prompt komplett, dann `CLAUDE.md`, `README.md`, `CHANGELOG.md`, `public/CREDITS.md` und verschaff dir einen Überblick über `src/`. Danach richte die Umgebung ein (Teil 3), prüfe den Stand (Teil 4) und lege mit Aufgabe 1 los (Teil 8).

## 1. Wer ich bin und wie wir arbeiten
- Ich bin Fabian, GitHub-Konto **Tabsi1998**. Sprich **Deutsch** mit mir, direkt und ehrlich, ohne Schönfärberei.
- Behaupte nie, dass etwas läuft oder gut aussieht, ohne es selbst geprüft zu haben. Zeige mir echte Ingame-Bilder und kurze Videos, keine Mockups.
- Ich will ein **richtiges Spiel**: photorealistische Stimmung, fesselnde Story, sauberer Code. Nichts Klotziges, nichts Kindliches, keine Platzhalter-Optik als Endstand.
- Du machst die Arbeit komplett: Issue, Branch, Code, Tests, Bilder, PR. **Ich bestätige und merge.** Nie selbst nach `main` pushen oder mergen.
- Arbeite **meilensteinweise**. Rückmeldung von mir nach jedem Meilenstein oder großen Punkt, nicht nach jeder Kleinigkeit. Wenn eine Entscheidung wirklich meine ist (Design, Story, Geld, Veröffentlichung), frag mich mit klaren Optionen und einer Empfehlung.
- Wenn ich mitten in der Arbeit Zusatzwünsche schicke: kurz einordnen, sinnvoll einplanen, weitermachen.

## 2. Das Projekt
- **ECHOFALL** (Codename im Code noch „GIG“): atmosphärischer Ego-Survival-Shooter. Alpen, Winter 2048. Eine KI namens **AEGIS** hat die Maschinen übernommen, sie jagen die letzten Menschen. Ton Richtung Terminator, aber eigenständig, USK 16.
- Hauptfigur **Daniel Keller**. Wichtige Figuren: **Elena Voss** (Sanitäterin), **Marcus**, **Emma** (ihr Funkspruch kommt aus einem seit November stillstehenden Zug). Das **ECHO-Gerät** stört Maschinen (Impuls friert sie kurz ein).
- Erste Region: **Grayford**, verregneter Bahnhof in der Dämmerung (Zielbild: `public/station.png` – rostiges Dach, nasser Bahnsteig, Oberleitung, Zweibein-Wächter mit Suchscheinwerfer, Berge, Fichten, Kirchturm, rote Waggons).
- Repo: https://github.com/Tabsi1998/echofall (privat), Branch `main`.

### Technik
- **Three.js 0.187** (TypeScript-Module, esbuild-Bundle), **Colyseus 0.18** Server (solo und Koop bis 8 Spieler), Node 24.
- Render: Three-eigener EffectComposer (RenderPass oder N8AOPass → UnrealBloomPass → OutputPass mit AgX → eigener Grade-Shader → SMAA). **Nicht** die `postprocessing`-Bibliothek für Bloom verwenden (Artefakte unter r187).
- Struktur: `src/render` (pipeline, lights = Lichtpool, sky, quality = Profile), `src/world` (station, nature mit ez-tree-Fichten + Impostoren, atmo = Regen/Spritzer/Nebel/Lampenspiegelungen, dressing = Ausstattung/Lichter), `src/actors` (human = Rocketbox-Menschen, walker = Zweibein-Wächter mit IK, viewmodel = Ego-Arme mit ECHO), `src/sim.ts` (Spiellogik, läuft auf Server und Client), `src/client.ts` (UI, Eingabe, HUD, Dialoge), `src/server.ts`.
- Assets: Microsoft Rocketbox (MIT) für Menschen, Poly Haven (CC0) für Texturen/Props, ez-tree (MIT) für Bäume. Pipeline in `tools/assets/` (Blender headless: FBX→GLB mit Retargeting; gltf-transform: meshopt + WebP).
- Dev-Hooks mit `?dev=1`: `GIGDEV.cam/bot/state/face/botpos`, `window.GIGSCENE`, `GIGRAW`.

## 3. Einrichtung auf diesem PC
1. Prüfen/installieren: Git, **Node.js 24 LTS**, GitHub CLI `gh` (angemeldet als Tabsi1998). Frag mich, bevor du etwas systemweit installierst.
2. `npm ci`, `npm run build`, `npm test` (6 Tests müssen grün sein), `npm start` → http://127.0.0.1:3100.
3. Für Bilder/Videos: Playwright als Dev-Abhängigkeit (`npm i -D playwright` + `npx playwright install chromium`) oder `PW_PATH` setzen. Skripte: `tests/shots.cjs` (Ansichten + FPS, Variablen `GIG_URL`, `GIG_VIEWS`, `GIG_EVAL`, `GIG_WAIT`, `GIG_WARM`, `GIG_Q`) und `tests/tour.cjs` (Rundgang mit Tastatur/Maus als Video).
4. Für 3D-Assets später **Blender 5.x portabel** in einen Werkzeugordner außerhalb des Repos (nicht ins Repo).
5. Lege `scripts/local_check.py` an (Build + Tests + einfache Geheimnis-Suche), das vor jedem Push grün sein muss.
6. Miss einmal alle Grafikprofile (Niedrig/Mittel/Hoch/Ultra) auf meiner Grafikkarte und notiere die Werte in `docs/LEISTUNG.md`.

## 4. Stand: 0.3.0-dev, Meilenstein 1 „Bahnsteig Grayford“ fertig
- Neu gebauter Bahnsteig mit Dach, Gleisfeld, Oberleitung, Waggons, Wald, Bergen, Regen, Nässe, Nebel, Lampen-Lichtpool.
- Elena mit echten Rocketbox-Animationen (Retarget: Welt-Rotationen direkt kopieren), Gespräch in der Welt, Blick dreht sich zu ihr.
- Zweibein-Wächter: IK-Beine, Schrittplanung, Suchscheinwerfer mit sichtbarem Lichtkegel, KI Patrouille → Sicht → Jagd → Suche mit Umsehen → Patrouille.
- Ego-Arme (nur Unterarme) mit ECHO-Gerät, Display und Rückstoß beim Impuls (Q/G).
- Leistung (Intel UHD, 1600×900, Profil Niedrig): 31–40 FPS.

### Bekannte Mängel
- Wächter-Körper noch kastig, Kniestellung von der Seite unnatürlich → echtes Blender-Modell nötig.
- Waggons zu flach. Elena ohne Gehen, Lippenbewegung, Stimme.
- Kein Ducken/Springen; Gleisbett nur über die Rampe erreichbar.
- Profile Mittel bis Ultra, Koop-Test und Gamepad noch nicht geprüft.
- Ego-Arm-Pose nur grob abgestimmt.

## 5. Festgelegte Entscheidungen (nicht neu erfragen)
- Three.js bleibt. Später zusätzlich **Desktop-Version** (Electron oder Tauri) mit höheren Grafikstufen und **Crossplay** über denselben Server. WebGPU-Renderer prüfen, wenn er Vorteile bringt.
- Assets nur **CC0, CC-BY, MIT**. Jedes Fremd-Asset in `public/CREDITS.md` mit Quelle, Datum, Urheber, Lizenz, Änderungen. Kein Mixamo. KI-erzeugte Assets erlaubt, wenn Lizenz und Qualität passen.
- Menschen realistisch: natürliche Haltung, nie T-Pose, Blick, Blinzeln, Gesten. Stimmen später mit **Piper-TTS** (Lizenz der Stimme prüfen).
- Gegner **nur Maschinen**: 6 Klassen × 3 Varianten (Späher-Drohne, Vierbeiner, Humanoid, Zweibeiner, schwerer Läufer, Riese/Boss). KI mit Sicht, Gehör, Suche, Gruppen, Verstärkung, Schwachstellen.
- Waffen realistisch wirkend, eigene Designs, modular mit Aufsätzen (Optik, Dämpfer, Lampe/Laser, EMP-/Hack-Aufsatz, Munitionstypen), dazu ECHO und EMP-Störgeräte.
- Welt: 8 Hub-Regionen, ~20 h Spielzeit, 4 Enden, Lager/Crafting/Fähigkeiten, dynamisches Wetter und Tageszeit. AEGIS spricht trocken, ruhig, unheimlich.
- Steuerung Shooter-Standard und frei belegbar. Minimal-HUD. Optionen für Grafik, Steuerung, Audio, Barrierefreiheit.
- Grafikprofile Niedrig (Intel-Onboard, 30 FPS) bis Ultra (dedizierte GPU, 60 FPS). Jede größere Grafikänderung mit Messung vorher/nachher.
- Reihenfolge: Solo → Koop → später **Team-Deathmatch** als eigener Modus → Online-Hosting (mache ich selbst, du bereitest es vor: `GIG_ORIGINS`, Dockerfile/Anleitung, HTTPS-Hinweise).

## 6. Arbeitsregeln
- Pro Aufgabe: **Issue** → Branch `feat/<nr>-<kurz>` oder `fix/<nr>-<kurz>` von aktuellem `main` → Code → `scripts/local_check.py` grün → Bilder/Video → **PR gegen `main`**. Commit- und PR-Titel **Englisch**, PR-Text **Deutsch** mit `Closes #n`, Abschnitte „Geprüft“ und „Nicht geprüft“.
- README, CHANGELOG und CLAUDE.md im selben PR aktuell halten. Version nach SemVer (neuer Meilenstein = Minor).
- Code einfach und gezielt, nur was die Aufgabe verlangt. Keine Geheimnisse, Passwörter oder Server-Daten ins Repo. Keine fremden Server oder Systeme anfassen.
- Große Dateien: Quell-Assets (`assets-src/`) nicht ins Repo, nur optimierte Ergebnisse in `public/assets`. Einzeldateien unter 50 MB; wenn es mehr wird, Git LFS vorschlagen.
- Jede Abnahme mit: Ingame-Screenshots (gleiche Kamerapunkte wie vorher), FPS je Profil, kurzem Video, Vergleichsseite `shots/vergleich.html` (nicht im Repo).

## 7. Qualitätsmaßstab
- Ziel ist der Eindruck eines echten Spiels: Licht, Nässe, Nebel, Materialien (PBR), glaubwürdige Proportionen, natürliche Animationen, Ton.
- Alles, was der Spieler oft sieht (Startbildschirm, Hände, Waffe, Menschen, Wächter), bekommt die höchste Sorgfalt.
- Lieber weniger, aber hochwertig, als viel und billig. Wenn etwas noch nicht gut genug ist, sag es offen und schlag den Weg vor.

## 8. Aufgaben in dieser Reihenfolge
1. **Interaktiver, bewegter Startbildschirm** (statt Standbild):
   - Echtzeit-3D-Szene am verregneten Bahnsteig in der Dämmerung, langsame Kamerafahrt, die auf die Maus reagiert (leichtes Parallax).
   - Der Wächter stapft im Hintergrund vorbei, sein Suchscheinwerfer streift durch Regen und Nebel; Blitz/Wetterleuchten gelegentlich.
   - **ECHOFALL**-Logo eigenständig gestaltet, flackert wie ein gestörtes Funksignal (Glitch, Scanlines dezent), Emmas Funkspruch als leise Tonfetzen.
   - Menü (Fortsetzen, Neues Spiel, Koop, Einstellungen, Credits) mit sauberen Hover-/Übergangsanimationen, Tastatur und Gamepad bedienbar, flüssiger Übergang ins Spiel.
   - Ambient-Ton (Regen, Wind, fernes Stampfen) und Musik-Stimmung; Lautstärke in den Einstellungen.
   - Läuft auch im Profil Niedrig flüssig.
2. **Umbenennung im Spiel auf ECHOFALL**: Titel, Logo, Favicon, Texte, Speicher-Schlüssel mit Übernahme alter Spielstände.
3. **Meilenstein 2**:
   - Echtes Wächter-Modell in Blender (Teile, Gelenke, Kolben, Kabel, PBR, Kantenabrieb), Knie- und Fußstellung natürlich, Schrittgeräusche.
   - Bewegung: Ducken, Springen, Klettern auf Kanten, Lehnen.
   - Erste Waffe (Pistole) mit Aufsätzen, Nachladen, Trefferwirkung an Maschinen-Schwachstellen.
   - Elena: Gehen, Gesten, Blinzeln, Lippenbewegung, Stimme (Piper).
   - Verbesserte Waggons und Ego-Arm-Pose.
4. **Story-Dokument** zur Freigabe: 16 Kapitel, 8 Hubs, Figurenbögen, AEGIS, 4 Enden, Nebenmissionen, Roboter-Roster 6×3.
5. Danach: Koop nachziehen, Audio-Landschaft, Wetter/Tageszeit, Draisine, Grayford-Hub vollständig, Team-Deathmatch-Modus, Desktop-Version mit Crossplay, Online-Hosting-Vorbereitung.

Zum Start: bestätige mir kurz, was du gelesen hast und wie der Build auf meinem PC läuft (mit FPS je Profil). Leg dann das Issue für Aufgabe 1 an, zeig mir einen kurzen Entwurf (Skizze oder erste Ingame-Bilder) und setz ihn um.

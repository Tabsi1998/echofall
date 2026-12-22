# Menümusik: Auswahl zum Anhören (#104)

Stand 22.12.2026. Die jetzige Menümusik ist rechnerisch erzeugt (`tools/audio/build_menu.py`) und wirkt laut Fabian (15.12.2026) traurig und billig. Gesucht: freie Orchester-/Trailer-Stücke (CC0 oder CC-BY), im Menü getragener Einstieg und dann Aufbau, im Spiel nur leise Spannung.

**Noch nichts geladen.** Die Stücke kommen erst nach Fabians OK ins Repo. Lizenzen unten sind auf den Quellseiten am 22.12.2026 nachgelesen (Nr. 1–3 abends ein zweites Mal gegengeprüft: Lizenz, Urheber, Dateiart). Issue #104 bleibt offen, bis Fabian die Auswahl abgenommen hat; der PR verweist deshalb nur mit `Refs #104` darauf.

## Vorschläge

| # | Stück | Urheber | Lizenz | Charakter (laut Quelle) | Datei an der Quelle | Anhören |
|---|---|---|---|---|---|---|
| 1 | The Great Sea | Scott Buckley | CC-BY 4.0 | groß, weit; beginnt mit einem bittersüßen Solo-Cello und wächst zum vollen Orchester | MP3 | https://www.scottbuckley.com.au/library/the-great-sea |
| 2 | Ashbringer (Epic Main Menu Theme) | William Hector | CC-BY 4.0 | düster-episch, filmisch, als Hauptmenü-Thema gedacht | WAV | https://opengameart.org/content/ashbringer-epic-main-menu-theme |
| 3 | A Legend Will Rise (Orchestral) | CodeManu | CC0 | kurzes Orchesterstück, Schlagwörter episch/Menü | MP3 | https://opengameart.org/content/a-legend-will-rise-orchestral |

Ersatz, falls keins passt:

| Stück | Urheber | Lizenz | Charakter | Anhören |
|---|---|---|---|---|
| Generic trailer music | Emma_MA | CC0 | dramatische Trailer-Musik | https://opengameart.org/content/generic-trailer-music |
| Production Theme Intro [Epic Orchestra] | nene | CC0 | episches Intro/Abspann | https://opengameart.org/content/production-theme-intro-epic-orchestra |
| White Dawn | Scott Buckley | CC-BY 4.0 | aufbauend, viel Schlagwerk, steigende Streicher | https://www.scottbuckley.com.au/library/white-dawn |

## Empfehlung

- **Menü: Nr. 1 „The Great Sea“.** Passt am genauesten zu „getragener Einstieg, dann Aufbau“ (Cello allein → volles Orchester). Haken: nur als MP3 zu haben, und Scott Buckleys Bedingungen (siehe unten).
- **Zweite Wahl: Nr. 2 „Ashbringer“.** Dunkler, näher an der Stimmung von ECHOFALL, und als WAV verfügbar (bessere Ausgangsqualität für die Umwandlung nach Opus).
- **Im Spiel (leise Spannung):** Kein eigenes Stück nötig. Vorschlag: ein ruhiger Abschnitt aus dem gewählten Stück (Einstieg ohne Schlagwerk), stark leise und mit Tiefpass, als Schleife. Ein eigenes Spannungsstück suche ich, falls Fabian das lieber hat.

## Bedingungen, die Fabian kennen sollte

- **CC-BY 4.0** (Nr. 1, 2): Namensnennung im Spiel nötig (Credits-Fenster), z. B. „'The Great Sea' by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au“ bzw. „Ashbringer by William Hector, CC-BY 4.0“.
- **Scott Buckley zusätzlich** (Seite „Using This Music“): Musik nicht einzeln weiterverkaufen oder auf Streaming-Seiten hochladen, nur zusammen mit anderen Medien (Spiel, Film) nutzen, nicht bei Content ID o. Ä. anmelden; Namensnennung bei YouTube in der Beschreibung. Wenn das Repo öffentlich ist, liegt die Datei dort einzeln abrufbar – im Spielordner ist das üblich, aber Fabian sollte das bewusst entscheiden.
- **CC0** (Nr. 3): keine Bedingungen, Nennung trotzdem in `public/CREDITS.md`.

## Ablauf nach dem OK

1. Gewählte Datei laden (Rohdatei nach `assets-src/`, nicht ins Repo), Lizenzseite als `public/licenses/<quelle>.txt` ablegen.
2. Schnitt in `tools/audio/build_menu.py`: Einstieg und Aufbau als Menü-Schleife, leiser Ausschnitt für das Spiel; Ausgabe als Opus in `public/assets/audio/`.
3. `src/audio/menu.ts` auf das neue Stück umstellen (Einstieg getragen, Aufbau nach einigen Sekunden), Pegel gegen Regen messen wie bisher (`tests/menu_sound.cjs`).
4. Eintrag unter „Musik“ in `public/CREDITS.md` (Quelle, Datum, Urheber, Lizenz, Änderung) und Namensnennung im Credits-Fenster.

# Changelog

## [Unreleased] – 0.4.0 „Erster Eindruck“
### Behoben
- Wächter-Feinschliff nach eigenem Durchspielen: Er bemerkt einen aus der Nähe (6 m) auch von hinten, trifft aber weniger hart (5 statt 7 je Schuss, Tritt 20, Pause 1,8 s) – im Offenen hält man rund 20 s statt 10 s durch.
- Ego-Arme: Die linke Hand kommt nicht mehr alle halbe Minute leer ins Bild (Animation auf die ruhige Phase begrenzt).
- Schaltwarte lesbar: drei gedimmte Anzeigen statt des grellen Streifens, kein Gras mehr im Stellwerk.
- Wächter lief bei Jagd und Suche durch Requisiten, auf der Patrouille schnitt er die Ecke der abgestellten Wagen (#86). Er bewegt sich jetzt mit Kollision (Radius 1,3 m) und findet über ein Laufgitter um Wagen herum.
- Weiße Welt bei langsamer Leitung: Das Spiel wartet jetzt, bis alle Texturen geladen sind, und zeigt den Fortschritt.

### Neu
- Steuerung frei belegbar (#50): Unter Einstellungen › Tasten und Maus bzw. › Gamepad jede Aktion auswählen und die neue Taste drücken (auch Maustasten 1–5). Eine schon belegte Taste tauscht mit der alten, nichts bleibt doppelt. Esc, Strg und Start sind fest. „Standard wiederherstellen“ je Liste.
- Komplett mit Gamepad spielbar (#50): linker Stick läuft, rechter Stick sieht um (Empfindlichkeit und Umkehren einstellbar), A springt, B duckt, X benutzt und hält, Y wechselt die Waffe, LT zielt, RT schießt bzw. löst ECHO aus, LB Impuls, RB Scan, R-Stick drücken wechselt den ECHO-Modus, Kreuz hoch Erste Hilfe, runter nachladen, links/rechts lehnen, Select Karte, Start Pause. Im Gespräch wählt das Kreuz die Antwort, A nimmt sie. Hinweise im Bild zeigen die Tasten des zuletzt benutzten Geräts.
- Maus: Senkrechte umkehrbar. Neue Tastatur-Aktionen: V wechselt den ECHO-Modus, X die Waffe.
- Darstellung (#50): Sichtfeld 60–100°, Kamerawackeln Voll/Gering/Aus (Wippen, Schritt, Treffer-Ruck, Landen; bei reduzierter Bewegung aus), Bewegungsunschärfe bei schnellen Drehungen (Standard aus), Farbschwäche-Hilfen Rot-Grün und Blau-Gelb (Warnfarbe, Treffer-Rand, Marken), Schriftgröße Normal/Groß/Sehr groß.
- Anzeige über das Implantat (#59): schmale, kühle Anzeige statt festem HUD. Die Munition steht als Leuchtanzeige hinten auf der Pistole, der ECHO-Stand auf dem Gerät (in der Anzeige nur noch, wenn eingeschaltet). Jedes Element (Ziel, Richtung, Radar, Vitalwerte, Munition/ECHO, Ausrüstung, Hinweise, Fadenkreuz, Störungen) ist einzeln abschaltbar.
- MORPHEUS stört das Implantat: Je näher und wacher der Wächter, desto stärker flackert und verrutscht die Anzeige, mit Knistern. Bei starker Störung tauchen falsche Ziele auf dem Radar und im Bild auf („SIGNAL ?“), selten blitzt ein Traumbild auf. Treffer und der eigene Impuls stören kurz. Bei reduzierter Bewegung oder abgeschalteten Störungen bleibt alles ruhig.
- Hinweise, Pausenhilfe, Fundstück-Karten, Knöpfe und Funksprüche nennen die Taste laut aktueller Belegung bzw. den Gamepad-Knopf statt fester Tasten. Im Gespräch springt A nicht mehr, Schießen verhält sich mit Maus und Tastatur gleich.
- Tod: Statt des stillen Neustarts kommt ein Traumbild mit der Stimme von MORPHEUS (drei Zeilen), danach steht man wieder am Kontrollpunkt und Elena meldet sich.
- Stimme von MORPHEUS mit Piper (Stimme Thorsten, CC0) und eigene Störklänge aus `tools/audio/build_morpheus.py`. Logiktests `tests/controls.test.mjs`, `tests/implant.test.mjs`; Browserprüfungen `tests/implant_check.cjs` (Vergleichsbilder, Video von Störung und Tod) und `tests/pad_check.cjs` (Gamepad und Umbelegen).
- Tastenbelegung: Lehnen auf Q (links) und E (rechts). Benutzen, Halten und die erste Antwort liegen jetzt auf F, der Impuls auf G. Geschossen wird nur noch mit der linken Maustaste.
- Spieler-Geräusche (#26): Nach dem Rennen hört man den eigenen Atem, er beruhigt sich in einigen Sekunden. Kleidung raschelt beim Ducken, Aufstehen, Lehnen und Loslaufen. Landen hat einen eigenen Aufsetzer, lauter nach tieferem Fall.
- Waffenklang (#19): Der Schuss hat einen Nachhall je Umgebung – im Freien kommt der Widerhall spät von den Bergen, unter dem Bahnsteigdach flattert er kurz und hart, im Depot ist er dicht und dumpf. Die Hülse fällt hörbar auf Pflaster, Holz oder (leiser) Schotter.
- Wächter-Klang (#15): Jeder Schritt entlastet hörbar die Hydraulik, Scheinwerfer und Aggregat summen aus der Nähe (in der Jagd lauter). Zustandswechsel haben eigene Töne: Signalhorn bei erfasstem Ziel, drei fragende Töne beim Suchen, zwei fallende bei Entwarnung.
- Alle 18 Klänge selbst erzeugt (`tools/audio/build_foley.py`); Prüfung der Auslösung: `tests/sound_check.cjs`.
- ECHO-Scan (#25): Taste T (oder Scan-Modus am Gerät und Linksklick) schickt eine Welle los. Ist der Wächter näher als 45 m, zeigt das Gerät ihn 8 Sekunden lang auch durch Wände: Marken auf Sensor, Kühler und Gelenken, eine Marke über dem Rumpf und sein Sichtkegel als Fächer am Boden. Kostet 20 Energie, 1,5 s Abklingzeit.
- Preis des Scans: Näher als 28 m bemerkt der Wächter das Signal und sieht am Ort des Senders nach.
- Impuls und Scan teilen sich den Akku. Der Modus steht auf dem Gerät (IMPULS / SCAN); Taste 1 mit dem Gerät in der Hand oder das Mausrad (Impuls → Scan → Pistole) wechseln ihn.
- Neue Klänge für Scan, Fund und Moduswechsel (`tools/audio/build_echo.py`). Logiktests in `tests/echo.test.mjs`, Prüfung mit echten Tasten: `tests/echo_check.cjs`.
- Bewegung (#16): Ducken mit C (umschalten oder halten, einstellbar): man geht langsam und leise, der Wächter sieht einen erst ab 12 m statt 17 m und hört einen erst ab 3 m statt 6 m, Bänke decken, die Pistole streut weniger. Wer rennt, ist dagegen auf 9 m zu hören.
- Lehnen mit Y (links) und X (rechts): Blick und Mündung rücken bis 45 cm zur Seite, der Körper bleibt in Deckung – so schießt man an Stützen und Wagenecken vorbei. In Wände lehnt man nicht hinein.
- Hochziehen: Leertaste an der Bahnsteigkante zieht einen aus dem Gleisbett hoch (0,6 s, Blick nickt zur Kante, die Hände sind kurz weg) statt des Hopsers. Auf freier Fläche springt man wie bisher.
- Landen federt den Blick ein, je tiefer der Fall.
- Logiktests in `tests/move.test.mjs`, Prüfung mit echten Tasten: `tests/move_check.cjs`.
- Erste Waffe (#17): Jonas hat eine Pistole. Taste 2 (oder Mausrad) zieht sie, 1 holt das ECHO-Gerät zurück. Linksklick oder F schießt, Rechtsklick zielt über Kimme und Korn (Bild rückt heran, Maus wird feiner), R lädt nach. 8 Patronen im Magazin, 16 in Reserve, eine Schachtel mit 8 liegt auf der Werkbank im Depot. Rückstoß in Hand und Blick, Verschluss läuft zurück, Mündungsfeuer leuchtet Hand und Umgebung kurz an, Leuchtspur, Einschlag mit Funken. Leeres Magazin klickt und lädt von selbst nach. Mit dem Gerät in der Hand löst der Linksklick den Impuls aus.
- Trefferzonen am Wächter (#18): Die Panzerung lässt Kugeln mit Querschläger abprallen (fast kein Schaden). Der Sensorkopf blendet ihn für 3 s (er sieht und schießt nicht, das Licht flackert), ein Beingelenk lässt ihn 6 s hinken, das leuchtende Kühlergitter am Rücken trifft am härtesten. Bei Treffern an Schwachstellen taumelt er, helle Funken sprühen, ein Trefferzeichen erscheint am Fadenkreuz (gold = Schwachstelle, grau = Panzerung). Ist die Panzerung aufgebraucht, fährt er herunter, sackt in die Knie und raucht; nach 60 s startet MORPHEUS ihn mit halber Panzerung neu. Marcus meldet beides per Funk.
- Jeder Schuss ist laut: Im Umkreis von 34 m kommt der Wächter nachsehen.
- Im Koop rechnet der Server Munition, Schussfolge und Treffer; Schüsse der Mitspieler sind zu sehen und zu hören.
- Eigene Klänge für Schuss, Leerklick, Nachladen, Ziehen, Abpraller, Schwachstellen-Treffer, Ausfall und Neustart aus `tools/audio/build_gun.py` (rechnerisch erzeugt).
- Logiktests in `tests/gun.test.mjs`, Prüfung im echten Spiel mit Tasten und Maus: `tests/gun_check.cjs`.
- Schnellerer Start über das Netz: Große Texturen laden zuerst als 1K-Fassung, die scharfe 2K-Fassung kommt bei hoher Grafik im Hintergrund nach. Niedrig und Mittel bleiben bei 1K.
- Interaktion live statt Pausen-Fenster (#91): Das Gespräch mit Elena läuft als Untertitel mit kleiner Antwortauswahl im HUD (Tasten 1/2/3, E nimmt die erste), die Welt läuft weiter, man kann sich umsehen, Elena spricht und schaut einen an. Weggehen beendet das Gespräch.
- Tor, Energiezellen, Schaltwarte und Funkmast werden mit gehaltenem E bedient: Ring ums Fadenkreuz, die Hand streckt das ECHO-Gerät zum Objekt („KOPPELN“ im Display), dazu ein eigener Klang. Das Tor ruckelt an und rollt hoch, die Zelle hört auf zu kreisen und hebt sich aus der Halterung, am Pult legen sich Hebel um und Leuchten zeigen die versorgten Leitungen, am Mast blinkt das Warnlicht schneller und der Sendehebel legt sich um.
- Stromverteilung in der Schaltwarte als Auswahl im HUD nach dem Hochfahren, ohne Pause.
- Ziel im Blick: Name und Taste stehen über dem Objekt, das Objekt leuchtet dezent auf.
- Fundstücke (Zugprotokoll, Tonband, Sanitätstasche) erscheinen als Einblendung am rechten Rand, nachlesen weiter im Journal.
- Nach dem Senden am Mast sieht und hört man kurz das Signal, dann erst kommt das Ende.
- Eigene Klänge für Halten, Zelle, Schalter, Senden und Fundstück aus `tools/audio/build_interact.py` (rechnerisch erzeugt).
- Rundgang-Test `tests/tour.cjs` spielt Kapitel 01 jetzt bis zum Ende und meldet Fehler mit Exit-Code; Logiktests in `tests/live.test.mjs`.
- Der Wächter kämpft mit Waffe statt hinzulaufen (#90): Sieht er dich (Sichtlinie, Wände, Wagen und Stützen decken), dreht er sich zu dir, warnt 0,8 s lang (Sensor glüht rot, roter Zielstrahl, ansteigender Ton) und feuert eine Salve aus vier Schüssen mit Mündungsfeuer und Leuchtspur. Treffer hängen von Abstand und Bewegung ab, hinter Deckung trifft nichts; Kugeln schlagen mit Funken, Staub und Klang in Wagen, Wänden und Boden ein. Er hält 8–14 m Abstand, weicht zurück, wenn man ihm zu nahe kommt, und rückt nur ohne Sichtlinie nach. Getreten wird nur, wer ihm direkt vor die Füße läuft.
- Treffer-Rückmeldung: roter Rand auf der Seite des Schützen, kurzer Ruck der Kamera, Treffer-Ton; Vorbeiflug knapp am Kopf ist hörbar. Marcus erklärt beim ersten Mal per Funk, was die rote Warnung bedeutet.
- Nach dem Ausschalten 4 s Schutz am Startpunkt, damit man nicht sofort wieder unter Beschuss steht.
- Eigene Kampfklänge (Schuss in drei Varianten, Warnton, Einschläge, Vorbeiflug), rechnerisch erzeugt mit `tools/audio/build_combat.py`.
- `tests/fight_check.cjs`: Begegnung als Video mit Bildern (Warnung, Salve, Deckung, Treffer, Impuls), aus eigener Sicht und von der Seite mit Testfigur (`ECHODEV.decoy`).
- Springen mit der Leertaste. Vom Bahnsteig kommt man jetzt überall ins Gleisfeld hinunter (man fällt), zurück geht es mit einem Sprung an der Kante oder über die Rampe.
- Bahnhofsgebäude mit Tiefe statt glatter Wand: Fenster sitzen in Laibungen mit Steingewänden und Sohlbänken, dazu Sockel, Gesimse mit Zahnschnitt, Lisenen, Eckquader, Sparrenköpfe, Dachrinnen, Fallrohre und Kamine. Fenster jetzt auch zur Hofseite und in den Giebeln.
- Bahnsteigdach aus echtem Wellblech (von unten sichtbar) mit gezackter Zierblende an der Traufe.
- Wächter als echtes Modell statt Kisten: Rumpf mit Silhouette, Seitenpanzer, Lufteinlässe, glühender Kühler am Rücken, Sensorkopf mit Nebenaugen, Krallenfüße, Gelenke mit Schrauben. Abgeriebene Kanten, Schmutz in Ecken und an den Füßen, nasser Lack.
- Sparsame Fassung des Wächters (rund 5.000 statt 46.000 Dreiecke) für das Profil Niedrig.
- Eigene Schritte je Untergrund: Pflaster auf dem Bahnsteig, Schotter im Gleisfeld, Holz in Innenräumen, je drei Varianten.
- Tropfen an der Dachkante des Bahnsteigs (nur aus der Nähe hörbar) und leises Singen der Oberleitung im Gleisfeld.
- Menü-Ton: erste eigene Musikstimmung in d-Moll (dunkle Fläche, tiefe Schläge, Klavier-Thema), dazu Regen und Gewitter wie im Spiel, Funkstörungen als Emmas Signal und Töne beim Wählen, Bestätigen und Zurück. Startet nach der ersten Eingabe, blendet beim Spielstart aus. Alles über die Regler Musik, Umgebung, Stimmen und Effekte steuerbar.
- `tools/audio/build_menu.py` erzeugt Musik, Menü-Töne und Funkstörungen rechnerisch (keine fremden Aufnahmen).
- Alle sichtbaren Texte liegen in `src/text/de.ts` (185 Schlüssel). Im Code stehen nur noch Schlüssel; Englisch lässt sich als zweite Datei ergänzen. Gesprochene Zeilen haben eine feste ID für die spätere Tonaufnahme.
- Hauptmenü neu: Fortsetzen (mit Spielzeit), Neue Geschichte, Koop, Einstellungen, Credits. Einträge erscheinen gestaffelt, die Auswahl gleitet mit Markierung.
- Bedienung komplett ohne Maus: Pfeiltasten, Enter, Esc; Gamepad mit Steuerkreuz/Stick, A, B und Start (Pause).
- Einstellungen als eigenes Fenster: Grafikqualität, Lautstärke je Kanal als Regler, Mausempfindlichkeit, Untertitelgröße, reduzierte Bewegung.
- Credits im Spiel, gelesen aus `public/CREDITS.md`.
- Übergang ins Spiel: Das Menü weicht, die Kamera fährt an Jonas heran, kurze Schwarzblende statt hartem Schnitt.
- Docker: `Dockerfile`, `docker-compose.yml`, `install.sh` (ein Befehl nach dem Klonen) und `update.sh` (neuen Stand holen, neu bauen, neu starten). Einstellungen in `.env`.
- Umbenennung im Spiel: überall ECHOFALL, die Hauptfigur heißt Jonas Falk. Spielstände, Einstellungen und Grafikprofil aus älteren Versionen werden beim ersten Start übernommen (`gig.*` → `echofall.*`), die alten Einträge bleiben liegen.
- Entwicklerhaken heißen `ECHODEV`, `ECHOSCENE`, `ECHORAW`; Umgebungsvariablen `ECHOFALL_*`. Die alten Namen gelten weiter und geben einen Hinweis aus.
- ECHOFALL-Logo „Funksignal“: eigenes Schriftbild aus Linien, das O ist der ECHO-Ring. Einzelne Buchstaben fallen kurz aus, der Ring pulst, eine Störlinie wandert durch. Ruht bei „reduzierte Bewegung“ und lässt sich in den Einstellungen abschalten.
- Tab-Symbol, App-Symbole (32, 180, 192, 512 px) und Web-Manifest; Seitentitel heißt ECHOFALL
- Hauptmenü: Logo statt „GIG / Extinction Protocol“, das Kapitel steht als Zeile darunter
- `tools/brand/build_logo.mjs` erzeugt Logo und Symbole
- Jonas steht im Hauptmenü rechts vorn an der Bahnsteigkante, von hinten: nasse Regenjacke, Rucksack mit Schlafrolle und Emmas Plüschhase, der am Rucksack baumelt. Er atmet, verlagert das Gewicht und sein Kopf folgt dem Wächter.
- Hauptmenü als lebende Szene: Die Welt lädt schon im Menü und läuft dahinter, Kamera unter dem Bahnsteigdach mit langsamer Fahrt und leichtem Mitgehen mit der Maus, der Wächter stapft im Gleisfeld auf und ab. Bis alles geladen ist, steht das bisherige Standbild.
- Wetterleuchten im Menü und im Spiel: Der Himmel flackert kurz auf, Bäume und Berge stehen als Silhouette davor; der Donner folgt je nach Stärke nach 1 bis 3 Sekunden
- `tests/menu_check.cjs`: prüft die Menü-Szene in allen Grafikprofilen (FPS, Wächter, Maus, Wetterleuchten, Start und Rückkehr)
- Klangkulisse Grayford aus echten Aufnahmen: Regen in drei Schichten (im Freien, unter dem Blechdach, in Räumen) mit Überblenden je Standort, Wind, Donner in drei Varianten, ferne Glocke
- Wächter-Schritte als schwerer Aufprall in vier Varianten plus Antrieb aus der Nähe; echte Klänge für Impuls, Tor, Treffer und Funk
- `tools/audio/build_grayford.py` schneidet die Spielklänge aus den Rohaufnahmen; `tests/audio_tour.cjs` prüft die Zonen und nimmt einen Rundgang mit Ton auf
- Audio-Engine `src/audio/`: Busse Umgebung, Effekte, Stimmen, Musik mit eigenem Regler, Begrenzer am Ausgang, Aufnahmen mit Varianten, Schleifen mit Überblenden
- Einstellungen: Lautstärke je Bus in 25-%-Stufen, gespeichert; alte Schalter „Ton“/„Stimme“ werden übernommen
- `tests/audio_check.cjs`: Prüfung der Audio-Engine im Browser (Pegel, Regler, Knackser)
- Lizenzregel für Ton erweitert (lizenzfreie Spiel-Lizenzen), CREDITS mit Abschnitten für Geräusche, Musik, Stimmen und Schriften
- `scripts/local_check.py`: lokale Prüfung vor jedem Push (Build, Tests, Geheimnis-Suche)
- Issue-Vorlagen (Fehler, Wunsch) und PR-Vorlage
- `docs/LEISTUNG.md`: Messwerte aller Grafikprofile auf der RTX 5080 in 900p, 1440p und 4K
- `tests/shots.cjs`: `GIG_SIZE` (Auflösung) und `GIG_UNCAP` (ohne Bildratenbegrenzung), Bildzeit in ms im Bericht
### Entfernt
- Synthetische Platzhaltertöne (Rauschen, Sinustöne) und die Sprachausgabe des Browsers. Stimmen und eigene Schritte fehlen noch.
### Behoben
- Ego-Arme standen in den ersten Bildern nach dem Einblenden in einer falschen Pose
- CREDITS: Spalte „Art“ gefüllt; Schrift Anton (OFL) nachgetragen

## [0.3.0-dev] - 2026-12-14
### Neu
- Meilenstein 1 „Bahnsteig Grayford“: Welt, Render-Pipeline (AgX, AO, Bloom, Nebel, Regen), Elena mit Rocketbox-Animationen, Zweibein-Wächter mit IK, Ego-Arme mit ECHO-Gerät
- Wächter-KI Patrouille, Sichtkegel, Jagd, Suche mit Umsehen
- Lichtpool und Baum-Impostoren: 31–40 FPS auf Intel UHD (Profil Niedrig)
- Rundgang-Test mit Videoaufnahme, Screenshot-/FPS-Skript
- Server: erlaubte Herkünfte per `GIG_ORIGINS`, Heimnetz-Modus mit Host `0.0.0.0`

### Entfernt
- Mint-Modelle, alte globale Skripte (graphics.js, scans.js …), interner Installer

## [0.2.0]
- Spielbarer Prototyp (Box-Geometrie), Colyseus-LAN

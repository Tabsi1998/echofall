# Changelog

## [Unreleased] – 0.4.0 „Erster Eindruck“
### Neu
- Audio-Engine `src/audio/`: Busse Umgebung, Effekte, Stimmen, Musik mit eigenem Regler, Begrenzer am Ausgang, Aufnahmen mit Varianten, Schleifen mit Überblenden
- Einstellungen: Lautstärke je Bus in 25-%-Stufen, gespeichert; alte Schalter „Ton“/„Stimme“ werden übernommen
- `tests/audio_check.cjs`: Prüfung der Audio-Engine im Browser (Pegel, Regler, Knackser)
- Lizenzregel für Ton erweitert (lizenzfreie Spiel-Lizenzen), CREDITS mit Abschnitten für Geräusche, Musik, Stimmen und Schriften
- `scripts/local_check.py`: lokale Prüfung vor jedem Push (Build, Tests, Geheimnis-Suche)
- Issue-Vorlagen (Fehler, Wunsch) und PR-Vorlage
- `docs/LEISTUNG.md`: Messwerte aller Grafikprofile auf der RTX 5080 in 900p, 1440p und 4K
- `tests/shots.cjs`: `GIG_SIZE` (Auflösung) und `GIG_UNCAP` (ohne Bildratenbegrenzung), Bildzeit in ms im Bericht
### Entfernt
- Synthetische Platzhaltertöne (Rauschen, Sinustöne) und die Sprachausgabe des Browsers. Bis zur Klangkulisse (#6) ist das Spiel still.
### Behoben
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

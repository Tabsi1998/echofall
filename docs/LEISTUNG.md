# Leistung

Messwerte je Grafikprofil. Jede größere Grafikänderung wird hier vorher und nachher eingetragen.

## Messweg
```powershell
npm run build; npm start   # Server auf 127.0.0.1:3100
$env:PW_PATH="C:/Programmieren/echofall-tools/pw/node_modules/playwright"
$env:ECHOFALL_URL="http://127.0.0.1:3100"; $env:ECHOFALL_Q="&q=ultra"; $env:ECHOFALL_SIZE="3840x2160"; $env:ECHOFALL_UNCAP="1"
node tests/shots.cjs C:/Programmieren/echofall-shots/leistung ultra-3840x2160
```
- Acht feste Kamerapunkte aus `tests/shots.cjs`, je 90 Bilder. Tabelle zeigt den schwächsten, den Durchschnitt und den besten Punkt.
- `ECHOFALL_UNCAP=1` schaltet die Bildratenbegrenzung des Browsers ab. Ohne das misst man nur den Deckel (240 FPS im unsichtbaren Chrome), nicht die echte Bildzeit.
- Chrome ohne Fenster, Seitenverhältnis 1 Gerätepixel = 1 Bildpunkt. „Längstes Bild“ ist das langsamste Einzelbild der Messung (Ruckler).

## 22.12.2026 – Licht, TAA, Hochskalieren (#34, #35): Messung steht aus
Gebaut ohne Grafikkarte, gemessen wird auf Fabians PC. Vorher/nachher mit derselben Adresse, nur die Schalter ändern sich:
```powershell
# vorher: ohne TAA und ohne Hochskalieren
$env:ECHOFALL_Q="&q=ultra&taa=0"; node tests/shots.cjs C:/Programmieren/echofall-shots/taa ultra-smaa-3840x2160
# nachher: TAA, Hochskalieren automatisch (Ultra 4K rechnet 67 %, Hoch 4K 54 %, Hoch 1440p 81 %)
$env:ECHOFALL_Q="&q=ultra"; node tests/shots.cjs C:/Programmieren/echofall-shots/taa ultra-taa-3840x2160
# TAA ohne Hochskalieren (reine Kosten der TAA-Stufe)
$env:ECHOFALL_Q="&q=ultra&up=native"; node tests/shots.cjs C:/Programmieren/echofall-shots/taa ultra-native-3840x2160
```
Dasselbe mit `ECHOFALL_SIZE=2560x1440` und für Hoch. Indirektes Licht vorher/nachher (wichtig für Niedrig auf Intel-Grafik):
```powershell
$env:ECHOFALL_Q="&q=niedrig&gi=0"; node tests/shots.cjs C:/Programmieren/echofall-shots/gi niedrig-ohne-gi-1920x1080
$env:ECHOFALL_Q="&q=niedrig"; node tests/shots.cjs C:/Programmieren/echofall-shots/gi niedrig-gi-1920x1080
```
`?gi=0` baut den Shader-Abschnitt gar nicht ein, kostet also nichts. Kostet das Licht bei Niedrig spürbar, dort abschalten. `ECHOINFO()` zeigt Plan (`plan.render`, `plan.factor`) und Lampenzahl der Lichtkarte (`gi`).

| Auflösung | Profil | vorher (SMAA) FPS Ø | TAA nativ FPS Ø | TAA + Hochskalieren FPS Ø |
|---|---|---|---|---|
| 2560x1440 | Hoch | 285 | offen | offen |
| 2560x1440 | Ultra | 180 | offen | offen |
| 3840x2160 | Hoch | 153 | offen | offen |
| 3840x2160 | Ultra | 97 | offen | offen |

| Auflösung | Profil | ohne Licht (`?gi=0`) FPS Ø | mit Licht FPS Ø |
|---|---|---|---|
| 1920x1080 | Niedrig | offen | offen |
| 2560x1440 | Hoch | offen | offen |

## 14.12.2026 – 0.3.0-dev, NVIDIA RTX 5080, Ryzen 7 9800X3D, 64 GB, Windows 11
| Auflösung | Profil | FPS min | FPS Ø | FPS max | Bildzeit schwächster Punkt (ms) | Längstes Bild (ms) | Schwächster Punkt |
|---|---|---|---|---|---|---|---|
| 1600x900 | Niedrig | 508 | 593 | 847 | 2.0 | 7 | street |
| 1600x900 | Mittel | 326 | 420 | 575 | 3.1 | 5 | closeup |
| 1600x900 | Hoch | 276 | 380 | 495 | 3.6 | 7 | closeup |
| 1600x900 | Ultra | 248 | 287 | 420 | 4.0 | 34 | platform |
| 2560x1440 | Niedrig | 529 | 602 | 830 | 1.9 | 3 | machine |
| 2560x1440 | Mittel | 343 | 408 | 554 | 2.9 | 9 | closeup |
| 2560x1440 | Hoch | 253 | 285 | 433 | 3.9 | 42 | machine |
| 2560x1440 | Ultra | 155 | 180 | 283 | 6.4 | 66 | street |
| 3840x2160 | Niedrig | 515 | 593 | 830 | 1.9 | 3 | closeup |
| 3840x2160 | Mittel | 208 | 252 | 378 | 4.8 | 64 | walkerfront |
| 3840x2160 | Hoch | 126 | 153 | 211 | 7.9 | 103 | machine |
| 3840x2160 | Ultra | 85 | 97 | 148 | 11.8 | 120 | platform |

Erkenntnisse:
- Niedrig ist in jeder Auflösung gleich schnell (rund 510–850 FPS): Dort begrenzt der Prozessor, nicht die Grafikkarte.
- Ultra in 4K hält mindestens 85 FPS. Das Ziel 60 FPS ist mit großem Abstand erfüllt, für neue Effekte (Spiegelungen, Volumen-Nebel) bleiben in 4K rund 5 ms je Bild.
- Ab 1440p treten in Hoch und Ultra einzelne Ruckler von 40–120 ms auf. Ursache noch nicht untersucht (Verdacht: Shader-Übersetzung beim ersten Blick auf neue Objekte, Speicherbereinigung). Wird mit dem Startbildschirm geprüft, weil ein Ruckler dort sofort auffällt.

## 14.12.2026 – 0.3.0-dev, Intel UHD (Onboard), 1600×900
| Profil | FPS |
|---|---|
| Niedrig | 31–40 |

Quelle: Messung aus Meilenstein 1 auf dem früheren Rechner, übernommen aus dem Changelog. Mittel bis Ultra wurden dort nicht gemessen. Auf diesem PC ist nur die AMD-Onboard-Grafik des Ryzen als schwaches Gegenstück vorhanden; eine Messung darauf steht aus.

## Hauptmenü (14.12.2026)

Die Menü-Szene kostet etwa so viel wie das Spiel an derselben Stelle. Messung mit `ECHOFALL_UNCAP=1 node tests/menu_check.cjs`, RTX 5080, Durchschnitt über 4 s.

| Profil | 1600×900 | 3840×2160 |
|---|---|---|
| Niedrig | 530 | 533 |
| Mittel | 337 | 235 |
| Hoch | 308 | 140 |
| Ultra | 258 | 92 |

Mit Jonas im Bild (#8, 35 zusätzliche Teile) in 1600×900: Niedrig 448, Mittel 291, Hoch 274, Ultra 233.

Onboard-Grafik ist auf diesem PC nicht messbar. Ersatzwert: Niedrig lag im Spiel auf Intel UHD bei 31–40 FPS (M1); das Menü zeigt dieselbe Welt mit demselben Profil, gemessen ist es dort aber nicht.

# Raytracing-Stufe „Ultra+“ – Machbarkeit (#36)

Stand 22.12.2026. Frage: Lohnen Schatten und Spiegelungen per Strahlverfolgung auf starken Karten?

## Kurzfassung

**Empfehlung: Nein, vorerst keine Raytracing-Stufe.** Stattdessen zuerst Bildschirmraum-Spiegelungen (SSR) für nasse Flächen und eine größere Schattenreichweite. Raytracing wieder ansehen, wenn das Spiel ohnehin auf den WebGPU-Renderer umzieht oder die native Desktop-Fassung kommt.

Gründe in einem Satz je Punkt:
1. **Umbau statt Zusatz:** Das Spiel zeichnet mit WebGL. Compute-Shader gibt es nur in WebGPU, und beide teilen keinen Grafikspeicher. Eine echte RT-Stufe heißt: ganzes Bild auf `WebGPURenderer` umstellen (alle eigenen Shader, Nachbearbeitung, N8AO-Ersatz).
2. **Keine RT-Kerne:** Im Browser läuft die Strahlverfolgung als normales Rechenprogramm. Die RT-Einheiten der RTX 5080 bleiben ungenutzt, DLSS/Entrauscher der Hersteller gibt es nicht.
3. **Budget zu knapp:** Ultra in 4K hat am schwächsten Punkt rund 5 ms Luft bis 60 FPS (`docs/LEISTUNG.md`). Schatten- und Spiegelstrahlen in voller Auflösung passen nach Schätzung nicht hinein, nur in halber Auflösung mit eigenem Entrauschen.
4. **Halbe Lösung:** Nur die feste Welt steckt im Baum. Wächter, Elena, Tor und Blätter (Alpha-Test) bräuchten weiter Schattenkarten oder einen jedes Bild neu gebauten Baum.

Die Empfehlung ist vorläufig, bis die Messung auf Fabians PC vorliegt (Abschnitt „Messung“). Kippt sie, dann nur unter der dort genannten Schwelle.

## Was gebaut ist

Ein Messwerkzeug, kein Spielteil. Es ändert das Bild im Spiel nicht.

- `src/render/bvh.ts`: Hüllkörper-Baum (BVH) mit Oberflächen-Heuristik (SAH, 12 Fächer, bis 4 Dreiecke je Blatt), dazu eine Vergleichsrechnung auf dem Prozessor. Tests: `tests/rt.test.mjs` (gleicher nächster Treffer wie die Suche über alle Dreiecke, jedes Dreieck genau einmal im Baum).
- `src/render/rtprobe.ts`: sammelt die feste Welt aus der Szene, baut den Baum und rechnet im WebGPU-Compute-Shader aus der aktuellen Kamera fünf Durchgänge:
  | Durchgang | Inhalt |
  |---|---|
  | `primary` | ein Blickstrahl je Pixel (im echten Einsatz käme das aus dem Rasterbild, zählt also nicht zu den Zusatzkosten) |
  | `shadow` | ein Schattenstrahl je Pixel zum Mond |
  | `refl` | ein Spiegelstrahl je Pixel mit Rauheit unter 0,5 |
  | `ssr` | dieselben Pixel per Bildschirmraum-Spiegelung (64 Schritte gegen den Tiefenpuffer) – der faire Vergleich |
  | `shade` | einfache Beleuchtung fürs Vergleichsbild |
- Ausgelassen: Figuren, Wächter, Ego-Arme, Himmel, Nebel, Regen, Gras, Blätter mit Alpha-Test, durchsichtige Teile. Die Probe meldet, wie viele Dreiecke das sind (`bvh.left`). Netze mit mehreren Materialien werden je Gruppe geprüft und eingefärbt.
- Der Suchstapel im Shader hat 48 Plätze. Läuft er über, zählt die Probe die verworfenen Knoten in `stackFull`; `rt_check.cjs` meldet dann einen Fehler, weil Treffer fehlen könnten.
- Entwicklerhaken `ECHODEV.rt({rough, runs, scale, images})` mit `?dev=1`.
- Prüfskript `tests/rt_check.cjs`: je Kamerapunkt Rasterbild, Bildzeit mit und ohne Neuzeichnen der Schattenkarte, dann die Probe mit vier Bildern und GPU-Zeiten je Durchgang.

## Messung (auf Fabians PC)

```powershell
npm run build; npm start
$env:PW_PATH="C:/Programmieren/echofall-tools/pw/node_modules/playwright"
$env:ECHOFALL_URL="http://127.0.0.1:3100"; $env:ECHOFALL_UNCAP="1"
$env:ECHOFALL_SIZE="3840x2160"; node tests/rt_check.cjs C:/Programmieren/echofall-shots/rt ultra-4k
$env:ECHOFALL_RT_SCALE="0.5"; node tests/rt_check.cjs C:/Programmieren/echofall-shots/rt ultra-4k-halb
```
- `--enable-webgpu-developer-features` schaltet genaue Zeitstempel frei (sonst rundet Chrome auf 0,1 ms). Ohne Zeitstempel misst die Probe die Uhrzeit bis zur Fertigmeldung (im Bericht mit `*`).
- Bilder je Punkt: `-raster.png` (heutiges Spiel), `-rt-shade.png`, `-rt-shadow.png`, `-rt-refl.png`, `-rt-ssr.png`.
- `shadowMapMs` ist, was das Neuzeichnen der heutigen Schattenkarte je Bild kostet – das wäre die Ersparnis, wenn Strahlen die Mondschatten ganz übernehmen.

Tabelle zum Ausfüllen (RTX 5080, Ultra, Werte in ms, schwächster der fünf Punkte):

| Auflösung | Strahlanteil | Raster gesamt | Schattenkarte | `shadow` | `refl` | `ssr` | BVH Dreiecke / Aufbau |
|---|---|---|---|---|---|---|---|
| 3840×2160 | 1 | | | | | | |
| 3840×2160 | 0,5 | | | | | | |
| 2560×1440 | 1 | | | | | | |

**Schwelle für ein Ja:** `shadow` + `refl` in 4K bei halbem Strahlanteil zusammen unter 3 ms *und* sichtbar besser als `ssr` an Bahnsteig und Gleisen. Darüber bleibt es beim Nein.

Noch nicht gemessen: Im Linux-Arbeitsplatz gibt es keine Grafikkarte und keinen Browser mit WebGPU. Bilder und GPU-Zeiten fehlen deshalb noch. Gemessen ist nur der Baumaufbau auf dem Prozessor mit Zufallsdreiecken: 200 000 Dreiecke 1,4 s, 1 Million 8,4 s (69 MB Puffer, Tiefe 21). Der Baum entsteht einmal beim Laden; im Spiel müsste er in einen Worker oder vorab ins Asset.

## Schätzung der Kosten

Ohne RT-Kerne schaffen starke Karten mit Compute-Shadern grob einige hundert Millionen bis wenige Milliarden Strahlen je Sekunde; gestreute Spiegelstrahlen sind langsamer als gleichgerichtete Schattenstrahlen. Die Probe liefert den echten Wert (`mrays`).

| 4K, 8,3 Mio. Pixel | bei 1 Mrd. Strahlen/s | bei 3 Mrd. Strahlen/s |
|---|---|---|
| Schatten, voll | 8,3 ms | 2,8 ms |
| Schatten, halbe Auflösung (¼ Pixel) | 2,1 ms | 0,7 ms |
| Spiegelung auf 30 % der Pixel, voll | 2,5 ms | 0,8 ms |
| dazu Entrauschen / Hochrechnen (eigen) | ~1 ms | ~1 ms |

Dazu kommen beim Mischbetrieb mit WebGL zwei Bildkopien je Bild zwischen den Grafik-Schnittstellen (Tiefe und Normalen hin, Ergebnis zurück). Das ist in 4K teuer und bringt ein Bild Verzögerung, deshalb ist nur der Komplettumzug auf WebGPU sinnvoll.

## Bild: was es bringen würde

| Thema | Heute (Raster) | Strahlen | Bildschirmraum (SSR) |
|---|---|---|---|
| Mondschatten Reichweite | Schattenkarte deckt 52 × 52 m um den Spieler (wandert mit), dahinter keine Mondschatten | unbegrenzt, scharf, ohne Versatz-Fehler | – |
| Schatten bewegter Teile | ja | nur mit Neubau des Baums | – |
| Spiegelung nasser Boden | nur Himmel (Umgebungsbild) | alles, auch außerhalb des Bilds | nur, was im Bild ist; oben am Rand fehlt es |
| Kosten | heute bezahlt | hoch, s. o. | gering, läuft auch in WebGL |

Der größte sichtbare Gewinn wären Spiegelungen in Pfützen und auf nassem Pflaster. Den größten Teil davon holt SSR deutlich billiger und ohne Umbau. Fehlt die Spiegelung am oberen Bildrand, fällt das bei Nacht und Regen wenig auf. Die Schattenreichweite lässt sich mit gestaffelten Schattenkarten (Kaskaden) lösen.

## Vorschlag für Folge-Issues
- SSR für nasse Flächen in Hoch/Ultra (WebGL, mit Messung).
- Gestaffelte Mondschatten für Reichweite über 26 m vom Spieler.
- Später: Umzug auf `WebGPURenderer` prüfen (eigene Shader in `sky.ts`, `atmo.ts`, `materials.ts`, `walker.ts`, `nature.ts`, `jonas.ts` umschreiben, Ersatz für N8AO). Erst danach ist eine RT-Stufe ohne Doppelkosten möglich; die Probe hier lässt sich dann weiterverwenden.
- Hardware-Raytracing (RTX) und DLSS nur in einer nativen Desktop-Fassung mit eigenem Renderer.

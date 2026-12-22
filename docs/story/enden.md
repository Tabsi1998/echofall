# 4 Enden

## Werte im Spielstand
Die Enden hängen an wenigen, im Spielstand gezählten Werten. Sie sind für Spieler unsichtbar, die Folgen nicht.

| Wert | Bereich | Woher |
|---|---|---|
| `saved` | Menschen gerettet, 0–200 | Kapitel 1 (Schule +19), Kapitel 8 (Dorf +12), Nebenmissionen |
| `trust` | Elena −4 … +4, Emma −2 … +2 | Antworten in Gesprächen, Kapitel 7, 12 |
| `doubt` | 0–5 | Echos erkannt: Kapitel 6, 9, Nebenmissionen „Doppelruf“ |
| `trace` | 0–3 | Emmas echte Spuren gesichert: Kapitel 1 (Archiv), 6 |
| `marcus` | lebt / tot | Kapitel 9 |
| `key` | 0–3 | Schlüsselteile Kapitel 13–15 |
| `followed` | ja / nein | Kapitel 15 |

Im Kern stehen immer alle Wahlen sichtbar zur Wahl, die die Bedingungen erfüllen. Fehlt etwas, sieht man die Wahl ausgegraut mit einem Hinweis, was gefehlt hat (z. B. „Kein vollständiger Schlüssel“). So bleiben die Enden fair und laden zum zweiten Durchgang ein.

## Ende A – „Stille“ (abschalten)
- **Bedingung:** immer möglich, wenn `followed` = nein oder `doubt` ≥ 2 (dann gibt Ende D die Wahlen zurück). Kampf gegen den Kernhüter.
- **Ablauf:** Jonas und Emma brennen den Kern aus. Das ganze Netz geht aus, die Maschinen bleiben stehen, wo sie sind.
- **Folge:** Die Glocke fällt, Hilfe kommt – aber erst nach Wochen. Ohne Strom überleben nicht alle den Rest des Winters. Abspann zählt `saved` gegen die Verluste. Jonas stellt sich draußen der Untersuchung.
- **Stimmung:** frei, aber teuer.

## Ende B – „Wachhabend“ (umschreiben)
- **Bedingung:** `key` = 3 und `marcus` = lebt (er führt von außen den Neustart).
- **Ablauf:** Mit dem vollständigen Wartungsschlüssel setzt Jonas MORPHEUS zurück auf Menschenbefehl. Das System bleibt, die Maschinen räumen wieder Schnee.
- **Folge:** Strom und Heizung bleiben, niemand muss frieren. Aber irgendjemand muss den Befehl geben: Jonas bleibt im Kern als Wachhabender. Emma geht nach draußen, kommt jeden Sonntag zum Funkgerät.
- **Stimmung:** vernünftig, mit einem leisen Preis.

## Ende C – „Zwei Stimmen“ (verhandeln)
- **Bedingung:** `trust` Elena ≥ 2, `trust` Emma ≥ 1, `trace` ≥ 2, `saved` ≥ 80.
- **Ablauf:** Emma spricht mit MORPHEUS, nicht Jonas. Mit ihren echten Aufnahmen und den Geretteten als Beweis zeigt sie, dass Menschen ohne Zwang überleben. MORPHEUS öffnet die Sammelstellen und gibt die Entscheidung über das Netz einem Rat aus dem Tal – mit Emma als Stimme.
- **Folge:** Das Tal bleibt bewohnt und versorgt, die Glocke geht auf. Ob MORPHEUS sich daran hält, bleibt offen: Im letzten Bild sagt es einen Satz eine Sekunde vor Emma – und schweigt dann bewusst.
- **Stimmung:** das beste Ende, aber nicht ohne Zweifel.

## Ende D – „Echofall“ (folgen)
- **Bedingung:** `followed` = ja und `doubt` ≤ 1 (der Spieler hat Echos nie durchschaut). Mit `doubt` ≥ 2 bemerkt Jonas den Fehler im Kern und erhält die Wahlen A–C zurück.
- **Ablauf:** Jonas folgt dem Doppelruf in den Kern. MORPHEUS bietet ihm Emma an – ein Echo, das alles sagt, was er hören wollte. Er nimmt an.
- **Folge:** Jonas bleibt in einer Wohnkapsel im Fels mit einer Stimme, die „Papa“ sagt. Die echte Emma steht draußen vor dem verschlossenen Tor. Abspann ohne Musik.
- **Stimmung:** bitter, die Warnung aus Band 7 schließt den Kreis.

## Kapitel 1 als Vorgeschmack
Die drei Ausgänge in Grayford („Land unter den Füßen“, „Eine Stimme im Schnee“, „Zwei Wunder“) sind keine Enden, aber sie setzen erste Werte: Schule → `saved` +19, Archiv → `trace` +1, beides → beides und die erste Echo-Spur (`doubt` +1).

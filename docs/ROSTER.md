# Maschinen-Roster – 6 Klassen × 3 Varianten (#29)

Stand: 22.12.2026, Entwurf zur Freigabe durch Fabian. Alle Gegner sind Maschinen von MORPHEUS (USK 16: keine Menschen als Gegner, kein Blut). Jede Klasse hat einen Zweck im Netz von MORPHEUS, jede Variante ändert Verhalten oder Ausrüstung, nicht nur die Farbe. Gebaut ist bisher der **Wächter (Grundform)** und die **Späher-Drohne (Grundform)**; Werte im Spiel stehen in `src/sim.ts` (`FIGHT`, `GUN`, `ZONES`, `DRONE`, `WINGS`).

## Gemeinsame Regeln

- **Sinne:** Sicht (Kegel, Reichweite, Deckung), Gehör (Lautstärke in m, Wände und Wagen dämpfen auf 45 %, siehe `NOISE`), bei einigen Klassen Wärme oder Funk. Geduckt halbiert sich die Hörweite für Schritte, Rennen verdoppelt sie.
- **Zusammenarbeit:** Maschinen in einem Gebiet teilen Sichtungen. Späher melden, Kämpfer kommen. Das Gebiet hat drei Alarmstufen (ruhig, wachsam, Alarm), im Alarm gehen alle schneller und suchen länger (`ALERT`).
- **Schwachstellen:** Jede Maschine hat eine Panzerung, an der Kugeln abprallen, und zwei bis drei Schwachstellen mit eigener Wirkung (blenden, bremsen, ausschalten). EMP und Störgeräte wirken auf alle, unterschiedlich stark.
- **Geräuschbild:** Jede Klasse ist am Klang erkennbar, bevor man sie sieht. Zustandswechsel (erfasst, sucht, gibt auf) haben je Klasse eigene Töne.
- **Silhouette:** Klassen müssen sich als Schattenriss im Regen unterscheiden lassen (Höhe, Beinzahl, Form des Kopfes).

## Übersicht

| Klasse | Rolle | Größe | Erstes Auftreten |
|---|---|---|---|
| Späher-Drohne | Aufklärung, ruft Verstärkung | 1,4 m Spannweite | Hub 1 Grayford (Kapitel 01, nach der Zelle) |
| Vierbeiner („Hund“) | schneller Jäger, Rudel | 1,1 m Schulter | Hub 2 |
| Humanoid („Arbeiter“) | Durchsuchen von Gebäuden, Türen, Leitern | 1,9 m | Hub 3 |
| Zweibeiner („Wächter“) | Streife, Bewachen fester Orte | 4,7 m | Hub 1 Grayford (Kapitel 01) |
| Schwerer Läufer („Brecher“) | Belagerung, durchbricht Deckung | 6 m, sechs Beine | Hub 5 |
| Riese / Boss („Koloss“) | Endgegner je Akt, verändert das Gelände | 18–25 m | Hub 4, Hub 8 |

---

## 1. Späher-Drohne

Zweck: Augen von MORPHEUS über offenem Gelände. Schießt in der Grundform nicht, macht aber jede Begegnung gefährlicher, weil sie Kämpfer herbeiruft.

| | Grundform „Späher“ (gebaut) | „Lauscher“ | „Markierer“ |
|---|---|---|---|
| Silhouette | flacher Rumpf, vier Rotoren in Ringen, Linse vorn unten | größere Schale mit zwei Richtmikrofonen als Hörner | schmal, ein Laser-Arm unter dem Rumpf |
| Sinne | Suchlicht 3,4 m Kreis voraus, hört Lärm bis 80 % der Lautstärke | kein Licht, hört alles bis zur vollen Lautstärke, auch durch Wände | Suchlicht und Wärmebild (sieht durch Regen und Rauch) |
| Angriff | keiner; meldet nach 1,4 s im Licht, Wächter kommt | keiner; meldet Geräuschquellen an alle im Gebiet | markiert das Ziel: alle Maschinen sehen es 10 s lang durch Deckung |
| Schwachstellen | Rotoren (holen sie herunter), Linse (blendet 4 s), Rumpf gepanzert | Mikrofone (taub), Rotoren | Laser-Arm (keine Markierung), Kühlrippen oben |
| Geräuschbild | helles Surren, Schwebung der vier Rotoren, Doppelzwitschern bei Meldung | tiefes, gleichmäßiges Brummen, Klicken beim Ausrichten der Mikrofone | Surren mit hohem Pfeifton, Ton steigt beim Markieren |
| Erstes Auftreten | Hub 1 Grayford, nach Entnahme der Zelle | Hub 3 (Gebäude, Schleichen) | Hub 5 |

## 2. Vierbeiner („Hund“)

Zweck: schnelle Verfolgung. Treibt den Spieler aus der Deckung in die Sicht der großen Maschinen. Tritt in Gruppen von zwei bis vier auf.

| | „Läufer“ | „Spürer“ | „Beißer“ |
|---|---|---|---|
| Silhouette | flach, lange Beine, Sensorstreifen statt Kopf | kurzer Rumpf, große Nasen-Einheit vorn | breit, schwere Kiefer-Klammer |
| Sinne | Sicht 20 m, weiter Kegel | folgt Spuren (Schritte der letzten 30 s), schwache Sicht | Sicht 12 m, Gehör stark |
| Angriff | Sprung mit Stoß, umkreist das Ziel | keiner, bellt (Signal) und führt das Rudel | Klammer hält fest, bis man sich befreit (Taste mehrfach) |
| Schwachstellen | Hüftgelenke (stürzt), Sensorstreifen | Nasen-Einheit (verliert Spur), Akku im Bauch | Klammer-Hydraulik, Rücken-Akku |
| Geräuschbild | schnelles metallisches Trippeln, Rasseln der Federbeine | Schnüffel-Ansaugen in kurzen Stößen | tiefes Knurren aus dem Aggregat, Zuschnappen |
| Erstes Auftreten | Hub 2 | Hub 2 (Rudelführer) | Hub 4 |

## 3. Humanoid („Arbeiter“)

Zweck: kann, was ein Mensch kann – Türen öffnen, Leitern steigen, in Räume gehen. Hebt die Sicherheit von Innenräumen auf.

| | „Arbeiter“ | „Ordner“ | „Jäger“ |
|---|---|---|---|
| Silhouette | menschengroß, schmaler Kopf, Werkzeugarm | Schild am Unterarm, breite Schultern | gebückt, langer Lauf am Arm, Tarnmuster |
| Sinne | Sicht 15 m, Taschenlampe, öffnet Türen | Sicht 15 m, Funk zu anderen Ordnern | Wärmebild, schleicht (leise Schritte) |
| Angriff | Schlag mit dem Werkzeugarm, Nagler auf kurze Distanz | Schild nach vorn, Elektro-Stoß, deckt andere | gezielter Einzelschuss mit Warnlaser |
| Schwachstellen | Kopf (blind), Kniegelenke | Schild-Gelenk am Ellbogen, Rücken | Linse, Akku am Gürtel (kein Wärmebild) |
| Geräuschbild | schwere Schritte, Servos in den Fingern | Schleifen des Schilds, Funkpiepen | fast lautlos, nur leises Klicken der Linse |
| Erstes Auftreten | Hub 3 | Hub 4 | Hub 6 |

## 4. Zweibeiner („Wächter“)

Zweck: bewacht feste Orte und Strecken. Die bekannte Bedrohung aus Kapitel 01.

| | Grundform „Wächter“ (gebaut) | „Posten“ | „Werfer“ |
|---|---|---|---|
| Silhouette | hohe Beine, Rumpf mit Panzerplatten, Sensorkopf vorn rechts, leuchtendes Kühlgitter hinten | kurze Beine, breiter, festgeschraubt (stationär) | Rumpf mit Mörser-Rohr auf dem Rücken |
| Sinne | Kegel 40°, 17 m (Jagd breiter), hört nahe Schritte, hört Schüsse 34 m | Kegel 120°, 25 m, dreht nur | wie Grundform, bekommt Ziele von Spähern |
| Angriff | 0,8 s Warnung, Salve aus vier Schüssen, Tritt aus der Nähe | Dauerfeuer, solange Sichtlinie | indirekter Wurf auf gemeldete Punkte (Deckung hilft nicht, Bewegung schon) |
| Schwachstellen | Sensorkopf (blind 3 s), Beingelenke (hinkt 6 s), Kühler am Rücken (am härtesten) | Kühler, Munitionszufuhr (kein Feuer) | Rohr (kein Wurf), Kühler |
| Geräuschbild | schwerer Schritt, Hydraulik entlastet, Summen des Aggregats, Signalhorn | Motordrehen beim Schwenken, Rattern | Rohr-Klappen, dumpfer Abschuss, Pfeifen im Flug |
| Erstes Auftreten | Hub 1 Grayford | Hub 2 | Hub 5 |

## 5. Schwerer Läufer („Brecher“)

Zweck: kein Ort ist sicher. Bricht durch Holzwände und schiebt Wagen weg, verändert die Deckung während des Kampfes.

| | „Brecher“ | „Sammler“ | „Ofen“ |
|---|---|---|---|
| Silhouette | sechs Beine, niedriger, breiter Panzerkörper, Ramme vorn | Ladebucht hinten, Greifarme | Schornstein-Aufbau, glühende Düse |
| Sinne | Sicht 20 m, spürt Erschütterungen (Rennen, Sprünge) | wie Brecher, dazu Scanner für Fundstücke und Zellen | Wärmebild |
| Angriff | Rammstoß durch leichte Deckung, Stampfen (Welle am Boden) | holt Energiezellen und Vorräte weg, wehrt sich mit Greifarmen | Flammenstrahl auf kurze Distanz, setzt Holz in Brand |
| Schwachstellen | Bauch (nur von unten oder bei Stampfen), Kühlung zwischen den Beinen | Ladebucht offen = Kern sichtbar | Tank am Heck (Explosion, trifft auch andere Maschinen) |
| Geräuschbild | Dröhnen, Boden bebt, Knirschen der Platten | Greifer-Klacken, Förderband | Fauchen der Düse, Knistern |
| Erstes Auftreten | Hub 5 | Hub 6 | Hub 7 |

## 6. Riese / Boss („Koloss“)

Zweck: Höhepunkt eines Akts. Mehrphasig, mit Gelände, das sich ändert. Ein Riese ist auch eine Bühne: Man klettert, sabotiert, nutzt die Umgebung.

| | „Koloss“ | „Brückenträger“ | „MORPHEUS-Kern“ |
|---|---|---|---|
| Silhouette | 18 m, vier Beine, Turmkopf mit Kranz aus Sensoren | 25 m lang, trägt Schienen, rollt auf Gleisen | keine feste Form: Netz aus Masten, Kabeln und einem Kern im Fels |
| Sinne | Sensorkranz rundum, erst nach Zerstören einzelner Sensoren blinde Winkel | folgt der Strecke, sieht nur nach vorn | sieht durch alle Maschinen im Gebiet |
| Angriff | Stampfen, Flächenfeuer, setzt Drohnen und Hunde aus | rollt durch, Wagen als Geschosse | steuert alle anderen Klassen, Störfeld schaltet das ECHO-Gerät aus |
| Schwachstellen | Sensorkranz (Phase 1), Kühlkammern in den Beinen (Phase 2, Klettern), Kern im Turm | Weichen umstellen, Achsen, Antriebskern | Masten nacheinander abschalten, Kern mit EMP |
| Geräuschbild | tiefer Grundton, den man im Bauch spürt, Signalhörner über das Tal | Kreischen von Stahl auf Stahl, Rhythmus der Schienenstöße | Chor aus allen Maschinenklängen, Funkstörungen mit Emmas Stimme |
| Erstes Auftreten | Hub 4 (Ende Akt 1) | Hub 6 (Ende Akt 2) | Hub 8 (Finale, je nach Ende anders) |

---

## Offen zur Freigabe

- Namen der Klassen im Spiel (Arbeitstitel in Anführungszeichen).
- Reihenfolge der Hubs und erstes Auftreten (hängt am Story-Dokument).
- Ob der „Markierer“ (Sicht durch Deckung) zu stark ist; Alternative: Markierung nur, solange er selbst Sichtlinie hat.

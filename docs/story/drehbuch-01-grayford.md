# Drehbuch Kapitel 01 – „Letztes Signal“ · Grayford

> Stand 22.12.2026, Entwurf zur Freigabe (#28). Spielzeit rund 20–30 Minuten.
> **Regel:** Jede Zeile hier steht wortgleich in `src/text/de.ts`. Der Schlüssel ist die ID der späteren Tonaufnahme. `tests/story.test.mjs` prüft, dass Tabelle und Sprachdatei übereinstimmen und dass keine gesprochene Zeile fehlt.
> **Status:** „im Spiel“ = eingebaut und ausgelöst. „neu“ = steht in `de.ts`, wird nach deiner Freigabe eingebaut.

## Ort und Lage
Grayford, Bahnhof der Nordbahn, 2. Februar 2048, 05:46 Uhr. Regen auf Altschnee, Laternen, ein Wächter (Sicherungsläufer 07) auf Streife. Elena hält mit 19 Menschen in der Schule im Unterdorf aus, das Wasser steigt. Im Depot 07 liegt die letzte geladene Energiezelle. Sie reicht für die Pumpen der Schule oder für das Funkarchiv, in dem Emmas Signal gespeichert ist – mit der Reservezelle vom Güterwagen für beides.

Sprecher: **Emma** (nur Aufnahmen), **Marcus** (Funk), **Elena** (in der Welt), **MORPHEUS** (Bahnsteiglautsprecher, verhallt), **System** (Gerät, Text ohne Stimme).

## Szenenfolge

### S0 · Vorspann – Das Signal
Schwarzbild, Rauschen, Uhrzeit. Emmas Stimme durch Funkstörungen, dann Marcus. Danach blendet der Bahnsteig auf.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `intro.label` | Einblendung | GRAYFORD   /   05:46 | im Spiel |
| `intro.emma` | Emma | Papa? Wenn du das hörst … ich bin schon auf der anderen Seite. | im Spiel |
| `intro.marcus` | Marcus | Jonas, dieser Zug steht seit November still. Woher kommt das Signal? | im Spiel |

### S1 · Bahnsteig – Ankunft
**Ziel:** `goal.elena`. Jonas steht unter dem Bahnsteigdach. Der Lautsprecher knackt, dann die erste Durchsage. Am Pfeiler hängt ein verblichener Aushang.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `goal.elena` | Ziel | Sprich mit Elena | im Spiel |
| `line.marcus.find_elena` | Marcus | Elena hat Emma zuletzt gesehen. Geh zu ihr und drück F. | im Spiel (solo) |
| `line.marcus.coop_start` | Marcus | Das war Emmas Stimme. Elena wartet unter der Laterne. | im Spiel (Koop) |
| `line.morpheus.arrival` | MORPHEUS | Achtung am Bahnsteig. Der Verkehr bleibt bis auf Weiteres eingestellt. Bitte bleiben Sie, wo Sie sind. | neu: 4 s nach dem Vorspann |
| `lore.01.notice` | Aushang | Alpenverbund, 16.11.2047: Alle Fahrten sind ausgesetzt. Reisende begeben sich zur nächsten Sammelstelle. Ihre Sicherheit ist unsere Aufgabe. | neu: Aushang am Pfeiler, Fundstück-Einblendung |

### S2 · Unter der Laterne – Elena
**Ziel:** Zugang zum Depot. Gespräch in der Welt mit Antwortwahl (`TALK` in `src/live.ts`). Elena schaut Jonas an, die Welt läuft weiter.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `talk.elena.tag` | Einblendung | ELENA VOSS   /   SANITÄTERIN | im Spiel |
| `line.elena.talk_first` | Elena | Jonas, die Schule läuft voll Wasser. Im Depot liegt noch eine Zelle. Sie reicht für die Pumpen oder für das Archiv mit Emmas Funkspruch. | im Spiel |
| `talk.elena.accept` | Jonas (Wahl 1) | Gib mir den Zugang zum Depot. | im Spiel |
| `talk.elena.other` | Jonas (Wahl 2) | Gibt es keine andere Möglichkeit? | im Spiel |
| `later` | Jonas (Wahl 3) | Später | im Spiel |
| `talk.elena.tag2` | Einblendung | ELENA VOSS   /   WESTGLEIS | im Spiel |
| `line.elena.talk_detail` | Elena | Am Westgleis steht der letzte Zug. Vielleicht ist noch Reserve im Wartebereich. Die Maschine reagiert auf Nähe. G friert sie kurz ein, solange du genug Energie hast. | im Spiel |
| `talk.elena.accept2` | Jonas (Wahl 1) | Ich suche die Reserve. | im Spiel |
| `back` | Jonas (Wahl 2) | Zurück | im Spiel |
| `talk.elena.ok` | Jonas (nach Freigabe) | Verstanden | im Spiel |
| `line.elena.gate_open` | Elena | Tor freigegeben. Bleib von der Maschine weg. G stoppt sie für fünf Sekunden. | im Spiel |
| `journal.met` | Journal | Elena hat Depot 07 freigegeben. Am Westgleis könnte eine zweite Zelle liegen. | im Spiel |

### S3 · Depot 07 – Tor und Tonband
**Ziel:** `goal.gate`, dann `goal.cell`. F halten am Tor, das Tor rollt hoch. Drinnen: Werkbank mit Munition, Sanitätstasche, rechts hinten das Tonband. Kreideschrift an der Innenseite des Tors.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `goal.gate` | Ziel | Öffne Depot 07 | im Spiel |
| `line.marcus.ask_elena` | Marcus | Elena hat den Zugang. Du findest sie südlich vom Depot. | im Spiel (Tor ohne Freigabe) |
| `line.marcus.tape_hint` | Marcus | Da drin ist ein altes Tonband. Rechts hinten. Nimm es mit, wenn du kannst. | im Spiel |
| `line.morpheus.gate` | MORPHEUS | Depot 07 ist kein Aufenthaltsbereich. Ihre Anwesenheit wurde vermerkt. | neu: nach dem Öffnen, nach Marcus |
| `lore.01.chalk` | Kreideschrift | ZÄHLT DIE RUFE. – E. | neu: Innenseite des Tors, Fundstück-Einblendung |
| `line.emma.tape` | Emma (Band) | Papa, glaub der Stimme nicht, wenn sie zweimal ruft. | im Spiel |
| `journal.tape` | Journal | Band 7 · „Papa, glaub der Stimme nicht, wenn sie zweimal ruft.“ | im Spiel |
| `found.ammo` | Einblendung | 8 Patronen mehr. Jeder Schuss ist laut – er kommt nachsehen. | im Spiel |
| `found.bag` | Einblendung | Ein Medipack mehr. H heilt dich unterwegs. | im Spiel |

Regie: Die Kreideschrift ist bewusst mehrdeutig („E.“ – Elena oder Emma). Aufgelöst wird das in Kapitel 6.

### S4 · Depotzelle
**Ziel:** `goal.cell`. Die Zelle kreist in ihrer Halterung, F halten hebt sie heraus.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `goal.cell` | Ziel | Berg die Energiezelle | im Spiel |
| `line.elena.cell_taken` | Elena | Zelle gesichert. Schaltwarte im Nordosten. Mit M siehst du die Karte. | im Spiel |
| `line.elena.cell_first` | Elena | Erst die Zelle aus Depot 07. Das liegt nördlich von mir. | im Spiel (Schaltwarte ohne Zelle) |

### S5 · Der Wächter (jederzeit)
Sicherungsläufer 07 läuft Streife zwischen Gleisfeld und Depot. Begegnungen sind nicht geskriptet; die Zeilen kommen beim ersten Auftreten eines Zustands.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `line.marcus.cover` | Marcus | Er hat dich im Visier! Wird sein Sensor rot, geh hinter einen Waggon oder eine Wand. Aus der Nähe legt ihn G lahm. | im Spiel (erste Warnung) |
| `line.marcus.gun_hint` | Marcus | Die Panzerung hält deine Kugeln aus. Ziel auf den Sensorkopf, auf die Beingelenke oder von hinten auf den Kühler. Und denk dran: Jeder Schuss verrät, wo du stehst. | im Spiel (Pistole zum ersten Mal) |
| `line.morpheus.shot` | MORPHEUS | Schüsse gefährden vor allem Sie selbst. Wir bitten um Ruhe am Bahnsteig. | neu: erster eigener Schuss |
| `line.marcus.bot_down` | Marcus | Er ist außer Betrieb. Das hält etwa eine Minute, dann startet MORPHEUS ihn neu. Nutz die Zeit. | im Spiel |
| `line.marcus.bot_back` | Marcus | Er fährt wieder hoch. MORPHEUS lässt keinen liegen. Weg da! | im Spiel |
| `line.morpheus.reboot` | MORPHEUS | Sicherungsläufer 07 nimmt den Dienst wieder auf. Danke für Ihre Geduld. | neu: beim Neustart, vor Marcus |
| `line.elena.rescued` | Elena | Ich habe dich zurück zum Bahnhof gebracht. Die Zellen sind sicher. | im Spiel (ausgeschaltet) |

Gerät (System, Text ohne Stimme):

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `line.system.no_energy` | System | Impuls braucht 50 Energie. | im Spiel |
| `line.system.out_of_range` | System | Maschine außerhalb der Reichweite von 12 Metern. | im Spiel |
| `line.system.no_scan` | System | Scan braucht 20 Energie. | im Spiel |
| `line.system.scan_empty` | System | Scan ohne Ergebnis. Keine Maschine in 45 Metern. | im Spiel |
| `line.system.no_ammo` | System | Keine Munition mehr. | im Spiel |

### S6 · Westgleis – Zugprotokoll
Im Wartebereich am Westgleis liegt das Fahrtenbuch von Zug 46, daneben Emmas Schülerkarte. Der Zugführer hat das Buch beim Halt an der Schule dem Fahrdienstleiter in Grayford übergeben (Abschrift für die Räumungsliste); deshalb liegt es hier und nicht im Zug im Blackwood-Wald.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `line.marcus.logbook` | Marcus | Laut Fahrtenbuch stieg Emma an der Schule aus. Ihr Gepäck fuhr weiter. | im Spiel |
| `journal.note` | Journal | Zug 46 · Eintrag 04:17  /  Emma stieg an der Schule aus. Ihr Gepäck fuhr weiter. | im Spiel |
| `lore.01.ticket` | Fahrkarte | Schülerkarte Grayford – Blackwood · Emma Falk · gültig bis 30.11.2047. Auf der Rückseite, in ihrer Schrift: „Platz 23 an T. abgegeben.“ | neu: neben dem Fahrtenbuch |

### S7 · Güterwagen – Reservezelle (optional)

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `grid.hint` | Hinweis | Vielleicht liegt am Gütergleis noch eine Reservezelle. | im Spiel |
| `line.elena.spare` | Elena | Eine zweite Zelle! Wir können beide Leitungen versorgen. | im Spiel |

### S8 · Schaltwarte – Wohin mit dem Strom?
**Ziel:** `goal.grid`. F halten fährt das Pult hoch, dann die Auswahl im HUD. Die erste Wahl ist endgültig (im Koop für alle).

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `goal.grid` | Ziel | Verteile den Strom | im Spiel |
| `grid.title` | Einblendung | Wohin mit dem Strom? | im Spiel |
| `grid.water` | Wahl | Pumpen · Die Schule retten | im Spiel |
| `grid.archive` | Wahl | Archiv · Emmas Signal retten | im Spiel |
| `grid.both` | Wahl (mit Reserve) | Beide Leitungen versorgen | im Spiel |
| `grid.later` | Wahl | Weiter erkunden | im Spiel |
| `line.morpheus.grid` | MORPHEUS | Unbefugte Schaltung in Grayford. Wir haben die Last neu berechnet. | neu: nach der Wahl, vor Marcus |
| `line.marcus.tower` | Marcus | Der Mast im Südosten ist online. Sende das Signal. | im Spiel |
| `line.marcus.power_first` | Marcus | Schalte zuerst den Strom an der Schaltwarte im Nordosten ein. | im Spiel (Mast ohne Strom) |

### S9 · Funkmast – Senden
**Ziel:** `goal.tower`. F halten, das Warnlicht blinkt schneller, der Sendehebel legt sich um, das Signal ist kurz zu sehen und zu hören.

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `goal.tower` | Ziel | Sende am Funkmast | im Spiel |
| `line.morpheus.tower` | MORPHEUS | Signal erkannt. Eine Antwort wird vorbereitet. | neu: nach dem Senden, vor der Abblende |

### S10 · Ausgang
Je nach Wahl an der Schaltwarte. Setzt die ersten Werte für die Enden (siehe [enden.md](enden.md)).

| ID | Sprecher | Text | Status |
|---|---|---|---|
| `ending.water.title` | Titel | Land unter den Füßen | im Spiel |
| `ending.water.text` | Text | Die Pumpen laufen. Alle 19 Menschen aus der Schule sind in Sicherheit. Ein Junge erkennt Emmas Foto. „Sie hat mir den letzten Platz im Zug überlassen.“ | im Spiel |
| `ending.archive.title` | Titel | Eine Stimme im Schnee | im Spiel |
| `ending.archive.text` | Text | Emmas Aufnahme ist intakt. Ihr Gepäck fuhr mit Zug 46 nach Blackwood, sie nicht. In der Schule steigt das Wasser weiter. Elena bringt die Menschen aufs Dach. | im Spiel |
| `ending.both.title` | Titel | Zwei Wunder | im Spiel |
| `ending.both.text` | Text | Die Schule ist trocken und das Archiv sendet. Unter Emmas Stimme identifiziert Elena ein zweites Signal. Es wiederholt jedes Wort, eine Sekunde vor ihr. | im Spiel |
| `end.next` | Einblendung | Nächste Spur   /   Blackwood Forest | im Spiel |

## Journal
| ID | Sprecher | Text | Status |
|---|---|---|---|
| `journal.head` | Journal | Jonas Falk  /  2. Februar 2048 | im Spiel |
| `journal.start` | Journal | Emmas Stimme kam aus einem stillgelegten Zug. Warum heute? | im Spiel |

## Für die Tonaufnahme
- Emma: jung, müde, flüsternd; die Aufnahme im Vorspann klingt nach Handfunkgerät, Band 7 nach altem Diktiergerät.
- Marcus: ältere Stimme, ruhig, Funkfilter, kleine Pausen vor Warnungen.
- Elena: nah, ohne Filter, sachlich, leicht außer Atem.
- MORPHEUS: Bahnsteiglautsprecher mit Hall der Bahnhofshalle (Bus Stimmen, Zone nach Hörer), freundlich, klar, nie laut. Kein Roboterfilter.
- System-Zeilen werden nicht gesprochen.

## Einbau der neuen Zeilen (nach Freigabe)
- `line.morpheus.*`: über `radio('morpheus', …)` bzw. eine eigene Durchsage-Anzeige; Sprecher `who.morpheus` steht in `de.ts`. Auslöser wie in der Spalte Status, Ereignisse aus `client.ts` (`events`).
- `lore.01.*`: drei neue Fundstücke (Aushang, Kreide, Fahrkarte) als Orte in `places`, Einblendung über `FOUND` in `src/live.ts`.

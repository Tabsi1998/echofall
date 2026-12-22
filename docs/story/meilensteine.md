# Zerlegung nach der Demo (#57)

> Entwurf. Die Meilensteine und Issues sind **noch nicht auf GitHub angelegt** – das passiert nach Fabians Freigabe der Story-Bibel. Danach wird #57 durch diese Meilensteine ersetzt.
> Reihenfolge: Region für Region, jede bringt ihre Gegnerklasse und ein Stück Systeme mit. Jeder Meilenstein endet mit echten Ingame-Bildern und Video zur Abnahme und Messung in allen Grafikprofilen.

Gemeinsame Punkte in jedem Region-Meilenstein (nicht einzeln wiederholt): Hörzonen in `src/audio/zones.ts`, Texte in `de.ts` mit Drehbuch, Koop-Prüfung, Profil Niedrig ≥ 30 FPS, Credits für neue Assets.

## M3 · Grayford vollständig (Kapitel 2, Grundsysteme)
Vor den Regionen, weil alle Regionen darauf aufbauen.
- Drehbuch Kapitel 2 „Gegenzug“
- Güterbahnhof und Lokschuppen als Erweiterung des Hubs
- Lager im Wartesaal: speichern, schlafen, gemeinsame Truhe
- Crafting Grundstock: Rohstoffe, Werkbank, Medipack, Munition, Köder
- Draisine: reparieren, fahren, Weichen von Hand stellen
- Spielstand-Werte für die Enden (`saved`, `trust`, `doubt`, `trace`, `marcus`, `key`, `followed`) anlegen und aus Kapitel 1 setzen
- Wächter-Varianten *Schütze* und *Schild*
- Nebenmissionen Grayford (3)

## M4 · Region 2 Blackwood Forest (Kapitel 3–4)
- Drehbuch Kapitel 3 „Unter Fichten“ und 4 „Köhlerfeuer“
- Wald-Hub: Strecke, Zugwrack Zug 46, Sägewerk, Köhlerei, Schnee mit Spuren
- Gegnerklasse Spürer (Läufer, Horcher, Melder) mit Fährten und Wind
- Figuren Greta Hollmann und Tobi (Rocketbox)
- Fähigkeiten-Grundgerüst (drei Äste, erste Stufen)
- Zweite Waffe: Repetierbüchse, erste Aufsätze
- Nebenmissionen Blackwood (3)

## M5 · Region 3 Saltmere (Kapitel 5–6)
- Drehbuch Kapitel 5 „Salz und Stille“ und 6 „Der Chor“
- Kurort am See (Hotel, Wandelhalle, Eis) und Salzbergwerk mit Chorhalle
- Gegnerklasse Schwalbe (Späher, Rufer, Sprüher), Echos als Spielmechanik (Doppelruf, Vorlauf)
- Sammelstelle als friedliche Zone mit Menschen
- Waffe Bolzenschussgerät, Funkstörer
- Nebenmissionen Saltmere (3)

## M6 · Region 4 Ravensgate (Kapitel 7–8)
- Drehbuch Kapitel 7 „Stauwerk“ und 8 „Hochwasser“
- Talsperre, Turbinenhalle, Unterlieger-Dorf, steigendes Wasser
- Gegnerklasse Räumer (Fräse, Ramme, Kran), zerstörbare Deckung
- Elenas Geheimnis und Vertrauens-Entscheidung
- Lagerausbau Strom, Waffe Schrotflinte, EMP-Mine
- Nebenmissionen Ravensgate (3)

## M7 · Region 5 Aldermoor (Kapitel 9–10)
- Drehbuch Kapitel 9 „Zwei Stimmen“ und 10 „Moorlicht“
- Hochmoor mit Stegen und Nebel, Sanatorium
- Gegnerklasse Weber (Spinner, Taster, Funker)
- Echo-Marcus mit Scan-Erkennung, Belagerung als Koop-Höhepunkt
- Figur Schwester Agnes, echter Marcus
- Nebenmissionen Aldermoor (3)

## M8 · Region 6 Coldspire (Kapitel 11–12)
- Drehbuch Kapitel 11 „Seilschaft“ und 12 „Funkstille“
- Seilbahn mit fahrender Gondel, Gipfelstation, Sendeanlage, Wind und Klarheit
- Emma als Begleiterin (Figur, Stimme, eigenes Verhalten)
- Erster Hüter: Lawinenhüter
- Figur Kaito Brenner
- Nebenmissionen Coldspire (3)

## M9 · Region 7 Northgate (Kapitel 13–14)
- Drehbuch Kapitel 13 „Nordportal“ und 14 „Gegenverkehr“
- Logistikzentrum, Basistunnel, Zugverfolgung
- Hüter-Variante Torhüter, gemischte Gegnergruppen
- Elenas Zweig in Kapitel 14 (Vertrauen hoch/niedrig)
- Schlüsselteile 1–2
- Nebenmissionen Northgate (3)

## M10 · Region 8 Deep Meridian und die 4 Enden (Kapitel 15–16)
- Drehbuch Kapitel 15 „Traumhalle“ und 16 „Echofall“
- Rechenzentrum, Kühlhallen, Traumhalle (Simulationen als begehbare Bilder)
- Gespräch mit MORPHEUS im Kern, Auswahl mit Bedingungen
- Ende A „Stille“ mit Kernhüter-Kampf
- Ende B „Wachhabend“
- Ende C „Zwei Stimmen“
- Ende D „Echofall“
- Abspann je Ende mit Zählung `saved`
- Nebenmissionen Deep Meridian (3)

## Anlegen auf GitHub (nach Freigabe)
Je Abschnitt ein Meilenstein (Titel wie die Überschrift), je Punkt ein Issue mit Ziel, Umfang, „Fertig, wenn“. Vorschlag für die Reihenfolge der Anlage: M3 und M4 sofort, die übrigen erst, wenn M3 abgenommen ist – so bleibt die Planung beweglich.

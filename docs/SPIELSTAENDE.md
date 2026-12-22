# Spielstände (#49)

Logik in `src/save.ts` (ohne Browser, Tests in `tests/save.test.mjs`). `client.ts` reicht `localStorage` herein.

## Plätze
| Platz | Schlüssel | Wann |
|---|---|---|
| `auto` | `echofall.grayford.03.auto` | laufend (alle 2 s, Pause, Fensterwechsel, Menü); „Fortsetzen“ nimmt den neuesten Stand |
| `check` | `echofall.grayford.03.check` | Kontrollpunkt, sobald sich `progress(s)` ändert (Ziel, Fundstück, Ende). Während der Jagd wird gewartet (`checkpoint()`), sonst lädt man mitten in die Verfolgung |
| `camp1–3` | `echofall.grayford.03.camp1` … | von Hand in der Pause, nur in einem Lager aus `CAMPS` und nicht in der Jagd |

„Neue Geschichte“ leert `auto` und `check`, die Lager-Stände bleiben.

## Format und Übernahme
- Umschlag `{v, slot, at, time, goal, data:{s, yaw, pitch}}`, aktuell `VERSION = 2`.
- Version 1 (bis 0.4.0-dev) war der nackte Inhalt `{s, yaw, pitch}` unter `echofall.grayford.03` (davor `gig.grayford.03`, `src/store.ts` zieht ihn um).
- Dieser alte Einzelstand wird als `auto` gelesen, **solange es `echofall.grayford.03.auto` noch nicht gibt**. Er wird nie gelöscht; sobald einmal neu gespeichert ist, zählt nur noch der neue Platz.
- Neue Felder im Zustand: nichts tun, `upgrade()` ergänzt Fehlendes aus `initial()`/`spawn()`.
- Geändertes Format: `VERSION` hochzählen und in `upgrade()` einen Schritt ergänzen.
- Kaputte Stände und Stände aus einer neueren Version werden nicht geladen und nicht angefasst.

// Anzeige wichtiger Geräusche mit Richtung (#44). Reine Logik oben (in Node testbar), Darstellung im HUD unten.
import {t} from '../text/index.ts'

// Art des Geräuschs -> Text und Hörweite in m. Nicht aufgeführte (Einschläge, Treffer) zeigt die Anzeige nicht.
export const CUES: Record<string, {key: string, range: number}> = {
 step: {key: 'cue.step', range: 30}, shot: {key: 'cue.shot', range: 90}, gun: {key: 'cue.gun', range: 70}, charge: {key: 'cue.charge', range: 35},
 alert: {key: 'cue.alert', range: 70}, search: {key: 'cue.search', range: 45}, calm: {key: 'cue.calm', range: 45}, call: {key: 'cue.call', range: 70},
 radio: {key: 'cue.radio', range: 40}, down: {key: 'cue.down', range: 60}, boot: {key: 'cue.boot', range: 60},
}
export const cue = (kind: string, d: number) => {const c = CUES[kind]; return c && d <= c.range ? c.key : null}
// Richtung (rad, 0 vorn, + rechts) -> Pfeil in acht Stufen
const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']
export const arrow = (a: number) => ARROWS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]
// Platz auf einem Ring um das Fadenkreuz, in Prozent des Bildschirms (x nach rechts, y nach unten)
export const spot = (a: number, r = 22): [number, number] => [50 + Math.sin(a) * r, 50 - Math.cos(a) * r * 1.1]

const shown = new Map<string, {el: HTMLElement, until: number}>()
let box: HTMLElement | null = null
// Ein Geräusch melden. Gleiche Art erneuert die vorhandene Marke statt eine neue zu stapeln.
export function show(kind: string, d: number, a: number, now = performance.now()) {
 const key = cue(kind, d)
 if (!key || !(box ||= document.getElementById('cues'))) return false
 let m = shown.get(kind)
 if (!m) {const el = document.createElement('div'); box.append(el); m = {el, until: 0}; shown.set(kind, m)}
 const [x, y] = spot(a)
 m.el.textContent = arrow(a) + ' ' + t(key); m.el.style.left = x + '%'; m.el.style.top = y + '%'
 m.el.style.opacity = String(Math.max(.45, 1 - d / CUES[kind].range * .55)); m.until = now + 1800
 return true
}
// Jeden Frame: abgelaufene Marken entfernen; clear() leert alles (Menü, Pause, Option aus)
export function tick(now = performance.now()) {for (const [k, m] of shown) if (now > m.until) {m.el.remove(); shown.delete(k)}}
export function clear() {for (const m of shown.values()) m.el.remove(); shown.clear()}

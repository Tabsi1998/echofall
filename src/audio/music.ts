// Dynamische Musik im Spiel (#41): drei taktgleiche Schleifen laufen ab demselben Zeitpunkt still mit,
// score.ts bestimmt die Stufe, hier werden die Pegel auf die nächste Takt- bzw. Schlaggrenze gelegt.
// Dateien aus tools/audio/build_music.py, Lautstärke über den Regler Musik.
import * as audio from './engine'
import {LAYERS, Layer, Level, MIX, Score, changeAt, create, fadeFor, step} from './score'

const A = 'assets/audio/'
// Grundpegel: bei Standardreglern liegt das Erkunden leiser als die Menümusik, der Kampf trägt über den Regen
const GAIN: Record<Layer, number> = {explore: 1.7, tension: 1.8, combat: 2}
type Loop = NonNullable<ReturnType<typeof audio.loop>>
let ready: Promise<unknown> | null = null, stems: Partial<Record<Layer, Loop>> = {}, t0 = 0, on = false
let st: Score = create(), level: Level = 0, changes = 0, lastAt = 0

export const init = () => ready ||= Promise.allSettled(LAYERS.map(k => audio.load('music.' + k, A + 'music_' + k + '.ogg')))

// Spielbeginn: alle Schichten starten stumm auf denselben Zeitpunkt, die erste Stufe kommt aus update()
export function enter() {
 if (on) return
 on = true; st = create(); level = 0
 init().then(() => {
  if (!on || stems.explore) return
  t0 = audio.now() + .15
  for (const k of LAYERS) {const l = audio.loop('music.' + k, {bus: 'music', gain: 0, fade: .1, at: t0}); if (l) stems[k] = l}
 })
}
// Zurück ins Menü oder Seitenwechsel: ausblenden und Schleifen freigeben
export function leave(seconds = 2) {
 on = false
 for (const l of Object.values(stems)) l.stop(seconds)
 stems = {}; level = 0
}
// Jeden Frame im Spiel. held: Pause, Ende oder Verbindung weg – dann schweigt die Musik, ohne den Faden zu verlieren.
export function update(dt: number, mode: string, held = false) {
 if (!on || !stems.explore) return
 const next = step(st, dt, mode, held)
 if (next === level) return
 const at = held ? audio.now() : changeAt(audio.now(), t0, level, next)
 for (const k of LAYERS) {
  // Alle Schichten neu setzen, auch unveränderte: eine noch laufende Blende (z. B. Kampf klingt aus) gilt sonst in der Pause weiter
  const from = MIX[level][k], to = MIX[next][k]
  stems[k]!.gain(to * GAIN[k], held ? .3 : fadeFor(k, to > from), at)
 }
 level = next; changes++; lastAt = at
}
export const dev = {get level() {return level}, get changes() {return changes}, get t0() {return t0}, get lastAt() {return lastAt}, playing: () => !!stems.explore, on: () => on, score: () => ({...st})}

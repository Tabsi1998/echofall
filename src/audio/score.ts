// Dynamische Musik (#41): welche Schicht wann spielt. Reine Logik ohne Web Audio, in Node testbar; music.ts setzt sie um.
// Drei taktgleiche Schichten aus tools/audio/build_music.py (96 BPM, 4/4, 8 Takte = 20 s, d-Moll).
// Stufen: 0 Stille, 1 Erkunden, 2 Spannung, 3 Kampf. Stille ist Absicht: Erkunden spielt eine Weile und macht dann Pause.
export const SCORE = {
 bpm: 96, beats: 4, bars: 8,
 lead: 6,              // s Stille nach dem Spielstart, bevor das Erkunden einsetzt
 explore: 80,          // s spielt das Erkunden am Stück, danach Stille
 silence: [75, 150],   // s Stille, dann kommt das Erkunden wieder (zufällig im Bereich)
 settle: 30,           // s Ausklang nach Kampf oder Suche, bevor es still wird („Ruhe“)
}
export const LAYERS = ['explore', 'tension', 'combat'] as const
export type Layer = typeof LAYERS[number]
export type Level = 0 | 1 | 2 | 3
// Pegel je Stufe und Schicht (0..1). Spannung trägt die Fläche weiter, im Kampf rückt sie zurück.
export const MIX: Record<Level, Record<Layer, number>> = {
 0: {explore: 0, tension: 0, combat: 0},
 1: {explore: 1, tension: 0, combat: 0},
 2: {explore: .6, tension: 1, combat: 0},
 3: {explore: .35, tension: .85, combat: 1},
}
export const beat = () => 60 / SCORE.bpm
export const bar = () => beat() * SCORE.beats
export const loopLength = () => bar() * SCORE.bars
// Nächste Takt- bzw. Schlaggrenze ab now, gezählt ab t0 (Start der Schleifen). Liegt now genau auf der Grenze, gilt sie.
export function nextAt(now: number, t0: number, unit: number) {
 if (now <= t0) return t0
 return t0 + Math.ceil((now - t0) / unit - 1e-9) * unit
}
// Wann eine neue Stufe greift: hinein in den Kampf auf den nächsten Schlag (sonst käme die Musik zu spät), alles andere auf den nächsten Takt.
export function changeAt(now: number, t0: number, from: Level, to: Level) {
 return nextAt(now, t0, to === 3 && from < 3 ? beat() : bar())
}
// Blendzeit je Schicht: lauter werden zügig, leiser werden langsam (der Kampf klingt über einen Takt aus).
export function fadeFor(layer: Layer, up: boolean) {
 if (up) return layer === 'combat' ? .2 : layer === 'tension' ? 1.2 : 4
 return layer === 'combat' ? bar() : layer === 'tension' ? bar() * 1.5 : 6
}
// Wächter-Zustand → gewünschte Stufe. Jagd = Kampf, Suche = Spannung, Streife und heruntergefahren = Erkunden (mit Pausen).
export function want(mode: string): Level {return mode === 'hunt' ? 3 : mode === 'search' ? 2 : 1}

export type Score = {level: Level, play: number, quiet: number}
export const create = (): Score => ({level: 0, play: 0, quiet: SCORE.lead})
// Ein Schritt: dt in s, mode des Wächters, held = Pause/Menü/Ende (Musik schweigt, Zeitgeber laufen nicht weiter).
// rnd für die Länge der Stille (Tests geben ihn fest vor).
export function step(st: Score, dt: number, mode: string, held = false, rnd = Math.random): Level {
 if (held) return 0
 const w = want(mode)
 if (w >= 2) {st.level = w; st.play = 0; st.quiet = 0; return w}
 // Nach Suche oder Kampf: das Erkunden klingt noch `settle` Sekunden nach, dann Stille
 if (st.level >= 2) {st.level = 1; st.play = SCORE.explore - SCORE.settle; return 1}
 if (st.level === 0) {
  if ((st.quiet -= dt) > 0) return 0
  st.level = 1; st.play = 0
  return 1
 }
 if ((st.play += dt) >= SCORE.explore) {
  st.level = 0; st.quiet = SCORE.silence[0] + rnd() * (SCORE.silence[1] - SCORE.silence[0])
  return 0
 }
 return 1
}

// Raumklang (#40) und Zustandsklang des Wächters (#15): reine Geometrie und Stellwerte, in Node testbar.
// Die Web-Audio-Seite steht in engine.ts (Panner, Filter, Faltungshall), die Aufrufe in ambience.ts.
import {zone} from './zones.ts' // mit Endung: Node-Tests laden die Datei direkt
import {walls, props, tracks} from '../sim.ts'

// Räume für den Hall. Feiner als zone(): drinnen unterscheidet Wartungsraum, Depot und Stellwerk.
export type Room = 'open' | 'platform' | 'depot' | 'maintenance' | 'signal'
const within = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => x > x0 && x < x1 && z > z0 && z < z1
export function room(x: number, z: number): Room {
 if (within(x, z, -17, -9, -8, 2)) return 'maintenance'
 if (within(x, z, -16, -4.6, -52, -40)) return 'depot'
 if (within(x, z, 17, 22, -30, -24)) return 'signal'
 return zone(x, z) === 'roof' ? 'platform' : 'open'
}
// Hall je Raum: Länge (s), Anteil des Hallsignals, Klangfarbe (Hz, dunkler = tiefer), erste Rückwürfe (s) und ihre Stärke.
// Freifläche: kaum Raum, dafür das Echo von den Bergen (siehe echo()).
export const REVERB: Record<Room, {seconds: number, wet: number, tone: number, early: number[], earlyGain: number}> = {
 open: {seconds: .7, wet: .08, tone: 2600, early: [], earlyGain: 0},
 platform: {seconds: 1.3, wet: .2, tone: 5200, early: [.011, .019, .031], earlyGain: .5},         // Blechdach über Pflaster: hell, flatternd
 depot: {seconds: 2.6, wet: .32, tone: 3200, early: [.024, .041, .067, .09], earlyGain: .42},     // hohe Halle aus Ziegel und Stahl
 maintenance: {seconds: .55, wet: .22, tone: 2400, early: [.006, .011], earlyGain: .55},          // kleiner Raum voller Regale: kurz, dicht
 signal: {seconds: .45, wet: .2, tone: 3600, early: [.005, .009], earlyGain: .5},                 // Stellwerk: Holz und Glas
}
// Impulsantwort für den Faltungshall: abklingendes Rauschen, über die Zeit dunkler, dazu frühe Rückwürfe. Zwei Kanäle (Breite).
// rnd: Zufallsquelle (Tests geben eine feste vor).
export function impulse(r: Room, rate: number, rnd: () => number = Math.random) {
 const P = REVERB[r], n = Math.max(1, Math.round(P.seconds * rate)), out = [new Float32Array(n), new Float32Array(n)]
 for (const ch of out) {
  let lp = 0
  for (let i = 0; i < n; i++) {
   const t = i / rate
   // Tiefpass einer Ordnung, dessen Grenze mit der Zeit sinkt: Höhen sterben schneller (Luft, weiche Flächen)
   const cut = P.tone * Math.exp(-t / P.seconds * 1.6) + 200, a = 1 - Math.exp(-2 * Math.PI * cut / rate)
   lp += a * ((rnd() * 2 - 1) - lp)
   ch[i] = lp * Math.exp(-6.9 * t / P.seconds) * Math.min(1, t / .004) // -60 dB am Ende, weicher Anfang
  }
  for (const e of P.early) {const i = Math.round((e + rnd() * .002) * rate); if (i < n) ch[i] += P.earlyGain * (rnd() < .5 ? -1 : 1)}
  let peak = 0
  for (const v of ch) peak = Math.max(peak, Math.abs(v))
  if (peak > 0) for (let i = 0; i < n; i++) ch[i] /= peak
 }
 return out
}
// Luftdämpfung: Höhen verschwinden mit der Entfernung (Grenzfrequenz in Hz). Im Regen schneller als bei trockener Luft.
export const air = (d: number) => Math.max(1400, 18000 * Math.exp(-Math.max(0, d) / 70))

type Rect = number[]
// Schneidet die Strecke das Rechteck [x, z, breite, tiefe] (Mitte und Maße wie in sim.ts)?
function cuts(x0: number, z0: number, x1: number, z1: number, [cx, cz, w, d]: Rect) {
 const minX = cx - w / 2, maxX = cx + w / 2, minZ = cz - d / 2, maxZ = cz + d / 2
 let t0 = 0, t1 = 1
 const dx = x1 - x0, dz = z1 - z0
 for (const [p, q] of [[-dx, x0 - minX], [dx, maxX - x0], [-dz, z0 - minZ], [dz, maxZ - z0]]) {
  if (p === 0) {if (q < 0) return false; continue}
  const r = q / p
  if (p < 0) {if (r > t1) return false; if (r > t0) t0 = r} else {if (r < t0) return false; if (r < t1) t1 = r}
 }
 return t0 < t1 && t1 > 0 && t0 < 1
}
// Verdeckung zwischen Hörer und Quelle: jede Wand dämpft deutlich und schluckt Höhen, Wagen etwas weniger,
// Stützen und Bänke gar nicht. Das Depottor zählt nur, solange es zu ist (open = Tor offen) – offene Türen lassen den Klang durch.
export function occlusion(lx: number, lz: number, sx: number, sz: number, open = true) {
 const solid = [...walls, ...(open ? [] : [[-10, -40, 4, .3]])]
 let w = 0, c = 0
 for (const r of solid) if (cuts(lx, lz, sx, sz, r)) w++
 for (const r of props) if (r[2] * r[3] > 4 && cuts(lx, lz, sx, sz, r)) c++ // nur große Teile (Wagen, Fundament, Werkbank)
 const k = Math.min(3, w + c * .5)
 return {walls: w, gain: k ? .45 ** k : 1, cutoff: k ? Math.max(380, 2400 / k) : 22000}
}
// Echo von den Bergen: nur wer im Freien steht, hört es. Kommt spät (Berge rund 300 m weg), leiser und dumpf, für laute Quellen.
// Die Richtung ist die Gegenseite der Quelle (die Wand hinter dem Hörer wirft zurück).
export function echo(d: number, r: Room, loud = 1) {
 if (r !== 'open' && r !== 'platform') return null
 const delay = (600 - Math.min(d, 280)) / 343, g = loud * (r === 'open' ? .32 : .18) * Math.max(.25, 1 - d / 400)
 return g > .02 ? {delay, gain: g, cutoff: 1100} : null
}

// Untergrund unter dem Fuß des Wächters: Schiene (Schienenkopf je Gleis ±0,72 m), Schotter im Gleisfeld, sonst Beton/Pflaster.
export type BotGround = 'rail' | 'gravel' | 'stone'
export function botGround(x: number, z: number): BotGround {
 if (x > -3 && x < 14 && tracks.some(t => Math.abs(Math.abs(x - t) - .72) < .22)) return 'rail'
 return x > -3 && x < 14 ? 'gravel' : 'stone'
}

// Zustand des Wächters, wie man ihn hört. sight: er hat das Ziel gerade im Blick (Jagd mit frischer Sichtung oder Zielen),
// hunt: Jagd ohne Sicht (er rückt nach), frozen: vom Impuls eingefroren, down: heruntergefahren.
export type BotState = 'patrol' | 'sight' | 'hunt' | 'search' | 'frozen' | 'down'
export function botState(b: {mode?: string, seen?: number, aim?: number, burst?: number}, freeze = 0): BotState {
 if (b.mode === 'down') return 'down'
 if (freeze > 0) return 'frozen'
 if (b.mode === 'hunt') return (b.aim || 0) > 0 || (b.burst || 0) > 0 || (b.seen || 0) > 4.4 ? 'sight' : 'hunt'
 return b.mode === 'search' ? 'search' : 'patrol'
}
// Klang je Zustand (mit geschlossenen Augen unterscheidbar):
// hum: Pegel und Tonhöhe von Aggregat/Scheinwerfer, layer: eigene Schleife des Zustands, servo: Antrieb pro Bewegung.
// Streife: ruhiges Summen. Sicht: schnelles, hohes Zielticken. Jagd: Aggregat unter Last, tiefes Pochen.
// Suche: wandernder Abtastton. Eingefroren: Summen sackt ab, es knistert. Ausgefallen: still.
export const STATE: Record<BotState, {hum: number, rate: number, layer: string, layerGain: number, layerRate: number, servo: number}> = {
 patrol: {hum: .45, rate: 1, layer: '', layerGain: 0, layerRate: 1, servo: 1},
 sight: {hum: .6, rate: 1.12, layer: 'walker_lock', layerGain: .55, layerRate: 1, servo: 1.15},
 hunt: {hum: .75, rate: 1.06, layer: 'walker_strain', layerGain: .6, layerRate: 1, servo: 1.3},
 search: {hum: .5, rate: .97, layer: 'walker_seek', layerGain: .5, layerRate: 1, servo: .9},
 frozen: {hum: .35, rate: .62, layer: 'walker_frozen', layerGain: .7, layerRate: 1, servo: 0},
 down: {hum: 0, rate: .5, layer: '', layerGain: 0, layerRate: 1, servo: 0},
}
// Hörweite der Wächter-Schleifen (m), ab da still
export const BOT_RANGE = 30

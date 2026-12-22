// Lippenbewegung (#22): Mundformen über die Zeit, vorab berechnet. In Node testbar.
// Die 15 Formen sind die Viseme der Rocketbox-Köpfe (Morph-Ziele AA_VI_00_Sil … AA_VI_14_U, Reihenfolge wie dort).
// Spur = {rate, v, a}: je Bild ein Zeichen für die Form (Index als Base-36) und eines für die Öffnung (0…9).
// Mit Tonaufnahme kommt die Spur aus der Datei (tools/audio/build_voice.py), sonst aus dem Text der Zeile.
export const VISEMES = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'] as const
export type Viseme = typeof VISEMES[number]
export type Track = {rate: number, v: string, a: string}
export const RATE = 30
const V = (k: Viseme) => VISEMES.indexOf(k)

// Laute im Deutschen → Mundform und Dauer (in Takten). Längere Buchstabenfolgen zuerst.
const SOUNDS: [string, Viseme, number][] = [
 ['sch', 'CH', 1.6], ['ch', 'CH', 1.3], ['ie', 'I', 2.2], ['ei', 'aa', 2.4], ['ai', 'aa', 2.4], ['au', 'O', 2.4], ['eu', 'O', 2.4], ['äu', 'O', 2.4],
 ['ng', 'nn', 1], ['ck', 'kk', 1], ['qu', 'kk', 1.4], ['ph', 'FF', 1.1], ['th', 'DD', 1], ['tz', 'SS', 1.3], ['pf', 'FF', 1.3],
 ['a', 'aa', 2], ['ä', 'E', 2], ['e', 'E', 1.6], ['i', 'I', 1.6], ['y', 'I', 1.6], ['o', 'O', 2], ['ö', 'E', 2], ['u', 'U', 1.9], ['ü', 'U', 1.9],
 ['b', 'PP', 1], ['p', 'PP', 1], ['m', 'PP', 1.1], ['f', 'FF', 1.1], ['v', 'FF', 1.1], ['w', 'FF', 1.1],
 ['d', 'DD', .9], ['t', 'DD', .9], ['n', 'nn', .9], ['l', 'nn', 1], ['k', 'kk', 1], ['g', 'kk', 1], ['c', 'kk', 1], ['x', 'kk', 1.4], ['h', 'kk', .6],
 ['s', 'SS', 1.1], ['ß', 'SS', 1.1], ['z', 'SS', 1.2], ['j', 'I', 1], ['r', 'RR', .9],
]
const VOWEL = new Set<Viseme>(['aa', 'E', 'I', 'O', 'U'])
// Öffnung je Form (0…1): Vokale weit, Lippenschluss zu
const OPEN: Record<Viseme, number> = {sil: 0, PP: .15, FF: .35, TH: .4, DD: .45, kk: .45, CH: .5, SS: .4, nn: .4, RR: .5, aa: 1, E: .8, I: .7, O: .85, U: .65}

// Spur aus dem Text: Laute nacheinander, Pausen an Leerzeichen und Satzzeichen, gestreckt auf die Sprechdauer
export function fromText(text: string, duration: number): Track {
 const seq: [number, number, number][] = [] // [Form, Takte, Öffnung]
 const s = text.toLowerCase()
 for (let i = 0; i < s.length;) {
  const c = s[i]
  if (/[.!?…]/.test(c)) {seq.push([0, 3, 0]); i++; continue}
  if (/[,;:–—-]/.test(c)) {seq.push([0, 1.8, 0]); i++; continue}
  if (/\s/.test(c)) {seq.push([0, .5, 0]); i++; continue}
  const hit = SOUNDS.find(([g]) => s.startsWith(g, i))
  if (!hit) {i++; continue}
  const [g, v, len] = hit
  seq.push([V(v), len, OPEN[v] * (VOWEL.has(v) ? 1 : .8)]); i += g.length
 }
 const total = seq.reduce((n, x) => n + x[1], 0) || 1
 const frames = Math.max(1, Math.round(duration * RATE))
 let v = '', a = '', at = 0, k = 0
 for (let f = 0; f < frames; f++) {
  const beat = (f + .5) / frames * total
  while (k < seq.length - 1 && at + seq[k][1] <= beat) {at += seq[k][1]; k++}
  const [form, , open] = seq[k] || [0, 1, 0]
  v += form.toString(36); a += Math.round(open * 9)
 }
 return {rate: RATE, v, a}
}

// Gewichte aller Formen zur Zeit t (s), weich zwischen zwei Bildern überblendet. Außerhalb der Spur: geschlossen.
export function mouthAt(track: Track | null, t: number, out = new Array(VISEMES.length).fill(0)) {
 out.fill(0)
 if (!track || t < 0) return out
 const n = track.v.length, x = t * track.rate
 if (x >= n) return out
 const i = Math.floor(x), f = x - i
 const add = (j: number, w: number) => {if (j < n) out[parseInt(track.v[j], 36) || 0] += w * (+track.a[j] || 0) / 9}
 add(i, 1 - f); add(i + 1, f)
 return out
}
// Dauer der Spur in Sekunden
export const length = (track: Track) => track.v.length / track.rate
// Wie weit der Mund insgesamt offen ist (0…1), z. B. für den Kiefer, wenn ein Kopf keine Viseme hat
export const openness = (w: number[]) => Math.min(1, w.reduce((n, x, i) => n + x * OPEN[VISEMES[i]], 0))

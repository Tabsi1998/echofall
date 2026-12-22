// Vorberechnetes indirektes Licht (#34), ohne Three.js und damit in Node testbar.
// Eine Karte von oben über den Bahnhof (0,5 m je Feld):
// - Abdeckung: Unter dem Bahnsteigdach und in Räumen kommt weniger Himmelslicht an (Himmel/Hemisphäre und Umgebung
//   werden gedämpft). Zum offenen Rand hin nimmt die Abdeckung weich ab, so wirkt die Dachunterseite nicht mehr flach.
// - Rückstrahlung: Jede feste Lampe hellt ihre Umgebung indirekt auf (Abfall mit dem Abstand), auch wenn sie gerade
//   kein echtes Licht aus dem Lichtpool hat. Lampen in Räumen strahlen nur im eigenen Raum zurück.
// Der Shader (gi.ts) liest beide Karten mit der Weltlage jedes Bildpunkts.
export type Cover = {name: string, x0: number, x1: number, z0: number, z1: number, top: number, sky: number, edge: number, room: boolean}
// top: Oberkante des Dachs (darüber und auf der Dachfläche gilt freier Himmel), sky: Himmelsanteil darunter,
// edge: Breite des weichen Übergangs zum offenen Rand in m. Grundriss wie src/audio/zones.ts.
export const COVERS: Cover[] = [
 {name: 'dach', x0: -9.3, x1: -2.5, z0: -33, z1: 26, top: 4.75, sky: .4, edge: 2.2, room: false},
 {name: 'wartungsraum', x0: -16.6, x1: -9.4, z0: -7.6, z1: 1.6, top: 10, sky: .16, edge: .6, room: true},
 {name: 'depot', x0: -15.6, x1: -5, z0: -51.6, z1: -40.4, top: 7.4, sky: .22, edge: .8, room: true},
 {name: 'stellwerk', x0: 17.3, x1: 21.7, z0: -29.7, z1: -24.3, top: 5.7, sky: .3, edge: .6, room: true},
]
export const AREA = {x: -64, z: -72, w: 128, d: 128, n: 256}
export type Lamp = {x: number, y: number, z: number, color: number, intensity: number, distance: number}
// Farbwert (sRGB, hex) → linear, wie THREE.Color.setHex
export function linear(hex: number): [number, number, number] {
 const f = (c: number) => {c /= 255; return c < .04045 ? c * .0773993808 : Math.pow(c * .9478672986 + .0521327014, 2.4)}
 return [f(hex >> 16 & 255), f(hex >> 8 & 255), f(hex & 255)]
}
export const BOUNCE = .08
const inside = (c: Cover, x: number, z: number) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1
export function coverAt(x: number, z: number) {
 for (const c of COVERS) if (inside(c, x, z)) {
  const d = Math.min(x - c.x0, c.x1 - x, z - c.z0, c.z1 - z), k = Math.min(1, d / c.edge), e = k * k * (3 - 2 * k)
  return {cover: c, occl: (1 - c.sky) * e, top: c.top}
 }
 return {cover: null as Cover | null, occl: 0, top: 0}
}
// Rückstrahlung einer Lampe am Boden (x, z), linear, ohne Raumprüfung
export function bounceAt(l: Lamp, x: number, z: number) {
 const d2 = (x - l.x) ** 2 + (z - l.z) ** 2 + l.y * l.y, reach = l.distance * 1.6
 if (d2 > reach * reach) return 0
 const win = 1 - d2 / (reach * reach)
 return l.intensity * BOUNCE * win * win / (1 + d2)
}
// cover: R = Abdeckung (0 = freier Himmel), G = Oberkante / 10 m. bounce: RGB / scale. Null überall heißt: keine Wirkung.
export function bake(lamps: Lamp[]) {
 const {x: ax, z: az, w, d, n} = AREA, cover = new Uint8Array(n * n * 4), raw = new Float32Array(n * n * 3)
 const lampRoom = lamps.map(l => coverAt(l.x, l.z).cover)
 const cols = lamps.map(l => linear(l.color))
 let max = 0
 for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  const x = ax + (i + .5) * w / n, z = az + (j + .5) * d / n, o = j * n + i, c = coverAt(x, z)
  cover[o * 4] = Math.round(c.occl * 255); cover[o * 4 + 1] = Math.round(Math.min(1, c.top / 10) * 255); cover[o * 4 + 3] = 255
  const here = c.cover?.room ? c.cover : null
  for (let k = 0; k < lamps.length; k++) {
   const room = lampRoom[k]?.room ? lampRoom[k] : null
   if (room !== here) continue // Wände halten das Licht im Raum bzw. draußen
   const e = bounceAt(lamps[k], x, z)
   if (e <= 0) continue
   for (let ch = 0; ch < 3; ch++) raw[o * 3 + ch] += e * cols[k][ch]
  }
  max = Math.max(max, raw[o * 3], raw[o * 3 + 1], raw[o * 3 + 2])
 }
 const bounce = new Uint8Array(n * n * 4), scale = max || 1
 for (let o = 0; o < n * n; o++) {for (let ch = 0; ch < 3; ch++) bounce[o * 4 + ch] = Math.round(raw[o * 3 + ch] / scale * 255); bounce[o * 4 + 3] = 255}
 return {cover, bounce, scale, n}
}

import {KEYS} from '../store.ts'
// Leistungsprofile. Werte sind Budgets, keine Versprechen: Messung mit tests/shots.cjs.
export type Profile = {
 name: string, scale: number, ao: boolean, aoHalf: boolean, shadow: number, lampShadows: number,
 smaa: boolean, grass: number, rain: number, trees: number, fps: number, mist: number, spots: number, points: number,
 // taa: zeitliche Kantenglättung als Vorgabe; budget: Bildpunkte (Mio.), die beim automatischen Hochskalieren höchstens gerechnet werden
 taa: boolean, budget: number, shadowSoft: number
}
export const profiles: Record<string, Profile> = {
 niedrig: {name: 'Niedrig', scale: .58, ao: false, aoHalf: true, shadow: 1024, lampShadows: 0, smaa: false, grass: .3, rain: 3000, trees: .5, fps: 30, mist: 8, spots: 2, points: 1, taa: false, budget: 1, shadowSoft: 1},
 mittel: {name: 'Mittel', scale: .8, ao: true, aoHalf: true, shadow: 2048, lampShadows: 1, smaa: true, grass: .6, rain: 7000, trees: .75, fps: 60, mist: 16, spots: 4, points: 3, taa: true, budget: 1.6, shadowSoft: 2},
 hoch: {name: 'Hoch', scale: 1, ao: true, aoHalf: true, shadow: 2048, lampShadows: 2, smaa: true, grass: 1, rain: 12000, trees: 1, fps: 60, mist: 30, spots: 5, points: 4, taa: true, budget: 2.4, shadowSoft: 2.5},
 ultra: {name: 'Ultra', scale: 1, ao: true, aoHalf: false, shadow: 4096, lampShadows: 4, smaa: true, grass: 1.6, rain: 20000, trees: 1.4, fps: 60, mist: 46, spots: 8, points: 6, taa: true, budget: 3.7, shadowSoft: 3},
}
export const order = ['niedrig', 'mittel', 'hoch', 'ultra']
// Onboard-Grafik startet konservativ, dedizierte Karten auf Hoch.
export function detect(gl: WebGLRenderingContext): string {
 const q = new URLSearchParams(location.search).get('q')
 if (q && profiles[q]) return q
 try {
  const saved = JSON.parse(localStorage.getItem(KEYS.graphics) || 'null')
  if (saved && profiles[saved]) return saved
 } catch {}
 const ext = gl.getExtension('WEBGL_debug_renderer_info')
 const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
 return /Intel|UHD|Iris|Mali|Adreno|SwiftShader/i.test(name) ? 'niedrig' : 'hoch'
}
export function remember(key: string) {try {localStorage.setItem(KEYS.graphics, JSON.stringify(key))} catch {}}

// Bild (#35): Kantenglättung und Hochskalieren. DLSS gibt es im Browser nicht; Ersatz ist zeitliches Hochskalieren:
// Das Bild wird kleiner gerechnet, die TAA-Stufe setzt es mit versetzten Abtastpunkten über mehrere Bilder in voller Größe zusammen.
export type AA = 'taa' | 'smaa'
export type Upscale = 'native' | 'auto' | 'perf'
export type Image = {aa: AA, up: Upscale}
export const UPSCALE: Upscale[] = ['native', 'auto', 'perf']
export function imageDefault(p: Profile): Image {return {aa: p.taa ? 'taa' : 'smaa', up: p.taa ? 'auto' : 'native'}}
// saved: gespeicherte Wahl je Profil ({hoch: {aa, up}, …}), damit TAA von Hoch nicht auf Niedrig mitwandert.
// query: Adress-Schalter ?taa=0|1, ?up=… nur zum Vergleichen; sie gelten für diesen Aufruf und werden nie gespeichert.
export function imageOptions(p: Profile, key: string, saved: any, query = ''): Image {
 const out = imageDefault(p), mine = saved && typeof saved === 'object' ? saved[key] : null
 if (mine && (mine.aa === 'taa' || mine.aa === 'smaa')) out.aa = mine.aa
 if (mine && UPSCALE.includes(mine.up)) out.up = mine.up
 const q = new URLSearchParams(query)
 if (q.get('taa') === '0') out.aa = 'smaa'; else if (q.get('taa') === '1') out.aa = 'taa'
 const up = q.get('up') as Upscale; if (up && UPSCALE.includes(up)) out.up = up
 return out
}
function savedImages() {try {return JSON.parse(localStorage.getItem(KEYS.image) || 'null')} catch {return null}}
// Fürs Spiel mit Adress-Schaltern, für die Einstellungen ohne (sonst würde ein ?taa=0 beim nächsten Ändern gespeichert)
export function readImage(key: string, withQuery = true): Image {
 const p = profiles[key] || profiles.hoch
 return imageOptions(p, key, savedImages(), withQuery && typeof location !== 'undefined' ? location.search : '')
}
export function rememberImage(key: string, v: Image) {
 const all = savedImages(), out = all && typeof all === 'object' && !Array.isArray(all) && !('aa' in all) ? all : {}
 out[key] = {aa: v.aa, up: v.up}
 try {localStorage.setItem(KEYS.image, JSON.stringify(out))} catch {}
}
// Adress-Schalter, die eine gespeicherte Wahl überstimmen; „Neu laden und anwenden“ nimmt sie heraus
export const OVERRIDES = ['q', 'taa', 'up', 'gi']
// Indirektes Licht (#34): an, außer ?gi=0 (für Vorher/Nachher-Messungen, siehe docs/LEISTUNG.md)
export function giEnabled(query = typeof location === 'undefined' ? '' : location.search) {return new URLSearchParams(query).get('gi') !== '0'}
// Auflösungsplan: out = Pixelverhältnis der Ausgabe, render = Pixelverhältnis, in dem die Szene gerechnet wird.
// Ohne TAA wie bisher: beides gleich (Profil-Skala, der Browser streckt das Bild). Mit TAA ist die Ausgabe immer scharf,
// gerechnet wird mit der Profil-Skala, bei „auto“ zusätzlich höchstens profile.budget Millionen Bildpunkte, bei „perf“ halbe Kantenlänge.
export function renderPlan(p: Profile, img: Image, w: number, h: number, dpr: number) {
 const out = Math.min(dpr, 1.5)
 if (img.aa !== 'taa') {const r = out * p.scale; return {out: r, render: r, factor: 1}}
 const px = w * h * out * out / 1e6
 let factor = p.scale
 if (img.up === 'auto') factor = Math.min(factor, Math.sqrt(p.budget / Math.max(px, 1e-6)))
 if (img.up === 'perf') factor = Math.min(factor, .5)
 factor = Math.max(.5, Math.min(1, factor))
 return {out, render: out * factor, factor}
}
// Abtastversatz je Bild (Halton 2/3, 8 Punkte), in Bildpunkten -0,5…0,5
export function halton(i: number, b: number) {let f = 1, r = 0; while (i > 0) {f /= b; r += f * (i % b); i = Math.floor(i / b)} return r}
export function jitter(frame: number): [number, number] {const i = frame % 8 + 1; return [halton(i, 2) - .5, halton(i, 3) - .5]}

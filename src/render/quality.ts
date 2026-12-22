import {KEYS} from '../store.ts'
// Leistungsprofile. Werte sind Budgets, keine Versprechen: Messung mit tests/shots.cjs.
// fps: Ziel der dynamischen Auflösung, cap: Bildraten-Deckel (0 = Bildschirmtakt), minScale: so weit darf die Auflösung sinken,
// post: Nachbearbeitung (AO, Bloom, Grading, SMAA), shadow: Kantenlänge der Mond-Schattenkarte (0 = keine Schatten)
export type Profile = {
 name: string, scale: number, minScale: number, post: boolean, ao: boolean, aoHalf: boolean, shadow: number, lampShadows: number,
 smaa: boolean, grass: number, rain: number, trees: number, fps: number, cap: number, mist: number, spots: number, points: number
}
export const profiles: Record<string, Profile> = {
 sehrniedrig: {name: 'Sehr niedrig', scale: .5, minScale: .35, post: false, ao: false, aoHalf: true, shadow: 0, lampShadows: 0, smaa: false, grass: .12, rain: 1200, trees: .3, fps: 30, cap: 30, mist: 4, spots: 1, points: 1},
 niedrig: {name: 'Niedrig', scale: .58, minScale: .4, post: true, ao: false, aoHalf: true, shadow: 1024, lampShadows: 0, smaa: false, grass: .3, rain: 3000, trees: .5, fps: 30, cap: 30, mist: 8, spots: 2, points: 1},
 mittel: {name: 'Mittel', scale: .8, minScale: .55, post: true, ao: true, aoHalf: true, shadow: 2048, lampShadows: 1, smaa: true, grass: .6, rain: 7000, trees: .75, fps: 60, cap: 60, mist: 16, spots: 4, points: 3},
 hoch: {name: 'Hoch', scale: 1, minScale: .7, post: true, ao: true, aoHalf: true, shadow: 2048, lampShadows: 2, smaa: true, grass: 1, rain: 12000, trees: 1, fps: 60, cap: 0, mist: 30, spots: 5, points: 4},
 ultra: {name: 'Ultra', scale: 1, minScale: .75, post: true, ao: true, aoHalf: false, shadow: 4096, lampShadows: 4, smaa: true, grass: 1.6, rain: 20000, trees: 1.4, fps: 60, cap: 0, mist: 46, spots: 8, points: 6},
}
export const order = ['sehrniedrig', 'niedrig', 'mittel', 'hoch', 'ultra']
// Sparsames Wächter-Modell für die beiden unteren Stufen
export const lowModel = (key: string) => key === 'sehrniedrig' || key === 'niedrig'

// Grafikchip nach Name (WEBGL_debug_renderer_info, unter Windows als ANGLE-Zeile):
// Software-Darstellung → Sehr niedrig, Onboard-Grafik (Intel, AMD-APU, Handy) → Niedrig, sonst Hoch.
// AMD-Onboard heißt „AMD Radeon(TM) Graphics“, „Radeon Vega 8 Graphics“ oder „Radeon 780M“; dedizierte Karten tragen RX, Pro, R9 …
const SOFTWARE = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i
const ONBOARD = /Intel|UHD|Iris|Mali|Adreno|PowerVR|Radeon(\(TM\))? Graphics|Radeon(\(TM\))? (R[2-7] )?Graphics|Vega \d+|Radeon(\(TM\))? \d{3}M\b/i
export function classify(renderer: string): string {
 if (SOFTWARE.test(renderer)) return 'sehrniedrig'
 // Intel Arc mit Modellnummer (A770, A370M, B580, Pro A60) ist eine eigene Karte; „Arc(TM) Graphics“ und „Arc 140V“ sind Core-Ultra-Onboard
 if (/Arc(\(TM\))?\s+(Pro\s+)?[AB]\d{2,3}/i.test(renderer)) return 'hoch'
 if (/\bRX\s?\d|Radeon Pro|\bR9\b/i.test(renderer)) return 'hoch'
 return ONBOARD.test(renderer) ? 'niedrig' : 'hoch'
}
export function detect(gl: WebGLRenderingContext): string {
 const q = new URLSearchParams(location.search).get('q')
 if (q && profiles[q]) return q
 try {
  const saved = JSON.parse(localStorage.getItem(KEYS.graphics) || 'null')
  if (saved && profiles[saved]) return saved
 } catch {}
 const ext = gl.getExtension('WEBGL_debug_renderer_info')
 return classify(ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '')
}
export function remember(key: string) {try {localStorage.setItem(KEYS.graphics, JSON.stringify(key))} catch {}}

// Bildraten-Deckel: true = dieses Bild zeichnen. ms ist der Zeitstempel aus requestAnimationFrame.
// Die Toleranz fängt das Zittern der Zeitstempel ab, der Rest läuft weiter, damit der Mittelwert stimmt.
export function limiter(fps: number) {
 const step = fps > 0 ? 1000 / fps : 0
 let last = -Infinity
 return (ms: number) => {
  if (!step) return true
  const gone = ms - last
  if (gone < step - 3) return false
  last = gone > step * 3 ? ms : last + step
  if (ms - last > step) last = ms
  return true
 }
}

// Dynamische Auflösung: liegt die Bildzeit über eine Sekunde deutlich über dem Ziel, sinkt die Auflösung um einen Schritt.
// Hält die Bildrate einige Sekunden, steigt sie wieder; fällt sie danach gleich wieder, wartet der nächste Anstieg doppelt so lange.
// update(dt in s) liefert die neue Skala, sonst null.
export const DYN = {window: 1, slow: 1.2, step: .1, up: 4, maxUp: 64, spike: .25}
export function dynres(p: Pick<Profile, 'scale' | 'minScale' | 'fps'>) {
 const target = 1 / p.fps
 let scale = p.scale, sum = 0, n = 0, good = 0, wait = DYN.up, raised = -1, clock = 0
 return {
  get scale() {return scale},
  update(dt: number): number | null {
   clock += dt
   if (dt > DYN.spike) {sum = n = 0; return null} // Ladepause, Tab im Hintergrund: keine Aussage über die Grafik
   sum += dt; n++
   if (sum < DYN.window) return null
   const avg = sum / n; sum = n = 0
   if (avg > target * DYN.slow) {
    good = 0
    if (scale <= p.minScale + 1e-6) return null
    if (raised >= 0 && clock - raised < DYN.up) wait = Math.min(DYN.maxUp, wait * 2) // der letzte Anstieg war zu viel
    scale = Math.max(p.minScale, +(scale - DYN.step).toFixed(3)); return scale
   }
   if (avg <= target * 1.05 && scale < p.scale) {
    good += DYN.window
    if (good >= wait) {good = 0; raised = clock; scale = Math.min(p.scale, +(scale + DYN.step / 2).toFixed(3)); return scale}
   } else good = 0
   return null
  },
 }
}

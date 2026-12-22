import {KEYS} from '../store.ts'
// Leistungsprofile. Werte sind Budgets, keine Versprechen: Messung mit tests/shots.cjs.
export type Profile = {
 name: string, scale: number, ao: boolean, aoHalf: boolean, shadow: number, lampShadows: number,
 smaa: boolean, grass: number, rain: number, trees: number, fps: number, mist: number, spots: number, points: number
}
export const profiles: Record<string, Profile> = {
 niedrig: {name: 'Niedrig', scale: .58, ao: false, aoHalf: true, shadow: 1024, lampShadows: 0, smaa: false, grass: .3, rain: 3000, trees: .5, fps: 30, mist: 8, spots: 2, points: 1},
 mittel: {name: 'Mittel', scale: .8, ao: true, aoHalf: true, shadow: 2048, lampShadows: 1, smaa: true, grass: .6, rain: 7000, trees: .75, fps: 60, mist: 16, spots: 4, points: 3},
 hoch: {name: 'Hoch', scale: 1, ao: true, aoHalf: true, shadow: 2048, lampShadows: 2, smaa: true, grass: 1, rain: 12000, trees: 1, fps: 60, mist: 30, spots: 5, points: 4},
 ultra: {name: 'Ultra', scale: 1, ao: true, aoHalf: false, shadow: 4096, lampShadows: 4, smaa: true, grass: 1.6, rain: 20000, trees: 1.4, fps: 60, mist: 46, spots: 8, points: 6},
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
 if (new URLSearchParams(location.search).has('desktop')) return 'ultra' // Desktop-Version (#54): ohne eigene Wahl höchste Stufe
 const ext = gl.getExtension('WEBGL_debug_renderer_info')
 const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
 return /Intel|UHD|Iris|Mali|Adreno|SwiftShader/i.test(name) ? 'niedrig' : 'hoch'
}
export function remember(key: string) {try {localStorage.setItem(KEYS.graphics, JSON.stringify(key))} catch {}}

// Hauptmenü als lebende Szene: Kamera A unter dem Bahnsteigdach, der Wächter läuft im Gleisfeld auf und ab.
// Keine Abhängigkeit zur Darstellung, damit es in Node prüfbar bleibt.
import {initial, spawn} from './sim.ts'
import type {Shot} from './view.ts'

// Standort der Kamera: Südende des Bahnsteigs, Blick nach Norden über Bahnsteig und Gleise
export const CAMERA = {pos: [-4.3, 1.72, 23.2], look: [.6, 2.35, -6], fov: 58} as const
// Jonas steht rechts vorn an der Bahnsteigkante und schaut ins Gleisfeld: [x, z, Drehung]
export const FIGURE = [-3.15, 20.4, Math.PI - .2] as const
const TURNS = [[1.8, 7], [1.8, -34]] // Wendepunkte des Wächters zwischen den Gleisen
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function menuScene() {
 const s = initial()
 s.players.menu = {...spawn(), x: CAMERA.pos[0], z: CAMERA.pos[2]}
 Object.assign(s.bot, {x: 1.8, z: -22, h: 0, speed: 1.2})
 let goal = 0, mx = 0, my = 0
 return {
  s, id: 'menu',
  // Maus in -1..1 ab Bildmitte, für den leichten Parallax
  point(x: number, y: number) {mx = Math.max(-1, Math.min(1, x)); my = Math.max(-1, Math.min(1, y))},
  // Wächter: erst drehen, dann gehen, wie im Spiel, nur ohne Sicht und Schaden
  step(dt: number) {
   const b = s.bot, [tx, tz] = TURNS[goal], diff = wrap(Math.atan2(tx - b.x, tz - b.z) - b.h)
   b.h = wrap(b.h + Math.max(-.5 * dt, Math.min(.5 * dt, diff)))
   b.speed += ((Math.abs(diff) < .35 ? 1.2 : .1) - b.speed) * Math.min(1, dt * 1.4)
   b.x += Math.sin(b.h) * b.speed * dt; b.z += Math.cos(b.h) * b.speed * dt
   if (Math.hypot(tx - b.x, tz - b.z) < 1.5) goal = 1 - goal
  },
  // Langsame Fahrt (vor und zurück, leichtes Schwanken) plus Parallax; ease glättet die Maus
  // calm (reduzierte Bewegung): Kamera steht still
  shot(t: number, ease = 1, calm = false): Shot {
   if (calm) return {pos: [...CAMERA.pos], look: [...CAMERA.look], fov: CAMERA.fov, figure: [...FIGURE]}
   px += (mx - px) * Math.min(1, ease); py += (my - py) * Math.min(1, ease)
   const drift = Math.sin(t * .11), sway = Math.sin(t * .07 + 1.3)
   return {
    pos: [CAMERA.pos[0] + sway * .18 + px * .22, CAMERA.pos[1] + Math.sin(t * .23) * .015 - py * .06, CAMERA.pos[2] - drift * .7],
    look: [CAMERA.look[0] + px * 1.1, CAMERA.look[1] - py * .5, CAMERA.look[2]],
    fov: CAMERA.fov, figure: [...FIGURE],
   }
  },
 }
}
let px = 0, py = 0
// Übergang ins Spiel: Die Kamera fährt von hinten an Jonas heran (k 0..1), der Bildausschnitt wird enger.
// Kurz vor seinem Kopf blendet das Menü ins Schwarz, danach beginnt das Spiel aus seiner Sicht.
export const HEAD = [FIGURE[0], 1.62, FIGURE[1] + .55] as const
export function approach(shot: Shot, k: number): Shot {
 k = Math.max(0, Math.min(1, k)); const e = k * k * (3 - 2 * k)
 return {...shot, pos: shot.pos.map((v, i) => v + (HEAD[i] - v) * e) as Shot['pos'], fov: (shot.fov || CAMERA.fov) - 12 * e}
}

// Elena (#21): Verhalten ohne Grafik, in Node testbar. Läuft nur im Client (reine Darstellung,
// der Server kennt sie nur als Ort `places.elena` für das Gespräch).
// Sie geht in kleinen Runden zwischen Wegpunkten im Gesprächsbereich, dreht sich erst und läuft dann an,
// bremst vor dem Ziel weich ab, bleibt stehen, wenn man mit ihr spricht oder nahe kommt, und schaut einen an.
// Kommt der Wächter nahe oder sucht er in der Nähe, duckt sie sich, wird leise und behält ihn im Blick.

export const ELENA = {
 posts: [[-6.6, 4], [-7.2, 4.6], [-6.05, 3.45]] as [number, number][], // innerhalb des Gesprächsbereichs (talk in sim.ts)
 speed: 1.05,     // m/s Gehtempo
 accel: 1.3,      // m/s² Anlaufen
 brake: 1.5,      // m/s² Anhalten (Bremsweg v²/2a)
 turn: 2.2,       // rad/s Drehen beim Gehen
 face: .45,       // rad: erst so weit zum Ziel drehen, dann loslaufen
 wait: [6, 12],   // s Pause an jedem Wegpunkt
 near: 3.5,       // m: kommt der Spieler so nahe, bleibt sie stehen
 notice: 9,       // m: so weit folgt ihr Blick dem Spieler
 danger: 12,      // m: Wächter so nah, egal in welchem Zustand
 alarm: 22,       // m: Wächter sucht oder jagt in dieser Entfernung
 calm: 5,         // s: so lange bleibt sie nach der Gefahr noch geduckt
 duck: 2.2,       // 1/s: Geschwindigkeit des Abduckens und Aufstehens
}

export type Look = 'player' | 'bot' | ''
export type Elena = {x: number, z: number, h: number, v: number, post: number, wait: number, walking: boolean, crouch: number, scared: number, look: Look, seed: number}
type Pos = {x: number, z: number}
export type World = {player?: Pos | null, bot?: (Pos & {mode?: string}) | null, talking?: boolean}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
// Fester Zufall (gleiches Verhalten bei jedem Start, keine Abhängigkeit von Math.random)
const rand = (e: Elena) => {e.seed = (e.seed * 16807) % 2147483647; return e.seed / 2147483647}

export function elena(h = Math.PI * .85, seed = 21): Elena {
 const [x, z] = ELENA.posts[0]
 return {x, z, h, v: 0, post: 0, wait: 4, walking: false, crouch: 0, scared: 0, look: '', seed}
}

// Gefahr: Wächter nah, oder er sucht/jagt in Hörweite. Ausgeschaltet zählt er nicht.
export function danger(e: Pos, bot?: (Pos & {mode?: string}) | null) {
 if (!bot || bot.mode === 'down') return false
 const d = Math.hypot(bot.x - e.x, bot.z - e.z)
 return d < ELENA.danger || d < ELENA.alarm && (bot.mode === 'hunt' || bot.mode === 'search')
}

// Leise: 0 = normale Stimme, 1 = geflüstert (Lautstärke der Stimme, Untertitel)
export const quiet = (e: Elena) => Math.min(1, e.crouch * 1.2)
// Gehanteil 0…1 für die Überblendung der Gehanimation
export const stride = (e: Elena) => Math.min(1, e.v / ELENA.speed)

export function step(e: Elena, w: World, dt: number) {
 const p = w.player, b = w.bot
 const dp = p ? Math.hypot(p.x - e.x, p.z - e.z) : Infinity
 e.scared = danger(e, b) ? ELENA.calm : Math.max(0, e.scared - dt)
 const afraid = e.scared > 0
 e.crouch = Math.max(0, Math.min(1, e.crouch + (afraid ? 1 : -1) * ELENA.duck * dt))
 e.look = afraid && b ? 'bot' : dp < ELENA.notice ? 'player' : ''
 // Stehen bleiben: im Gespräch, Spieler nah, Gefahr
 const hold = !!w.talking || dp < ELENA.near || afraid
 let want = 0, heading: number | null = null
 if (!hold) {
  if (!e.walking) {
   e.wait -= dt
   if (e.wait <= 0) {e.post = (e.post + 1) % ELENA.posts.length; e.walking = true}
  }
  if (e.walking) {
   const [tx, tz] = ELENA.posts[e.post], d = Math.hypot(tx - e.x, tz - e.z)
   if (d < .04) {
    // angekommen: ausrollen, dann Pause
    if (e.v <= ELENA.brake * dt) {e.walking = false; e.v = 0; e.wait = ELENA.wait[0] + rand(e) * (ELENA.wait[1] - ELENA.wait[0])}
   } else {
    heading = Math.atan2(tx - e.x, tz - e.z)
    // Erst drehen, dann anlaufen; vor dem Ziel so bremsen, dass sie genau dort steht
    if (Math.abs(wrap(heading - e.h)) < ELENA.face) want = Math.min(ELENA.speed, Math.sqrt(2 * ELENA.brake * d))
   }
  }
 }
 // Tempo nur mit begrenzter Beschleunigung ändern: kein Ruck beim Anlaufen und Anhalten
 e.v = want > e.v ? Math.min(want, e.v + ELENA.accel * dt) : Math.max(want, e.v - ELENA.brake * dt)
 // Ausrichtung: beim Gehen zum Wegpunkt, sonst zum Spieler bzw. bei Gefahr zum Wächter
 const face = heading ?? (e.look === 'bot' && b ? Math.atan2(b.x - e.x, b.z - e.z) : e.look === 'player' && p && dp < 7 ? Math.atan2(p.x - e.x, p.z - e.z) : null)
 if (face !== null) {const diff = wrap(face - e.h), r = (heading !== null ? ELENA.turn : 1.2) * dt; e.h = wrap(e.h + Math.max(-r, Math.min(r, diff)))}
 if (e.v > 0) {
  const [tx, tz] = ELENA.posts[e.post], d = Math.hypot(tx - e.x, tz - e.z), s = Math.min(d, e.v * dt)
  e.x += Math.sin(e.h) * s; e.z += Math.cos(e.h) * s
 }
 return e
}

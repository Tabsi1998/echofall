// Team-Deathmatch (#55): eigener PvP-Modus bis 8 Spieler, getrennt von der Story (kein Wächter, keine Mission, kein Spielstand).
// Alles hier rechnet der Server (server.ts, Raum 'tdm'): Vom Client kommen nur Richtung der Eingabe, Blickrichtung beim Schuss,
// Waffenwahl und Nachladen. Ort, Munition, Schussfolge, Treffer, Punkte und Teams bestimmt allein diese Datei.
// Koordinaten in Metern wie in sim.ts (+Y oben, Norden -Z). Zufall aus s.seed (mulberry32), damit Tests reproduzierbar sind.

// Karte „Rangierhalle“: 44 × 32 m, Team 0 (Nord) startet bei z -14, Team 1 (Süd) bei z 14.
// Deckung als Quader [x, z, breite, tiefe, höhe]: hohe Wände und Wagen decken ganz, Kisten (1 m) nur Geduckte.
export const MAP = {
 name: 'halle', x: 22, z: 16,
 boxes: [
  // Abgestellte Wagen längs in der Mitte, mit Lücken zum Durchlaufen
  [-9, 0, 2.8, 10, 3.2], [9, 0, 2.8, 10, 3.2],
  // Stützen der Halle
  ...[-16, -4, 4, 16].flatMap(x => [[x, -7, .6, .6, 6], [x, 7, .6, .6, 6]]),
  // Kisten als halbhohe Deckung
  [0, -5, 2, 1.2, 1], [0, 5, 2, 1.2, 1], [-15, 0, 1.2, 2.4, 1], [15, 0, 1.2, 2.4, 1], [-4, -11, 2.4, 1, 1], [4, 11, 2.4, 1, 1],
  // Schutzwände vor den Startplätzen
  [0, -12, 6, .4, 2.4], [0, 12, 6, .4, 2.4],
 ] as number[][],
 spawns: [[[-6, -14], [-2, -14.5], [2, -14.5], [6, -14]], [[-6, 14], [-2, 14.5], [2, 14.5], [6, 14]]] as number[][][],
}
// Runde: bis `score` Abschüsse eines Teams oder `time` Sekunden, danach `pause` Sekunden Pause und neue Runde (Teams bleiben).
export const ROUND = {score: 30, time: 600, pause: 10, respawn: 3, shield: 2, max: 8}
export const BODY = {r: .4, h: 1.8, head: 1.5, eye: 1.6, duckEye: 1.1, duckH: 1.25, walk: 4.2, run: 6.4, duck: 2.2, headshot: 1.6}
// Waffen: Magazin, Pause zwischen Schüssen (s), Schaden je Kugel, Kugeln je Schuss, Streuung (rad, aus der Hüfte ×2), Reichweite, Nachladezeit
export const WEAPONS: Record<string, {mag: number, gap: number, damage: number, pellets: number, spread: number, range: number, reload: number}> = {
 pistol: {mag: 12, gap: .22, damage: 26, pellets: 1, spread: .004, range: 60, reload: 1.5},
 carbine: {mag: 30, gap: .1, damage: 15, pellets: 1, spread: .007, range: 90, reload: 2.2},
 shotgun: {mag: 6, gap: .85, damage: 11, pellets: 8, spread: .05, range: 24, reload: 2.6},
}

const finite = (...v: any[]) => v.every(Number.isFinite)
function rand(s) {
 let t = (s.seed = (s.seed + 0x6D2B79F5) | 0)
 t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
 return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const gauss = (s) => Math.sqrt(-2 * Math.log(1 - rand(s))) * Math.cos(2 * Math.PI * rand(s))

export function create(seed = 55) {
 return {mode: 'tdm', map: MAP.name, time: 0, round: 1, phase: 'play', left: ROUND.time, pause: 0, score: [0, 0], winner: -1, seed, players: {} as Record<string, any>, shots: [] as any[], fired: 0, feed: [] as any[], kills: 0}
}
// Neue Spieler ins kleinere Team (bei Gleichstand ins Team mit weniger Punkten). Kein Team-Wechsel auf Wunsch des Clients.
export function join(s, id: string, name = 'Gast') {
 if (s.players[id]) return s.players[id]
 if (Object.keys(s.players).length >= ROUND.max) return null
 const n = [0, 1].map(t => Object.values(s.players).filter((p: any) => p.team === t).length)
 const team = n[0] !== n[1] ? (n[0] < n[1] ? 0 : 1) : s.score[0] <= s.score[1] ? 0 : 1
 const p = s.players[id] = {name: String(name).slice(0, 16), team, kills: 0, deaths: 0, weapon: 'carbine', next: 'carbine', x: 0, z: 0, y: 0, yaw: 0, hp: 100, mag: 0, gun: 0, reload: 0, dead: 0, shield: 0, duck: false, v: 0}
 respawn(s, p)
 return p
}
// Wer geht, hinterlässt kein schiefes Spiel: notfalls wechselt der zuletzt Gekommene und startet neu
// Verbindung kurz weg: nicht treffbar und unsichtbar, bis er zurück ist (dann frisch am Start mit Schutz)
export function away(s, id: string, on: boolean) {const p = s.players[id]; if (!p) return; if (on) p.away = true; else if (p.away) {delete p.away; respawn(s, p)}}
export function leave(s, id: string) {delete s.players[id]; for (const q of balance(s)) respawn(s, s.players[q])}
function respawn(s, p) {
 const list = MAP.spawns[p.team], enemies = Object.values(s.players).filter((q: any) => q.team !== p.team && q.dead <= 0) as any[]
 // Startplatz mit dem größten Abstand zum nächsten Gegner
 let best = list[0], far = -1
 for (const at of list) {const d = Math.min(1e9, ...enemies.map(q => Math.hypot(q.x - at[0], q.z - at[1]))); if (d > far) {far = d; best = at}}
 const w = WEAPONS[p.next] ? p.next : 'carbine'
 Object.assign(p, {x: best[0], z: best[1], y: 0, yaw: p.team === 0 ? Math.PI : 0, hp: 100, weapon: w, mag: WEAPONS[w].mag, gun: 0, reload: 0, dead: 0, shield: ROUND.shield, duck: false, v: 0})
}
// Waffenwahl: gilt sofort, solange man tot ist oder noch im Startschutz steht, sonst ab dem nächsten Einstieg
export function pick(s, id: string, w: string) {
 const p = s.players[id]
 if (!p || typeof w !== 'string' || !WEAPONS[w]) return false
 p.next = w
 if (p.dead > 0 || p.shield > 0) {p.weapon = w; p.mag = WEAPONS[w].mag; p.reload = 0; p.gun = 0}
 return true
}
export function reload(s, id: string) {
 const p = s.players[id]
 if (!p || p.dead > 0 || p.reload > 0 || s.phase !== 'play' || p.mag >= WEAPONS[p.weapon].mag) return false
 p.reload = WEAPONS[p.weapon].reload; return true
}
// Kreis (Spieler) gegen Kartenquader in Draufsicht
export const blocked = (x: number, z: number, r = BODY.r) => Math.abs(x) > MAP.x - r || Math.abs(z) > MAP.z - r || MAP.boxes.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r)
// Bewegung: nur Richtung (Betrag ≤ 1 je Achse), Blick und Haltung kommen vom Client, das Tempo setzt der Server
export function move(s, p, input, dt: number) {
 if (!p || p.dead > 0 || s.phase !== 'play') return
 if (!input || !finite(input.x, input.z, input.yaw) || !finite(dt)) return
 const x = Math.max(-1, Math.min(1, input.x)), z = Math.max(-1, Math.min(1, input.z)), len = Math.hypot(x, z)
 p.yaw = input.yaw % (2 * Math.PI); p.duck = input.duck === true
 const speed = (p.duck ? BODY.duck : input.run === true ? BODY.run : BODY.walk) * dt / Math.max(1, len)
 const px = p.x, pz = p.z
 if (!blocked(p.x + x * speed, p.z)) p.x += x * speed
 if (!blocked(p.x, p.z + z * speed)) p.z += z * speed
 p.v = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, 1e-3)
}
// Strahl gegen Quader [x0, y0, z0, x1, y1, z1]: Abstand bis zum Eintritt oder Infinity
function hitBox(o: number[], d: number[], box: number[]) {
 let t0 = 0, t1 = Infinity
 for (let a = 0; a < 3; a++) {
  if (Math.abs(d[a]) < 1e-9) {if (o[a] < box[a] || o[a] > box[a + 3]) return Infinity; continue}
  let u = (box[a] - o[a]) / d[a], v = (box[a + 3] - o[a]) / d[a]
  if (u > v) [u, v] = [v, u]
  t0 = Math.max(t0, u); t1 = Math.min(t1, v)
  if (t0 > t1) return Infinity
 }
 return t0
}
// Strahl gegen stehenden Zylinder (Körper): Abstand oder Infinity
function hitBody(o: number[], d: number[], q) {
 const h = q.duck ? BODY.duckH : BODY.h, ox = o[0] - q.x, oz = o[2] - q.z
 const a = d[0] * d[0] + d[2] * d[2], b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - BODY.r * BODY.r
 if (a < 1e-9) return c <= 0 && o[1] >= q.y && o[1] <= q.y + h ? 0 : Infinity
 const disc = b * b - a * c
 if (disc < 0) return Infinity
 const t = (-b - Math.sqrt(disc)) / a
 if (t < 0) return Infinity
 const y = o[1] + d[1] * t
 return y >= q.y && y <= q.y + h ? t : Infinity
}
export const eye = (p) => p.y + (p.duck ? BODY.duckEye : BODY.eye)
// Schuss: nur yaw/pitch vom Client (wie in sim.ts: yaw 0 = Norden, pitch > 0 = nach oben). Kein Eigenbeschuss, kein Teambeschuss.
export function fire(s, id: string, aim) {
 const p = s.players[id]
 if (!p || s.phase !== 'play' || p.dead > 0 || p.away || !aim || !finite(aim.yaw, aim.pitch)) return false
 const W = WEAPONS[p.weapon]
 if (p.reload > 0 || p.gun > 0 || p.mag <= 0) return false
 p.mag--; p.gun = W.gap; p.shield = 0 // wer schießt, verliert den Startschutz
 const o = [p.x, eye(p), p.z]
 const wide = W.spread * (aim.ads === true ? 1 : 2) * (1 + Math.min(1, p.v / BODY.run))
 for (let k = 0; k < W.pellets; k++) {
  const yaw = aim.yaw + gauss(s) * wide, pitch = Math.max(-1.5, Math.min(1.5, aim.pitch)) + gauss(s) * wide, c = Math.cos(pitch)
  const d = [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]
  let far = W.range, kind = 'air', to = ''
  for (const [a, b, w, e, h] of MAP.boxes) {const t = hitBox(o, d, [a - w / 2, 0, b - e / 2, a + w / 2, h, b + e / 2]); if (t < far) {far = t; kind = 'cover'}}
  if (d[1] < 0) {const t = -o[1] / d[1]; if (t < far) {far = t; kind = 'ground'}}
  for (const [qid, q] of Object.entries(s.players) as [string, any][]) {
   if (qid === id || q.dead > 0 || q.away) continue
   const t = hitBody(o, d, q)
   if (t < far) {far = t; to = qid; kind = o[1] + d[1] * t > q.y + (q.duck ? BODY.duckH - .3 : BODY.head) ? 'head' : 'body'}
  }
  s.shots.push({n: ++s.fired, t: s.time, by: id, x: o[0] + d[0] * far, y: o[1] + d[1] * far, z: o[2] + d[2] * far, k: kind, to})
  if (to) hurt(s, id, to, W.damage * (kind === 'head' ? BODY.headshot : 1))
 }
 while (s.shots.length > 24) s.shots.shift()
 return true
}
function hurt(s, by: string, to: string, n: number) {
 const p = s.players[by], q = s.players[to]
 if (!q || q.team === p.team || q.shield > 0 || q.dead > 0 || q.away) return
 q.hp -= n
 if (q.hp > 0) return
 q.hp = 0; q.dead = ROUND.respawn; q.deaths++; p.kills++; s.score[p.team]++
 s.feed.push({n: ++s.kills, t: s.time, by, to, w: p.weapon}); if (s.feed.length > 6) s.feed.shift()
 if (s.score[p.team] >= ROUND.score) end(s)
}
function end(s) {
 s.phase = 'end'; s.pause = ROUND.pause
 s.winner = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1
}
export function tick(s, dt: number) {
 if (!finite(dt) || dt <= 0) return
 s.time += dt
 if (s.phase === 'end') {
  if ((s.pause -= dt) > 0) return
  // Neue Runde: Punkte auf null, alle zurück an den Start, Teams ausgleichen (wer zuletzt kam, wechselt)
  Object.assign(s, {phase: 'play', left: ROUND.time, pause: 0, score: [0, 0], winner: -1, round: s.round + 1, shots: [], feed: []})
  balance(s)
  for (const p of Object.values(s.players) as any[]) {p.kills = p.deaths = 0; respawn(s, p)}
  return
 }
 if ((s.left -= dt) <= 0) {s.left = 0; return end(s)}
 for (const p of Object.values(s.players) as any[]) {
  p.gun = Math.max(0, p.gun - dt); p.shield = Math.max(0, p.shield - dt)
  if (p.reload > 0 && (p.reload -= dt) <= 0) {p.reload = 0; p.mag = WEAPONS[p.weapon].mag}
  if (p.dead > 0 && (p.dead -= dt) <= 0) respawn(s, p)
 }
}
// Teams höchstens um einen auseinander
export function balance(s) {
 const ids = Object.keys(s.players), moved: string[] = []
 for (;;) {
  const n = [0, 1].map(t => ids.filter(i => s.players[i].team === t))
  const big = n[0].length > n[1].length + 1 ? 0 : n[1].length > n[0].length + 1 ? 1 : -1
  if (big < 0) return moved
  const id = n[big][n[big].length - 1]; s.players[id].team = 1 - big; moved.push(id)
 }
}

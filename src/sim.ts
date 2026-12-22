// World coordinates in metres, +Y up, north -Z. Pure state shared with the LAN server.
// Grundriss „Bahnsteig Grayford“: Bahnsteig im Westen (x -9…-3, y 0), Gleisfeld (x -3…14, y -0.75),
// Bahndamm im Osten steigt auf y 0, Bahnhofsgebäude mit Wartungsraum, Lokschuppen „Depot 07“ im Norden.
export const BED = -.75
export const tracks = [0, 4.5, 9]
// Blockierende Rechtecke [x, z, breite, tiefe]
export const walls = [
 // Bahnhofsgebäude: Wartungsraum z -8…2 mit Tür zum Bahnsteig bei z -2
 [-9, -5.35, .3, 5.3], [-9, 6.35, .3, 15.3], [-13, -8, 8, .3], [-13, 8, 8, 12], [-17, -3, .3, 10],
 // Depot 07 (Lokschuppen), Tor x -12…-8 bei z -40
 [-16, -46, .3, 12], [-4.6, -46, .3, 12], [-10.3, -52, 11.6, .3], [-14, -40, 4, .3], [-6.3, -40, 3.4, .3],
 // Stellwerk (Schaltwarte) im Osten
 [19.5, -30, 5, .3], [19.5, -24, 5, .3], [22, -27, .3, 6], [17, -29.2, .3, 1.6], [17, -24.8, .3, 1.6],
]
// Bänke und der Gesprächsabstand um Elena halten auf, decken aber nicht (siehe cover)
const benches = [[-7.6, 9.5, 1.8, .6], [-7.6, -12, 1.8, .6]], talk = [-6.6, 4, 1.5, 1.5]
export const props = [
 [9, 12, 3, 46],          // abgestellte Wagen auf Gleis 3
 [9, -24, 3, 12],         // Güterwagen
 ...benches,              // Bänke
 [19, 16, 2.4, 2.4],      // Sendemast-Fundament
 talk,                    // Elena (Abstand für Gespräch)
 [-5, -44, 2.2, 3.2],     // Werkbank im Depot
 [-14.6, -5.5, 1.2, 2.4], [-11.5, -7.4, 2, .6], // Wartungsraum: Regal, Tisch
 ...[-30, -24, -18, -12, -6, 0, 6, 12, 18, 24].map(z => [-4.1, z, .3, .3]), // Stützen Bahnsteigdach
]
export const places = {
 elena: [-6.6, 4], gate: [-10, -40], cell: [-10, -47], spare: [12, -21],
 grid: [16.2, -27], tower: [19, 16],
 note: [6.6, 4], tape: [-12.5, -6.8], bag: [-8.2, 13], ammo: [-5.3, -43.3]
}
// Texte der Enden stehen in src/text (ending.<wahl>.title/.text)
// Bodenhöhe: Bahnsteig/Westseite 0, Gleisfeld -0.75, Rampe am Südende, Damm im Osten.
export function height(x: number, z: number) {
 if (x < -3) {
  if (x > -9 && z > 24) return BED * Math.min(1, (z - 24) / 6)
  return 0
 }
 if (x > 17) return 0
 if (x > 14) return BED * (17 - x) / 3
 return BED
}
// Wegpunkte des Wächters im Gleisfeld (alle mit Abstand R_BOT zu Wagen und Wänden erreichbar)
export const route = [[1.8, 20], [1.8, -14], [5.6, -34], [12.6, -36], [12.6, -14], [5.8, -13], [5.8, 22]]
export function spawn(i = 0) {return {x: -6 + (i % 2) * 1.3, z: 20 + Math.floor(i / 2), y: 0, yaw: 0, hp: 100, energy: 100, cool: 0, aid: 1, hits: 0, mag: GUN.mag, rounds: GUN.rounds, reload: 0, gun: 0, duck: false, lean: 0, climb: null}}
export function initial() {
 return {open: false, owner: '', met: false, spare: false, grid: '', done: false, players: {}, time: 0, freeze: 0, patrol: 0, note: false, tape: false, bag: false, ammo: false, seed: 90, fired: 0, fire: [],
  bot: {x: 1.8, z: -14, h: Math.PI, wp: 1, mode: 'patrol', seen: 0, tx: 0, tz: 0, speed: 0, ...arms(), ...shell()}, drone: drone(), alert: calm(), noise: null, tossed: null, tosses: 0}
}
// Waffe des Wächters: aim = Warnzeit läuft, burst = Schüsse übrig, warn/shot zählen hoch (die Darstellung erkennt daran Neues)
function arms() {return {aim: 0, burst: 0, gap: 0, rest: 0, target: '', warn: 0, shot: 0, shots: []}}
// Zustand unter Beschuss: hp = Panzerung übrig, blind/slow/stagger/down = Restzeiten, struck zählt Treffer hoch (Darstellung), zone = zuletzt getroffene Zone
// ECHO-Gerät (#25): Impuls und Scan teilen sich einen Akku (p.energy, lädt 6 je Sekunde; Rennen zehrt am selben Akku).
// Scan: zeigt den Wächter für `show` Sekunden durch Wände (Schwachstellen, Sichtkegel), auch wenn er weit weg ist.
// Preis: näher als `notice` hört er das Signal und sieht am Ort des Senders nach.
export const ECHO = {pulse: 50, reach: 12, freeze: 5, scan: 20, range: 45, show: 8, gap: 1.5, notice: 28, look: 5}
function shell() {return {hp: GUN.hp, blind: 0, slow: 0, stagger: 0, down: 0, struck: 0, zone: '', boots: 0}}
export function machine(s) {return [s.bot.x, s.bot.z]}
// Pistole (#17) und Trefferzonen (#18). Munition ist knapp: 8 im Magazin, 16 in Reserve, eine Schachtel im Depot.
// Schaden je Zone: Panzerung prallt fast ab, Gelenk bremst, Sensor blendet, Kühler (Rücken) trifft am härtesten.
// Bei hp 0 fährt der Wächter herunter und startet nach `down` Sekunden mit `back` Panzerung neu.
export const GUN = {mag: 8, rounds: 16, box: 8, gap: .19, reload: 1.7, range: 70, spread: .0035, move: .0035, hip: 2.4, loud: 34, eye: 1.58,
 hp: 100, plate: 2, joint: 9, sensor: 22, cooler: 34, blind: 3, slow: 6, stagger: .55, down: 60, back: 50}
// Zonen im Raum der Maschine: x rechts, y über ihrem Boden, z nach vorn. Kugel [x, y, z, r] oder Quader [x0, y0, z0, x1, y1, z1].
// Maße am Modell abgenommen (walker.glb): leuchtendes Gitter am Rücken, Sensorkopf vorn rechts.
export const ZONES: {k: 'sensor' | 'cooler' | 'joint' | 'plate', ball?: number[], box?: number[]}[] = [
 {k: 'sensor', ball: [.55, 3.95, 1.85, .46]},
 {k: 'cooler', box: [-.7, 3.45, -1.78, .7, 4.2, -1.5]}, // Gitter am Rücken, liegt knapp vor der Panzerung
 {k: 'joint', box: [-1.95, 0, -.5, -1.05, 3.05, .5]}, {k: 'joint', box: [1.05, 0, -.5, 1.95, 3.05, .5]},
 {k: 'plate', box: [-1.3, 2.55, -1.6, 1.3, 4.7, 1.6]},
]
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
// Stellwerte Kampf (#90). Streuung in rad je Meter Abstand, sway zusätzlich je m/s Bewegung des Ziels.
// Ein Treffer zählt, wenn die Kugel näher als body an der Körpermitte vorbeigeht und keine Deckung davor liegt.
export const FIGHT = {sight: 17, warn: .8, shots: 4, gap: .13, rest: 1.8, damage: 5, spread: .036, sway: .009, body: .3, aim: .12, turn: .7, near: 8, far: 14, kick: 3, kickDamage: 20, hear: 6, shield: 4, muzzle: 3.6}
// Deckung: alles, was höher als ein Mensch ist. Bänke und Elenas Gesprächsabstand nicht.
// Wer sich duckt (low), ist auch hinter einer Bank gedeckt.
const cover = (s, low = false) => blockers(s).filter(r => (low || !benches.includes(r)) && r !== talk)
// Strecke gegen Rechteck (Achsen-Schnitt): Anteil der Strecke bis zum Eintritt, Infinity = verfehlt
function enter(x0: number, z0: number, dx: number, dz: number, [a, b, w, d]: number[]) {
 let t0 = 0, t1 = 1
 for (const [p, q, lo, hi] of [[x0, dx, a - w / 2, a + w / 2], [z0, dz, b - d / 2, b + d / 2]]) {
  if (Math.abs(q) < 1e-9) {if (p < lo || p > hi) return Infinity; continue}
  let u = (lo - p) / q, v = (hi - p) / q
  if (u > v) [u, v] = [v, u]
  t0 = Math.max(t0, u); t1 = Math.min(t1, v)
  if (t0 > t1) return Infinity
 }
 return t0
}
// Anteil der Strecke bis zur ersten Deckung (1 = frei). Draufsicht: Wände, Wagen und Stützen gelten als höher als Lauf und Kopf.
export function ray(s, x0: number, z0: number, x1: number, z1: number, low = false) {
 let t = 1
 for (const r of cover(s, low)) t = Math.min(t, enter(x0, z0, x1 - x0, z1 - z0, r))
 return t
}
export const clear = (s, x0: number, z0: number, x1: number, z1: number, low = false) => ray(s, x0, z0, x1, z1, low) >= 1
// Haltung (#16): geduckt sieht er einen erst ab 12 m und hört einen erst ab 3 m, wer rennt, ist auf 9 m zu hören.
export const STANCE = {eye: 1.64, duckEye: 1.05, walk: 3.6, run: 6.2, duck: 1.9, sight: 12, hear: 3, loud: 9, lean: .45, ledge: 1.3, climb: .62}
// Sichtprüfung: Kegel 40° (in der Jagd folgt der Sensor dem Ziel, dann breiter), 17 m, freie Sichtlinie, nicht im Gebäude/Depot.
export function sees(s, p) {
 const b = s.bot, dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), low = p.duck === true
 if (d > (low ? STANCE.sight : FIGHT.sight) || p.x < -9.2 || (p.z < -40 && p.x < -4.4) || p.shield > 0 || b.blind > 0 || b.mode === 'down') return false
 if (!clear(s, b.x, b.z, p.x, p.z, low)) return false
 if (d < (low ? STANCE.hear : (p.v || 0) > 5 ? STANCE.loud : FIGHT.hear)) return true // aus der Nähe hört er einen, egal wohin er schaut
 return Math.abs(wrap(Math.atan2(dx, dz) - b.h)) < (b.mode === 'hunt' ? 1.3 : .7)
}
// Wächter-Radius: so weit bleiben Rumpf und Füße von Wänden und Wagen weg
export const R_BOT = 1.3
export const solid = (s, x: number, z: number, r: number) => blockers(s).some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r)
// Schritt entlang der Blickrichtung; an Hindernissen entlanggleiten statt hindurch
function stride(s, b, dt: number) {
 const v = b.speed * (b.slow > 0 ? .45 : 1) // getroffenes Gelenk: er hinkt
 const nx = Math.max(-2.2, Math.min(13.4, b.x + Math.sin(b.h) * v * dt)), nz = b.z + Math.cos(b.h) * v * dt
 if (!solid(s, nx, nz, R_BOT)) {b.x = nx; b.z = nz}
 else if (!solid(s, nx, b.z, R_BOT)) b.x = nx
 else if (!solid(s, b.x, nz, R_BOT)) b.z = nz
 else b.speed = 0
}
const turn = (b, want: number, dt: number) => {const diff = wrap(want - b.h); b.h = wrap(b.h + Math.max(-FIGHT.turn * dt, Math.min(FIGHT.turn * dt, diff))); return diff}
function steer(s, b, tx: number, tz: number, speed: number, dt: number) {
 // Erst drehen, dann gehen: schwere Maschine, max. 0.7 rad/s
 const diff = turn(b, Math.atan2(tx - b.x, tz - b.z), dt)
 const go = Math.abs(diff) < .35 ? speed : speed * .15
 b.speed += (go - b.speed) * Math.min(1, dt * 1.4)
 stride(s, b, dt)
}
// Laufgitter (1-m-Zellen im Gleisfeld) für den Weg um Wagen herum: Breitensuche vom Ziel aus, einmal je Zielzelle
const GX = -2, GZ = -55, NX = 16, NZ = 89
let free: Uint8Array | null = null, flowAt = -1
const flow = new Int16Array(NX * NZ)
const cellX = (c: number) => GX + c % NX, cellZ = (c: number) => GZ + Math.floor(c / NX)
function cellNear(x: number, z: number) {
 free ||= Uint8Array.from({length: NX * NZ}, (_, c) => solid({open: true}, cellX(c), cellZ(c), R_BOT) ? 0 : 1)
 let best = -1, bd = 1e9
 const i0 = Math.round(x - GX), j0 = Math.round(z - GZ)
 for (let r = 0; r < 20 && best < 0; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
  if (i < 0 || j < 0 || i >= NX || j >= NZ || !free[j * NX + i]) continue
  const d = Math.hypot(GX + i - x, GZ + j - z); if (d < bd) {bd = d; best = j * NX + i}
 }
 return best
}
function fill(goal: number) {
 if (goal === flowAt) return
 flowAt = goal; flow.fill(-1); flow[goal] = 0
 const queue = [goal]
 for (let q = 0; q < queue.length; q++) {
  const c = queue[q], i = c % NX, j = Math.floor(c / NX)
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
   const a = i + di, b = j + dj, n = b * NX + a
   if ((!di && !dj) || a < 0 || b < 0 || a >= NX || b >= NZ || !free![n] || flow[n] >= 0) continue
   if (di && dj && (!free![j * NX + a] || !free![b * NX + i])) continue // keine Ecken abschneiden
   flow[n] = flow[c] + 1; queue.push(n)
  }
 }
}
const walkable = (s, x0: number, z0: number, x1: number, z1: number) => {
 const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .5)
 for (let k = 1; k <= n; k++) if (solid(s, x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, R_BOT)) return false
 return true
}
// Gehen zum Ziel: direkt, wenn der Weg frei ist, sonst entlang des Gitters zur weitesten Zelle, die man gerade erreicht
function go(s, tx: number, tz: number, speed: number, dt: number) {
 const b = s.bot
 tx = Math.max(-2.2, Math.min(13.4, tx))
 let wx = tx, wz = tz
 if (!walkable(s, b.x, b.z, tx, tz)) {
  const goal = cellNear(tx, tz), from = cellNear(b.x, b.z)
  if (goal >= 0 && from >= 0) {
   fill(goal)
   let c = from
   for (let k = 0; k < 8 && flow[c] > 0; k++) {
    let next = c
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
     const a = c % NX + di, z = Math.floor(c / NX) + dj, n = z * NX + a
     if (a >= 0 && z >= 0 && a < NX && z < NZ && flow[n] >= 0 && flow[n] < flow[next]) next = n
    }
    if (next === c || (k && !walkable(s, b.x, b.z, cellX(next), cellZ(next)))) break
    c = next
   }
   wx = cellX(c); wz = cellZ(c)
  }
 }
 steer(s, b, wx, wz, speed, dt)
 return Math.hypot(tx - b.x, tz - b.z)
}
// Zufall aus dem Zustand (mulberry32): Server und Tests rechnen mit demselben Seed dasselbe
function rand(s) {
 let t = (s.seed = (s.seed + 0x6D2B79F5) | 0)
 t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
 return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const gauss = (s) => Math.sqrt(-2 * Math.log(1 - rand(s))) * Math.cos(2 * Math.PI * rand(s))
export function tick(s, dt) {
 if (s.done) return
 s.time += dt
 const b = s.bot
 if (!Array.isArray(b.shots)) Object.assign(b, arms()) // Spielstände von vor #90
 if (!Number.isFinite(s.seed)) s.seed = 90
 if (!Number.isFinite(b.hp)) Object.assign(b, shell()) // Spielstände von vor #17
 if (!Array.isArray(s.fire)) {s.fire = []; s.fired = 0}
 if (!s.drone) s.drone = drone() // Spielstände von vor #47
 if (!s.alert) s.alert = calm() // Spielstände von vor #46
 guard(s, dt)
 fly(s, dt)
 calmDown(s, dt)
}
// Wächter: Streife, Jagd, Suche, Kampf
function guard(s, dt) {
 const b = s.bot
 for (const k of ['blind', 'slow', 'stagger']) b[k] = Math.max(0, b[k] - dt)
 b.scan = Math.max(0, (b.scan || 0) - dt) // so lange zeigt der Scan ihn an
 // Heruntergefahren: liegt still, bis der Neustart durch ist
 if (b.mode === 'down') {
  s.freeze = Math.max(0, s.freeze - dt); b.speed = 0; b.aim = b.burst = 0
  if ((b.down -= dt) <= 0) {b.down = 0; b.hp = GUN.back; b.mode = 'search'; b.look = 8; b.tx = b.x; b.tz = b.z; b.boots++}
  return damage(s, dt, false)
 }
 if (s.freeze > 0) {s.freeze = Math.max(0, s.freeze - dt); b.speed *= .9; b.aim = b.burst = 0; return damage(s, dt, false)}
 s.patrol += dt
 if (b.hold) return damage(s, dt, false) // nur Entwicklerkamera: Maschine steht still
 // Getroffen: er taumelt kurz, die Salve bricht ab
 if (b.stagger > 0) {b.speed *= .8; b.aim = b.burst = 0; return damage(s, dt, true)}
 const seen = (Object.entries(s.players) as [string, any][]).filter(([, p]) => sees(s, p)).sort(([, a], [, c]) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z))[0]
 if (seen) {b.mode = 'hunt'; b.seen = 5; b.tx = seen[1].x; b.tz = seen[1].z; b.leg = 0; raise(s, 2, b.tx, b.tz); share(s, 'bot', b.tx, b.tz); fight(s, seen[0], seen[1], dt)}
 else {
  b.aim = 0 // Ziel in Deckung: Warnung bricht ab, die nächste beginnt von vorn
  if (b.mode === 'hunt' && (b.seen -= dt) <= 0) {b.mode = 'search'; b.look = 12 * (s.alert.lv === 2 ? ALERT.look : 1); b.leg = 0; b.dwell = 0}
  const fast = s.alert.lv === 2 ? ALERT.run : 1 // Alarm im Gebiet: er geht schneller
  if (b.mode === 'hunt' || b.mode === 'search') {
   // Ohne Sichtlinie rückt er zum letzten Sichtpunkt nach, bei der Suche danach reihum zu den Punkten drumherum
   const [wx, wz] = b.mode === 'search' ? sweep(b) : [b.tx, b.tz]
   const d = go(s, wx, wz, (b.mode === 'hunt' ? 2.1 : 1.1) * fast, dt)
   // Suche: an jedem Punkt kurz umsehen, dann zum nächsten; die Zeit läuft auch, wenn der Punkt unerreichbar ist (Bahnsteig)
   if (b.mode === 'search') {
    b.dwell = (b.dwell || 0) + dt
    if (d < 1.5) b.h = wrap(b.h + .55 * dt * Math.sign(Math.sin(s.time * .4) + .01))
    if (d < 1.5 ? (b.near = (b.near || 0) + dt) > SEARCH.dwell : b.dwell > SEARCH.leg) {b.leg = ((b.leg || 0) + 1) % (SEARCH.ring.length + 1); b.dwell = b.near = 0}
    if ((b.look -= dt) <= 0) {b.mode = 'patrol'; b.wp = nearest(b); b.leg = 0}
   }
  } else {
   const [tx, tz] = route[b.wp]
   if (go(s, tx, tz, 1.25 * fast, dt) < 1.2) b.wp = (b.wp + 1) % route.length
  }
 }
 volley(s, dt)
 damage(s, dt, true)
}
// Mit Sichtlinie: stehen bleiben, ausrichten, warnen, schießen. Zu nah: zurückweichen. Nachrücken nur ohne Sichtlinie.
function fight(s, id: string, p, dt: number) {
 const b = s.bot, F = FIGHT, d = Math.hypot(p.x - b.x, p.z - b.z)
 const diff = turn(b, Math.atan2(p.x - b.x, p.z - b.z), dt)
 b.speed += ((d < F.near ? -.9 : 0) - b.speed) * Math.min(1, dt * 1.4)
 stride(s, b, dt)
 if (b.burst > 0 || b.rest > 0) return
 // Warnung läuft nur, solange er ausgerichtet ist; die volle Zeit muss verstreichen, bevor der erste Schuss fällt
 if (Math.abs(diff) < F.aim) {
  // Beginn zählt ab diesem Takt, die Zeit ab dem nächsten: so liegen zwischen Warnbeginn und Schuss volle 0,8 s
  if (b.aim === 0) {b.warn++; b.aim = 1e-6} else b.aim += dt
  if (b.aim >= F.warn - 1e-9) {b.aim = 0; b.burst = F.shots; b.gap = 0; b.target = id}
 }
}
function volley(s, dt: number) {
 const b = s.bot
 b.rest = Math.max(0, b.rest - dt)
 if (b.burst <= 0) return
 const p = s.players[b.target]
 if (!p) {b.burst = 0; return}
 if ((b.gap -= dt) > 1e-9) return
 shoot(s, b.target, p); b.gap = FIGHT.gap
 if (--b.burst === 0) b.rest = FIGHT.rest
}
// Ein Schuss: Streuung quer zur Schussrichtung, Weiterflug bis zum Boden, Deckung davor fängt ihn ab.
function shoot(s, id: string, p) {
 const b = s.bot, F = FIGHT
 const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1
 const off = gauss(s) * d * (F.spread + F.sway * Math.min(8, p.v || 0))
 const ax = p.x - dz / d * off, az = p.z + dx / d * off
 const y0 = height(b.x, b.z) + F.muzzle, y1 = (Number.isFinite(p.y) ? p.y : height(p.x, p.z)) + (p.duck === true ? .75 : 1.2)
 // k: wie weit die Linie Lauf -> Ziel verlängert werden muss, bis sie den Boden trifft (höchstens bis 4-fach)
 const k = Math.min(4, Math.max(1, (y0 - height(ax, az)) / Math.max(.3, y0 - y1)))
 const ex = b.x + (ax - b.x) * k, ez = b.z + (az - b.z) * k, t = ray(s, b.x, b.z, ex, ez, p.duck === true)
 const hit = Math.abs(off) < F.body && t * k >= 1
 const f = hit ? 1 / k : t, at = (n: number, m: number) => n + (m - n) * f
 b.shots.push({n: ++b.shot, t: s.time, x: at(b.x, ex), z: at(b.z, ez), y: y0 + (y1 - y0) * f * k, k: hit ? 'hit' : t < 1 ? 'cover' : 'ground', to: id})
 if (b.shots.length > 6) b.shots.shift()
 if (hit) hurt(s, p, F.damage)
}
function hurt(s, p, n: number) {
 p.hp -= n
 // Zurück am Start: Munition und Medipacks bleiben, wie sie waren
 if (p.hp <= 0) {const hits = p.hits + 1; Object.assign(p, spawn(), {hits, aid: p.aid, mag: p.mag, rounds: p.rounds, cool: 4, shield: FIGHT.shield}); s.bot.burst = s.bot.aim = 0}
}
// Strecke gegen Kugel und Quader im Raum der Maschine: Abstand bis zum Eintritt, Infinity = verfehlt
function hitBall(o: number[], d: number[], [x, y, z, r]: number[]) {
 const m = [o[0] - x, o[1] - y, o[2] - z], b = m[0] * d[0] + m[1] * d[1] + m[2] * d[2], c = m[0] * m[0] + m[1] * m[1] + m[2] * m[2] - r * r
 const q = b * b - c
 if (q < 0) return Infinity
 const t = -b - Math.sqrt(q)
 return t >= 0 ? t : c < 0 ? 0 : Infinity
}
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
// Welche Zone der Maschine trifft die Kugel zuerst? Liefert [Abstand, Zone] oder null.
export function zoneHit(s, o: number[], d: number[]): [number, string] | null {
 const b = s.bot, sin = Math.sin(b.h), cos = Math.cos(b.h), g = height(b.x, b.z)
 // In den Raum der Maschine drehen: vorn = (sin h, cos h), rechts = (cos h, -sin h)
 const local = ([x, y, z]: number[], at: number) => [(x - at * b.x) * cos - (z - at * b.z) * sin, y - at * g, (x - at * b.x) * sin + (z - at * b.z) * cos]
 const lo = local(o, 1), ld = local(d, 0)
 let best: [number, string] | null = null
 for (const zone of ZONES) {
  const t = zone.ball ? hitBall(lo, ld, zone.ball) : hitBox(lo, ld, zone.box!)
  if (t < (best ? best[0] : Infinity)) best = [t, zone.k]
 }
 return best
}
const armed = (p) => {if (!Number.isFinite(p.mag)) Object.assign(p, {mag: GUN.mag, rounds: GUN.rounds, reload: 0, gun: 0}); return p}
// Schuss aus der Pistole: Blickrichtung des Spielers (yaw, pitch wie die Kamera), ads = über Kimme und Korn.
// Trifft zuerst, was am nächsten liegt: Deckung (Draufsicht, wie beim Wächter), Boden oder eine Zone der Maschine.
export function fire(s, id: string, aim) {
 const p = s.players[id]
 if (!p || s.done || !Number.isFinite(aim?.yaw) || !Number.isFinite(aim?.pitch)) return false
 armed(p)
 if (!Array.isArray(s.fire)) {s.fire = []; s.fired = 0}
 if (p.reload > 0 || p.gun > 0 || p.mag <= 0) return false
 p.mag--; p.gun = GUN.gap
 const wide = (GUN.spread + GUN.move * Math.min(8, p.v || 0)) * (aim.ads === true ? 1 : GUN.hip) * (p.duck === true ? .7 : 1) // geduckt ruhiger
 const yaw = aim.yaw + gauss(s) * wide, pitch = Math.max(-1.5, Math.min(1.5, aim.pitch)) + gauss(s) * wide
 const c = Math.cos(pitch), d = [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]
 const [lx, lz] = leanOffset(s, p)
 const o = [p.x + lx, (Number.isFinite(p.y) ? p.y : height(p.x, p.z)) + GUN.eye - (p.duck === true ? STANCE.eye - STANCE.duckEye : 0), p.z + lz], L = GUN.range
 let far = L, kind = 'air'
 const wall = ray(s, o[0], o[2], o[0] + d[0] * L, o[2] + d[2] * L) * L
 if (wall < far) {far = wall; kind = 'cover'}
 for (let t = .25; t < far; t += .25) if (o[1] + d[1] * t <= height(o[0] + d[0] * t, o[2] + d[2] * t)) {far = t; kind = 'ground'; break}
 const zone = zoneHit(s, o, d), air = droneHit(s, o, d)
 if (air && air[0] < far && !(zone && zone[0] < air[0])) {far = air[0]; kind = 'drone.' + air[1]; wing(s, air[1])}
 else if (zone && zone[0] < far) {far = zone[0]; kind = zone[1]; strike(s, kind)}
 s.fire.push({n: ++s.fired, t: s.time, by: id, x: o[0] + d[0] * far, y: o[1] + d[1] * far, z: o[2] + d[2] * far, k: kind})
 if (s.fire.length > 8) s.fire.shift()
 // Der Knall verrät den Standort: wer ihn hört, kommt nachsehen
 noise(s, p.x, p.z, GUN.loud, 'gun')
 return true
}
function strike(s, k: string) {
 const b = s.bot
 if (b.mode === 'down') return
 if (!Number.isFinite(b.hp)) Object.assign(b, shell())
 b.hp -= GUN[k]; b.struck++; b.zone = k
 if (k === 'sensor') b.blind = GUN.blind
 if (k === 'joint') b.slow = GUN.slow
 if (k !== 'plate') {b.stagger = GUN.stagger * (k === 'cooler' ? 2 : 1); b.aim = b.burst = 0}
 if (b.hp <= 0) {b.hp = 0; b.mode = 'down'; b.down = GUN.down; b.speed = 0; b.aim = b.burst = 0; b.blind = b.slow = b.stagger = 0}
}
function nearest(b) {let best = 0, d = 1e9; route.forEach(([x, z], i) => {const e = Math.hypot(x - b.x, z - b.z); if (e < d) {d = e; best = i}}); return best}
function damage(s, dt, active) {
 const b = s.bot
 for (const p of Object.values(s.players) as any[]) {
  p.cool = Math.max(0, p.cool - dt)
  armed(p).gun = Math.max(0, p.gun - dt)
  p.scan = Math.max(0, (p.scan || 0) - dt)
  if (p.reload > 0 && (p.reload -= dt) <= 0) {const n = Math.min(GUN.mag - p.mag, p.rounds); p.mag += n; p.rounds -= n; p.reload = 0}
  p.shield = Math.max(0, (p.shield || 0) - dt)
  p.energy = Math.min(100, p.energy + dt * 6)
  // Tempo des Spielers (geglättet) für die Streuung
  const v = Number.isFinite(p.px) ? Math.min(8, Math.hypot(p.x - p.px, p.z - p.pz) / Math.max(dt, 1e-3)) : 0
  p.v = (p.v || 0) + (v - (p.v || 0)) * Math.min(1, dt * 6); p.px = p.x; p.pz = p.z
  // Tritt nur, wenn man ihm direkt vor die Füße läuft, und nicht durch Wand oder Stütze hindurch
  if (active && Math.hypot(p.x - b.x, p.z - b.z) < FIGHT.kick && p.cool === 0 && clear(s, b.x, b.z, p.x, p.z)) {p.cool = 1.6; hurt(s, p, FIGHT.kickDamage)}
 }
}
const blockers = (s) => [...walls, ...props, ...(s.open ? [] : [[-10, -40, 4, .3]])]
// Nach unten ist der Weg frei (man fällt), nach oben nur eine Stufe von 0,42 m – oder im Sprung, dann zählt die eigene Höhe.
export const JUMP = 4.8, GRAVITY = 13, STEP = .42
export function blocked(s, x: number, z: number, from?: {x: number, z: number, y?: number}) {
 if (x < -24 || x > 24 || z > 34 || z < -56) return true
 if (from && height(x, z) - (from.y ?? height(from.x, from.z)) > STEP) return true
 return blockers(s).some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + .29 && Math.abs(z - b) < d / 2 + .29)
}
// Schwerkraft und Landung. Läuft immer, auch ohne gültige Eingabe: sonst bliebe hängen, wer im Sprung nichts mehr sendet.
function settle(p, dt) {
 if (!Number.isFinite(p.y)) p.y = height(p.x, p.z)
 p.vy = (Number.isFinite(p.vy) ? p.vy : 0) - GRAVITY * dt; p.y += p.vy * dt
 const g = height(p.x, p.z)
 if (p.y <= g) {p.y = g; p.vy = 0}
}
// Lehnen: seitlicher Versatz von Auge und Mündung, so weit Platz ist (rechts = (cos yaw, -sin yaw))
export function leanOffset(s, p): [number, number] {
 const l = p.lean === 1 || p.lean === -1 ? p.lean : 0
 if (!l || !Number.isFinite(p.yaw)) return [0, 0]
 for (const d of [STANCE.lean, STANCE.lean * .66, STANCE.lean * .33]) {
  const x = Math.cos(p.yaw) * d * l, z = -Math.sin(p.yaw) * d * l
  if (!blockers(s).some(([a, b, w, e]) => Math.abs(p.x + x - a) < w / 2 + .12 && Math.abs(p.z + z - b) < e / 2 + .12)) return [x, z]
 }
 return [0, 0]
}
// Hochziehen an einer Kante (bis Brusthöhe): erst hoch, dann nach vorn. Läuft von selbst zu Ende, auch ohne weitere Eingabe.
function climbing(p, dt) {
 const c = p.climb
 c.t = Math.min(1, c.t + dt / STANCE.climb)
 const up = Math.min(1, c.t / .6), fwd = Math.max(0, (c.t - .45) / .55), e = (u: number) => u * u * (3 - 2 * u)
 p.y = c.y + (c.ty - c.y) * e(up); p.x = c.x + (c.tx - c.x) * e(fwd); p.z = c.z + (c.tz - c.z) * e(fwd); p.vy = 0
 if (c.t >= 1) {p.y = c.ty; p.climb = null}
}
export function move(s, p, input, dt) {
 if (s.done) return
 if (p.climb) return climbing(p, dt)
 if (!Number.isFinite(input?.x) || !Number.isFinite(input?.z) || !Number.isFinite(input?.yaw) || Math.abs(input.x) > 2 || Math.abs(input.z) > 2) return settle(p, dt)
 const {x: dx, z: dz} = input
 p.yaw = input.yaw % (2 * Math.PI)
 if (!Number.isFinite(p.y)) p.y = height(p.x, p.z)
 if (!Number.isFinite(p.vy)) p.vy = 0
 const onGround = p.vy <= 0 && p.y <= height(p.x, p.z) + .05, len = Math.hypot(dx, dz)
 p.duck = input.duck === true && onGround
 p.lean = onGround && (input.lean === 1 || input.lean === -1) ? input.lean : 0
 if (input.jump === true && onGround) {
  // Kante voraus, höher als eine Stufe und höchstens brusthoch: hochziehen statt springen
  const tx = p.x + (len ? dx / len : 0) * .75, tz = p.z + (len ? dz / len : 0) * .75, rise = height(tx, tz) - p.y
  if (len && rise > STEP && rise <= STANCE.ledge && !blocked(s, tx, tz)) {p.climb = {t: 0, x: p.x, y: p.y, z: p.z, tx, ty: height(tx, tz), tz}; p.duck = false; p.lean = 0; return}
  p.vy = JUMP; p.duck = false // Absprung nur vom Boden; hoch genug für die Bahnsteigkante (0,75 m)
 }
 const sprint = input.run === true && !p.duck && p.energy > 1 && (dx || dz)
 if (sprint) p.energy = Math.max(0, p.energy - dt * 20)
 const scale = (sprint ? STANCE.run : p.duck ? STANCE.duck : STANCE.walk) * (p.lean ? .6 : 1) * dt / Math.max(1, len)
 if (!blocked(s, p.x + dx * scale, p.z, p)) p.x += dx * scale
 if (!blocked(s, p.x, p.z + dz * scale, p)) p.z += dz * scale
 settle(p, dt)
}
export const grounded = (p) => p.y <= height(p.x, p.z) + .05
export function target(s) {return !s.met ? 'elena' : !s.open ? 'gate' : !s.owner ? 'cell' : !s.grid ? 'grid' : 'tower'}
// Liefert Text-Schlüssel (src/text), keinen fertigen Text
export function goal(s) {return 'goal.' + target(s)}
export function visible(s, k) {
 if (k === 'cell') return !s.owner
 if (k === 'spare') return !s.spare && !s.grid
 if (k === 'grid') return !s.grid
 if (k === 'tower') return !s.done
 if (k === 'elena') return true
 if (k === 'gate') return !s.open
 return !s[k]
}
export function near(s, p) {
 if (s.done) return ''
 for (const [k, [x, z]] of Object.entries(places) as any) {
  if ((k === 'cell' || k === 'ammo') && (!s.open || p.z >= -40.2 || p.x > -4.9)) continue // nur von innen, nicht durch die Depotwand
  if (visible(s, k) && Math.hypot(p.x - x, p.z - z) < (k === 'tower' ? 3 : 2.4)) return k
 }
 return ''
}
export function action(s, p) {
 const k = near(s, p)
 if (!k) return ''
 const locked = k === 'gate' && !s.met || k === 'grid' && !s.owner || k === 'tower' && !s.grid
 return 'action.' + k + (locked ? '.locked' : '')
}
export function interact(s, id, cmd) {
 const p = s.players[id]
 if (!p || s.done) return false
 if (cmd === 'reload') {if (armed(p).reload > 0 || p.mag >= GUN.mag || p.rounds <= 0) return false; p.reload = GUN.reload; return true}
 if (cmd === 'pulse' && s.bot.mode !== 'down' && p.energy >= ECHO.pulse && !s.freeze && Math.hypot(p.x - s.bot.x, p.z - s.bot.z) < ECHO.reach) {s.freeze = ECHO.freeze; p.energy -= ECHO.pulse; s.bot.mode = 'search'; s.bot.look = 8; s.bot.tx = p.x; s.bot.tz = p.z; return true}
 if (cmd === 'scan') {
  if (!(p.energy >= ECHO.scan) || p.scan > 0) return false
  const b = s.bot, d = Math.hypot(p.x - b.x, p.z - b.z)
  p.energy -= ECHO.scan; p.scan = ECHO.gap
  s.scans = (s.scans || 0) + 1; s.scanAt = [p.x, p.z, d < ECHO.range ? 1 : 0, s.time] // Welle für alle sichtbar; 1 = etwas gefunden; Zeitpunkt, damit Nachzügler keine alte Welle hören
  if (d < ECHO.range) b.scan = ECHO.show
  // Er bemerkt das Signal: auf Streife oder Suche geht er zum Sender. In der Jagd, erstarrt oder still ändert es nichts.
  if (d < ECHO.notice && !s.freeze && !b.hold && (b.mode === 'patrol' || b.mode === 'search')) {b.look = Math.max(b.mode === 'search' ? b.look || 0 : 0, ECHO.look); b.mode = 'search'; b.tx = p.x; b.tz = p.z}
  return true
 }
 if (cmd === 'aid' && p.aid > 0 && p.hp < 100) {p.hp = Math.min(100, p.hp + 60); p.aid--; return true}
 const k = near(s, p)
 if (k === 'elena' && cmd === 'accept' && !s.met) s.met = true
 else if (k === 'gate' && cmd === k && s.met) s.open = true
 else if (k === 'cell' && cmd === k) s.owner = id
 else if (k === 'grid' && s.owner && ['archive', 'water', 'both'].includes(cmd) && (cmd !== 'both' || s.spare)) s.grid = cmd
 else if (k === 'tower' && cmd === k && s.grid) s.done = true
 else if (cmd === k && ['spare', 'note', 'tape', 'bag', 'ammo'].includes(k)) {s[k] = true; if (k === 'bag') p.aid++; if (k === 'ammo') armed(p).rounds += GUN.box}
 else return false
 return true
}

// ---------------------------------------------------------------------------------------------
// Gehör, Gruppen und Alarm (#46)
// Lautstärke = Hörweite in m bei freier Strecke. Liegt Deckung dazwischen (Wand, Wagen), hört man nur `muffle` davon.
// Ein geworfener Stein (`toss`) lenkt ab: er landet bis `reach` m weit und klingt `stone` m weit.
export const NOISE = {muffle: .45, stone: 16, reach: 12, gap: 1.2, look: 16}
// Alarmstufen für das ganze Gebiet: 0 ruhig, 1 wachsam (etwas gehört), 2 Alarm (jemand gesehen).
// Alarm hält `alarm` s nach der letzten Sichtung, dann wachsam für `wary` s. Im Alarm gehen Wächter schneller (`run`) und suchen länger (`look`).
export const ALERT = {alarm: 30, wary: 20, run: 1.35, look: 1.5}
// Systematische Suche: erst der gemeldete Punkt, dann reihum die Punkte drumherum (`ring`), je `dwell` s umsehen, höchstens `leg` s Weg je Punkt.
export const SEARCH = {ring: [[5, 0], [0, -5], [-5, 0], [0, 5]], dwell: 2.5, leg: 8}
function calm() {return {lv: 0, t: 0, x: 0, z: 0, n: 0, calls: 0}}
// Stufe anheben (nie senken). n zählt jeden Wechsel nach oben (Darstellung und Ton erkennen daran Neues).
function raise(s, lv: number, x: number, z: number) {
 const a = s.alert
 if (lv > a.lv) a.n++
 if (lv >= a.lv) {a.lv = lv; a.t = lv === 2 ? ALERT.alarm : ALERT.wary; a.x = x; a.z = z}
}
function calmDown(s, dt: number) {
 const a = s.alert
 if (a.lv > 0 && (a.t -= dt) <= 0) {a.lv--; a.t = a.lv ? ALERT.wary : 0}
}
const sweep = (b): [number, number] => {
 const k = b.leg || 0, [ox, oz] = k ? SEARCH.ring[k - 1] : [0, 0]
 return [b.tx + ox, b.tz + oz]
}
// Hört diese Maschine ein Geräusch von (x, z)?
export function hears(s, ux: number, uz: number, x: number, z: number, loud: number) {
 const d = Math.hypot(x - ux, z - uz)
 return d < loud * (clear(s, ux, uz, x, z) ? 1 : NOISE.muffle)
}
// Ein Geräusch im Gebiet: jede Maschine, die es hört, kommt nachsehen. Wer schon jagt, bleibt dabei.
export function noise(s, x: number, z: number, loud: number, kind: string) {
 if (!s.alert) s.alert = calm()
 s.noise = {n: (s.noise?.n || 0) + 1, x, z, loud, k: kind, t: s.time}
 let heard = false
 const b = s.bot
 if (b.mode !== 'down' && b.mode !== 'hunt' && !b.hold && hears(s, b.x, b.z, x, z, loud)) {
  b.look = Math.max(b.mode === 'search' ? b.look || 0 : 0, kind === 'gun' ? 10 : NOISE.look) * (s.alert.lv === 2 ? ALERT.look : 1)
  b.mode = 'search'; b.tx = x; b.tz = z; b.leg = 0; b.dwell = b.near = 0; heard = true
 }
 const q = s.drone
 if (q && q.mode !== 'down' && q.mode !== 'track' && q.mode !== 'dock' && hears(s, q.x, q.z, x, z, loud * DRONE.ear)) {q.mode = 'search'; q.tx = x; q.tz = z; q.look = DRONE.look; heard = true}
 if (heard) raise(s, 1, x, z)
 return heard
}
// Gruppe teilt eine Sichtung: der Wächter meldet sie der Drohne, die Drohne ruft den Wächter als Verstärkung.
function share(s, from: string, x: number, z: number) {
 const q = s.drone, b = s.bot
 if (from === 'bot' && q && q.mode !== 'down' && q.mode !== 'track' && q.mode !== 'dock') {q.mode = 'search'; q.tx = x; q.tz = z; q.look = DRONE.look}
 if (from === 'drone' && b.mode !== 'down' && !b.hold) {
  if (b.mode !== 'hunt') s.alert.calls++
  b.mode = 'hunt'; b.seen = Math.max(b.seen || 0, DRONE.call); b.tx = x; b.tz = z
 }
}
// Stein werfen: fliegt in Blickrichtung bis `reach` m oder bis zur ersten Deckung und macht dort Lärm.
export function toss(s, id: string, aim) {
 const p = s.players[id]
 if (!p || s.done || !Number.isFinite(aim?.yaw) || (p.toss || 0) > s.time) return false
 const dx = -Math.sin(aim.yaw), dz = -Math.cos(aim.yaw), L = NOISE.reach
 const t = Math.max(0, ray(s, p.x, p.z, p.x + dx * L, p.z + dz * L) * L - .4) // vor der Wand abprallen
 const x = Math.max(-23, Math.min(23, p.x + dx * t)), z = Math.max(-55, Math.min(33, p.z + dz * t))
 p.toss = s.time + NOISE.gap
 s.tosses = (s.tosses || 0) + 1; s.tossed = {n: s.tosses, x, z, fx: p.x, fz: p.z, t: s.time, by: id}
 noise(s, x, z, NOISE.stone, 'stone')
 return true
}

// ---------------------------------------------------------------------------------------------
// Späher-Drohne (#47): fliegt in `alt` m Höhe eine eigene Runde, ihr Suchlicht wirft einen Kegel `ahead` m voraus auf den Boden.
// Wer im Lichtkreis (`beam`) steht und nicht unter Dach ist, wird verfolgt; nach `report` s im Licht meldet sie ihn dem Wächter.
// Sie startet, sobald die Zelle aus dem Depot genommen ist (Modus `dock` bis dahin). Sie schießt nicht. Schwachstellen: Rotoren und Linse; der Rumpf ist gepanzert. Bei hp 0 stürzt sie ab und startet nach `down` s neu.
export const DRONE = {alt: 7, speed: 3.4, chase: 4.6, turn: 1.6, beam: 3.4, ahead: 5.5, follow: 3, report: 1.4, lose: 3, look: 12, call: 6, ear: .8,
 hp: 60, body: 4, rotor: 22, lens: 30, blind: 4, down: 75, back: 40, fall: 9}
export const sky = [[2, 24], [2, -22], [8, -38], [16, -30], [16, -6], [16, 20], [8, 30]]
// Teile im Raum der Drohne (x rechts, y hoch, z vorn), Mittelpunkt = Rumpf: Rumpf, vier Rotoren an den Auslegern, Linse vorn unten
export const WINGS: {k: 'body' | 'rotor' | 'lens', ball: number[]}[] = [
 {k: 'lens', ball: [0, -.22, .42, .13]},
 {k: 'rotor', ball: [.62, .08, .62, .3]}, {k: 'rotor', ball: [-.62, .08, .62, .3]},
 {k: 'rotor', ball: [.62, .08, -.62, .3]}, {k: 'rotor', ball: [-.62, .08, -.62, .3]},
 {k: 'body', ball: [0, 0, 0, .42]},
]
function drone() {
 const [x, z] = sky[2]
 return {x, z, y: DRONE.alt, h: Math.PI / 2, wp: 3, mode: 'dock', tx: x, tz: z, lx: x, lz: z - DRONE.ahead, lit: 0, lost: 0, look: 0, target: '', reports: 0,
  hp: DRONE.hp, blind: 0, down: 0, struck: 0, part: '', boots: 0}
}
// Unter dem Bahnsteigdach und in Gebäuden sieht sie niemanden (Draufsicht)
export const roofed = (x: number, z: number) => x < -3.2 || (z < -40 && x < -4.4) || (x > 17 && x < 22 && z > -30 && z < -24)
function fly(s, dt: number) {
 const q = s.drone
 q.blind = Math.max(0, q.blind - dt)
 const g = height(q.x, q.z)
 // Bis die Zelle aus dem Depot fehlt, wartet sie; dann schickt MORPHEUS sie los
 if (q.mode === 'dock') {if (s.owner) q.mode = 'patrol'; else return}
 if (q.mode === 'down') {
  q.y = Math.max(g + .25, q.y - DRONE.fall * dt) // fällt zu Boden
  if ((q.down -= dt) <= 0) {q.down = 0; q.hp = DRONE.back; q.mode = 'patrol'; q.wp = nearSky(q); q.boots++}
  return
 }
 q.y += (g + DRONE.alt - q.y) * Math.min(1, dt * 1.5) // steigt nach dem Neustart wieder auf
 // Wer steht im Lichtkreis?
 const spot = q.blind > 0 ? null : (Object.entries(s.players) as [string, any][])
  .filter(([, p]) => !(p.shield > 0) && !roofed(p.x, p.z) && Math.hypot(p.x - q.lx, p.z - q.lz) < DRONE.beam)
  .sort(([, a], [, c]) => Math.hypot(a.x - q.lx, a.z - q.lz) - Math.hypot(c.x - q.lx, c.z - q.lz))[0]
 let fx: number, fz: number, speed = DRONE.speed
 if (spot) {
  const [id, p] = spot
  if (q.mode !== 'track') q.lit = 0
  q.mode = 'track'; q.target = id; q.lost = 0; q.tx = p.x; q.tz = p.z
  q.lit += dt
  if (q.lit >= DRONE.report) {
   if (q.lit - dt < DRONE.report) q.reports++ // Meldung (Darstellung: Blinken und Ruf)
   raise(s, 2, p.x, p.z); share(s, 'drone', p.x, p.z)
  }
  fx = p.x; fz = p.z; speed = DRONE.chase
 } else if (q.mode === 'track') {
  // Ziel aus dem Licht verloren: kurz weiter zum letzten Punkt, dann suchen
  if ((q.lost += dt) > DRONE.lose) {q.mode = 'search'; q.look = DRONE.look}
  fx = q.tx; fz = q.tz; speed = DRONE.chase
 } else if (q.mode === 'search') {
  // Kreist über dem Punkt, das Licht fährt im Kreis
  const a = s.time * .9
  fx = q.tx + Math.sin(a) * 4; fz = q.tz + Math.cos(a) * 4
  if ((q.look -= dt) <= 0) {q.mode = 'patrol'; q.wp = nearSky(q)}
 } else {
  [fx, fz] = sky[q.wp]
  if (Math.hypot(fx - q.x, fz - q.z) < 2) q.wp = (q.wp + 1) % sky.length
 }
 // Fliegen: drehen und voraus, im Verfolgen bleibt sie `follow` m hinter dem Licht
 const want = Math.atan2(fx - q.x, fz - q.z), diff = wrap(want - q.h)
 q.h = wrap(q.h + Math.max(-DRONE.turn * dt, Math.min(DRONE.turn * dt, diff)))
 const dist = Math.hypot(fx - q.x, fz - q.z), keep = q.mode === 'track' ? DRONE.follow : 0
 const v = Math.min(speed, Math.max(0, dist - keep) * 2) * (Math.abs(diff) < 1 ? 1 : .3)
 q.x = Math.max(-8, Math.min(22, q.x + Math.sin(q.h) * v * dt)); q.z = Math.max(-54, Math.min(32, q.z + Math.cos(q.h) * v * dt))
 // Lichtkreis: beim Verfolgen auf dem Ziel, sonst voraus; fährt weich nach
 const [ax, az] = q.mode === 'track' || q.mode === 'search' ? [fx, fz] : [q.x + Math.sin(q.h) * DRONE.ahead, q.z + Math.cos(q.h) * DRONE.ahead]
 const k = Math.min(1, dt * (q.mode === 'track' ? 4 : 2))
 q.lx += (ax - q.lx) * k; q.lz += (az - q.lz) * k
}
function nearSky(q) {let best = 0, d = 1e9; sky.forEach(([x, z], i) => {const e = Math.hypot(x - q.x, z - q.z); if (e < d) {d = e; best = i}}); return best}
// Welcher Teil der Drohne trifft die Kugel zuerst? [Abstand, Teil] oder null
export function droneHit(s, o: number[], d: number[]): [number, string] | null {
 const q = s.drone
 if (!q || q.mode === 'down' || q.mode === 'dock') return null
 const sin = Math.sin(q.h), cos = Math.cos(q.h)
 const lo = [(o[0] - q.x) * cos - (o[2] - q.z) * sin, o[1] - q.y, (o[0] - q.x) * sin + (o[2] - q.z) * cos]
 const ld = [d[0] * cos - d[2] * sin, d[1], d[0] * sin + d[2] * cos]
 let best: [number, string] | null = null
 for (const w of WINGS) {const t = hitBall(lo, ld, w.ball); if (t < (best ? best[0] : Infinity)) best = [t, w.k]}
 return best
}
function wing(s, k: string) {
 const q = s.drone
 q.hp -= DRONE[k]; q.struck++; q.part = k
 if (k === 'lens') q.blind = DRONE.blind
 if (q.mode !== 'track' && q.mode !== 'down') {q.mode = 'search'; q.look = DRONE.look; q.tx = q.lx; q.tz = q.lz}
 if (q.hp <= 0) {q.hp = 0; q.mode = 'down'; q.down = DRONE.down; q.blind = 0}
}

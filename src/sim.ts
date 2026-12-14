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
export const props = [
 [9, 12, 3, 46],          // abgestellte Wagen auf Gleis 3
 [9, -24, 3, 12],         // Güterwagen
 [-7.6, 9.5, 1.8, .6], [-7.6, -12, 1.8, .6], // Bänke
 [19, 16, 2.4, 2.4],      // Sendemast-Fundament
 [-6.6, 4, 1.5, 1.5],      // Elena (Abstand für Gespräch)
 [-5, -44, 2.2, 3.2],     // Werkbank im Depot
 [-14.6, -5.5, 1.2, 2.4], [-11.5, -7.4, 2, .6], // Wartungsraum: Regal, Tisch
 ...[-30, -24, -18, -12, -6, 0, 6, 12, 18, 24].map(z => [-4.1, z, .3, .3]), // Stützen Bahnsteigdach
]
export const places = {
 elena: [-6.6, 4, 'Elena Voss'], gate: [-10, -40, 'Depot 07'], cell: [-10, -47, 'Depotzelle'], spare: [12, -21, 'Güterwagen'],
 grid: [16.2, -27, 'Schaltwarte'], tower: [19, 16, 'Sendemast'],
 note: [6.6, 4, 'Zugprotokoll'], tape: [-12.5, -6.8, 'Tonband'], bag: [-8.2, 13, 'Sanitätstasche']
}
export const endings = {
 archive: ['Eine Stimme im Schnee', 'Emmas Aufnahme ist intakt. Sie saß in Zug 46 nach Blackwood. In der Schule steigt das Wasser weiter. Elena bringt die Menschen aufs Dach.'],
 water: ['Land unter den Füßen', 'Die Pumpen laufen. Alle 19 Menschen aus der Schule sind in Sicherheit. Ein Junge erkennt Emmas Foto. „Sie hat mir den letzten Platz im Zug überlassen.“'],
 both: ['Zwei Wunder', 'Die Schule ist trocken und das Archiv sendet. Unter Emmas Stimme identifiziert Elena ein zweites Signal. Es wiederholt jedes Wort, eine Sekunde vor ihr.']
}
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
// Wegpunkte des Wächters im Gleisfeld
export const route = [[1.8, 20], [1.8, -14], [5.6, -34], [12.6, -36], [12.6, -14], [5.8, -8], [5.8, 22]]
export function spawn(i = 0) {return {x: -6 + (i % 2) * 1.3, z: 20 + Math.floor(i / 2), y: 0, yaw: 0, hp: 100, energy: 100, cool: 0, aid: 1, hits: 0}}
export function initial() {
 return {open: false, owner: '', met: false, spare: false, grid: '', done: false, players: {}, time: 0, freeze: 0, patrol: 0, note: false, tape: false, bag: false,
  bot: {x: 1.8, z: -14, h: Math.PI, wp: 1, mode: 'patrol', seen: 0, tx: 0, tz: 0, speed: 0}}
}
export function machine(s) {return [s.bot.x, s.bot.z]}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
// Sichtprüfung: Kegel 40°, 17 m, nicht im Gebäude/Depot.
export function sees(s, p) {
 const b = s.bot, dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz)
 if (d > 17 || p.x < -9.2 || (p.z < -40 && p.x < -4.4)) return false
 if (d < 2.5) return true
 return Math.abs(wrap(Math.atan2(dx, dz) - b.h)) < .7
}
function steer(b, tx: number, tz: number, speed: number, dt: number) {
 const want = Math.atan2(tx - b.x, tz - b.z), diff = wrap(want - b.h)
 // Erst drehen, dann gehen: schwere Maschine, max. 0.7 rad/s
 b.h = wrap(b.h + Math.max(-.7 * dt, Math.min(.7 * dt, diff)))
 const go = Math.abs(diff) < .35 ? speed : speed * .15
 b.speed += (go - b.speed) * Math.min(1, dt * 1.4)
 b.x += Math.sin(b.h) * b.speed * dt; b.z += Math.cos(b.h) * b.speed * dt
 b.x = Math.max(-2.2, Math.min(13.4, b.x))
 return Math.hypot(tx - b.x, tz - b.z)
}
export function tick(s, dt) {
 if (s.done) return
 s.time += dt
 if (s.freeze > 0) {s.freeze = Math.max(0, s.freeze - dt); s.bot.speed *= .9; return damage(s, dt, false)}
 s.patrol += dt
 const b = s.bot
 if (b.hold) return // nur Entwicklerkamera: Maschine steht still
 const players = Object.values(s.players) as any[]
 const seen = players.filter(p => sees(s, p)).sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z))[0]
 if (seen) {b.mode = 'hunt'; b.seen = 5; b.tx = seen.x; b.tz = seen.z}
 else if (b.mode === 'hunt' && (b.seen -= dt) <= 0) {b.mode = 'search'; b.look = 8}
 if (b.mode === 'hunt' || b.mode === 'search') {
  const d = steer(b, Math.max(-2, b.tx), b.tz, b.mode === 'hunt' ? 2.1 : 1.1, dt)
  // Am letzten Sichtpunkt: umsehen, erst nach Ablauf zurück zur Patrouille
  if (b.mode === 'search' && d < 1.5) {b.h = wrap(b.h + .55 * dt * Math.sign(Math.sin(s.time * .4) + .01)); if ((b.look -= dt) <= 0) {b.mode = 'patrol'; b.wp = nearest(b)}}
 } else {
  const [tx, tz] = route[b.wp]
  if (steer(b, tx, tz, 1.25, dt) < 1.2) b.wp = (b.wp + 1) % route.length
 }
 damage(s, dt, true)
}
function nearest(b) {let best = 0, d = 1e9; route.forEach(([x, z], i) => {const e = Math.hypot(x - b.x, z - b.z); if (e < d) {d = e; best = i}}); return best}
function damage(s, dt, active) {
 const b = s.bot
 for (const p of Object.values(s.players) as any[]) {
  p.cool = Math.max(0, p.cool - dt)
  p.energy = Math.min(100, p.energy + dt * 6)
  if (active && Math.hypot(p.x - b.x, p.z - b.z) < 3.6 && p.cool === 0) {
   p.hp -= 25; p.cool = 1.6
   if (p.hp <= 0) {const hits = p.hits + 1; Object.assign(p, spawn(), {hits, aid: p.aid, cool: 4})}
  }
 }
}
const blockers = (s) => [...walls, ...props, ...(s.open ? [] : [[-10, -40, 4, .3]])]
export function blocked(s, x: number, z: number, from?: {x: number, z: number}) {
 if (x < -24 || x > 24 || z > 34 || z < -56) return true
 if (from && Math.abs(height(x, z) - height(from.x, from.z)) > .42) return true
 return blockers(s).some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + .29 && Math.abs(z - b) < d / 2 + .29)
}
export function move(s, p, input, dt) {
 if (s.done || !Number.isFinite(input?.x) || !Number.isFinite(input?.z) || !Number.isFinite(input?.yaw)) return
 const {x: dx, z: dz} = input
 if (Math.abs(dx) > 2 || Math.abs(dz) > 2) return
 p.yaw = input.yaw % (2 * Math.PI)
 const sprint = input.run === true && p.energy > 1 && (dx || dz)
 if (sprint) p.energy = Math.max(0, p.energy - dt * 20)
 const scale = (sprint ? 6.2 : 3.6) * dt / Math.max(1, Math.hypot(dx, dz))
 if (!blocked(s, p.x + dx * scale, p.z, p)) p.x += dx * scale
 if (!blocked(s, p.x, p.z + dz * scale, p)) p.z += dz * scale
 p.y = height(p.x, p.z)
}
export function target(s) {return !s.met ? 'elena' : !s.open ? 'gate' : !s.owner ? 'cell' : !s.grid ? 'grid' : 'tower'}
export function goal(s) {return {elena: 'Sprich mit Elena', gate: 'Öffne Depot 07', cell: 'Berg die Energiezelle', grid: 'Verteile den Strom', tower: 'Sende am Funkmast'}[target(s)]}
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
  if (k === 'cell' && (!s.open || p.z >= -40.2)) continue
  if (visible(s, k) && Math.hypot(p.x - x, p.z - z) < (k === 'tower' ? 3 : 2.4)) return k
 }
 return ''
}
export function action(s, p) {
 return {elena: 'Mit Elena sprechen', gate: s.met ? 'Tor öffnen' : 'Zugang fehlt · Elena fragen', cell: 'Energiezelle nehmen', spare: 'Reservezelle bergen', grid: s.owner ? 'Schaltwarte bedienen' : 'Depotzelle fehlt', tower: s.grid ? 'Signal senden' : 'Kein Strom', note: 'Zugprotokoll lesen', tape: 'Tonband abspielen', bag: 'Medipack nehmen'}[near(s, p)] || ''
}
export function interact(s, id, cmd) {
 const p = s.players[id]
 if (!p || s.done) return false
 if (cmd === 'pulse' && p.energy >= 50 && !s.freeze && Math.hypot(p.x - s.bot.x, p.z - s.bot.z) < 12) {s.freeze = 5; p.energy -= 50; s.bot.mode = 'search'; s.bot.look = 8; s.bot.tx = p.x; s.bot.tz = p.z; return true}
 if (cmd === 'aid' && p.aid > 0 && p.hp < 100) {p.hp = Math.min(100, p.hp + 60); p.aid--; return true}
 const k = near(s, p)
 if (k === 'elena' && cmd === 'accept' && !s.met) s.met = true
 else if (k === 'gate' && cmd === k && s.met) s.open = true
 else if (k === 'cell' && cmd === k) s.owner = id
 else if (k === 'grid' && s.owner && ['archive', 'water', 'both'].includes(cmd) && (cmd !== 'both' || s.spare)) s.grid = cmd
 else if (k === 'tower' && cmd === k && s.grid) s.done = true
 else if (cmd === k && ['spare', 'note', 'tape', 'bag'].includes(k)) {s[k] = true; if (k === 'bag') p.aid++}
 else return false
 return true
}

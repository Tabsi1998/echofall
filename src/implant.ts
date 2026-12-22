// Anzeige über das Implantat (#59): Die HUD ist, was Jonas durch den Chip sieht. MORPHEUS stört sie aus der Nähe seiner
// Maschinen: Flackern, falsche Ziele auf dem Radar, kurze Traumbilder. Beim Ausschalten (Tod) kommt ein Traumbild mit Stimme.
// Rein rechnerisch und mit eigenem Zufall (mulberry32), damit Tests reproduzierbar sind. Darstellung in client.ts und style.css.
export const IMPLANT = {
 range: 28,                  // m: ab hier stört die Maschine das Implantat
 mode: {hunt: 1, search: .6, patrol: .25, down: 0} as Record<string, number>, // Stärke je Zustand des Wächters
 hurt: .8, freeze: .4,       // Treffer und eigener Impuls stören kurz
 rise: 5, fall: .7,          // je Sekunde: Störung steigt schnell, klingt langsam ab
 ghostAt: .45, ghostGap: [7, 16], ghostLife: 2.6, ghostNear: [9, 18], // falsches Ziel: ab Störung, Abstand zur nächsten, Dauer, Abstand zu Jonas (m)
 dreamAt: .7, dreamGap: 40, dreamLife: .55,                           // Traumbild bei starker Störung, höchstens alle 40 s
  death: 3.8,                 // s Traumbild und Stimme nach dem Ausschalten, dann wieder am Kontrollpunkt
 lines: 3,                   // Zahl der Stimmzeilen beim Tod (line.morpheus.death_1…)
 dreams: 3,                  // Zahl der Traumbilder (dream_1…)
}
export type Ghost = {x: number, z: number, t: number}
export type Implant = {noise: number, kick: number, ghost: Ghost | null, ghostIn: number, dream: number, dreamIn: number, kind: number, death: number, line: number, seed: number}
export type Sense = {dist: number, mode: string, hurt?: boolean, freeze?: boolean, dead?: boolean, x: number, z: number, on?: boolean}

export function implant(seed = 7): Implant {return {noise: 0, kick: 0, ghost: null, ghostIn: IMPLANT.ghostGap[0], dream: 0, dreamIn: 12, kind: 1, death: 0, line: 1, seed}}
function rand(st: Implant) {
 let a = st.seed = (st.seed + 0x6d2b79f5) | 0
 a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61)
 return ((a ^ a >>> 14) >>> 0) / 4294967296
}
// Ziel der Störung aus Abstand und Zustand des Wächters (0…1), plus kurze Stöße bei Treffer und Impuls
export function pressure(dist: number, mode: string) {
 const near = Math.max(0, 1 - dist / IMPLANT.range)
 return near * near * (IMPLANT.mode[mode] ?? .25) * 1.6
}
// Ein Bild weiter. on=false (Störungen abgeschaltet oder reduzierte Bewegung): kein Flackern, keine falschen Ziele, keine
// Traumbilder im Spiel – der Tod zeigt dann nur die ruhige Blende mit der Zeile.
export function step(st: Implant, e: Sense, dt: number): Implant {
 const on = e.on !== false
 if (e.hurt) st.kick = Math.max(st.kick, IMPLANT.hurt)
 if (e.freeze) st.kick = Math.max(st.kick, IMPLANT.freeze)
 st.kick = Math.max(0, st.kick - dt * .9)
 const goal = on ? Math.min(1, Math.max(pressure(e.dist, e.mode), st.kick)) : 0
 st.noise += (goal - st.noise) * Math.min(1, dt * (goal > st.noise ? IMPLANT.rise : IMPLANT.fall))
 if (st.noise < .002) st.noise = 0
 // Tod: Traumbild mit Stimme, alles andere ruht
 if (e.dead && st.death <= 0) {
  st.death = IMPLANT.death; st.line = 1 + Math.floor(rand(st) * IMPLANT.lines); st.kind = 1 + Math.floor(rand(st) * IMPLANT.dreams)
  st.ghost = null; st.dream = 0
 }
 if (st.death > 0) {st.death = Math.max(0, st.death - dt); return st}
 // Falsches Ziel: taucht neben Jonas auf dem Radar auf und verschwindet wieder
 if (st.ghost && (st.ghost.t -= dt) <= 0) st.ghost = null
 st.ghostIn -= dt
 if (on && !st.ghost && st.ghostIn <= 0 && st.noise >= IMPLANT.ghostAt) {
  const a = rand(st) * Math.PI * 2, r = IMPLANT.ghostNear[0] + rand(st) * (IMPLANT.ghostNear[1] - IMPLANT.ghostNear[0])
  st.ghost = {x: e.x + Math.sin(a) * r, z: e.z + Math.cos(a) * r, t: IMPLANT.ghostLife}
  st.ghostIn = IMPLANT.ghostGap[0] + rand(st) * (IMPLANT.ghostGap[1] - IMPLANT.ghostGap[0])
 }
 if (!on) st.ghost = null
 // Traumbild: ein kurzer Blitz aus Jonas' Erinnerung, nur bei starker Störung
 st.dream = Math.max(0, st.dream - dt); st.dreamIn -= dt
 if (on && st.dreamIn <= 0 && st.noise >= IMPLANT.dreamAt) {st.dream = IMPLANT.dreamLife; st.dreamIn = IMPLANT.dreamGap; st.kind = 1 + Math.floor(rand(st) * IMPLANT.dreams)}
 return st
}
// Flackern je Bild: Deckkraft der Anzeige und seitlicher Versatz (px). Bei geringer Störung fast nichts.
export function flicker(st: Implant, r: number, r2: number) {
 const n = st.noise
 if (n < .05) return {alpha: 1, shift: 0}
 const drop = r < n * .35 ? .25 + r2 * .5 : 1 // gelegentliche Aussetzer
 return {alpha: Math.max(.2, drop - n * .15), shift: r2 < n * .5 ? (r2 - .25) * 14 * n : 0}
}

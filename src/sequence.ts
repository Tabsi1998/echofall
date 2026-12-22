// Geführte Ego-Sicht-Sequenzen (#63): Man bleibt in Jonas' Augen, die Kamera wird kurz geführt.
// Eine Sequenz ist reine Daten: Auslöser (ein Feld im Spielstand wird wahr), Länge, Kameraweg (Versatz zu Blickrichtung
// beim Start), Hände (0 = Ruhe, 1 = Gerät vor dem Gesicht), Klänge und Untertitel mit Zeitpunkt.
// Start und Ende rechnet sim.ts im Takt (cue), solo und auf dem Server gleich: Im Koop läuft sie für alle zur selben Zeit.
// Was nur die eigene Sicht betrifft (Überspringen, Kamera, Hände), steht in client.ts und nutzt pose()/cues().

export type Key = {t: number, yaw: number, pitch: number}
export type Seq = {on: string, len: number, cam: Key[], hands: [number, number][], sound: [number, string][], say: [number, string, string][]}

// Beispiel Grayford: Das Tonband im Wartungsraum. Jonas hört Emma, das ECHO-Gerät nimmt ihr Signal auf und lernt den Schleier.
// Der Blick senkt sich zum Gerät in der Hand und kehrt am Ende genau zur alten Richtung zurück (erster und letzter Punkt sind 0).
export const SEQ: Record<string, Seq> = {
 tape: {
  on: 'tape', len: 6.4,
  cam: [{t: 0, yaw: 0, pitch: 0}, {t: 1.1, yaw: .1, pitch: -.42}, {t: 3.2, yaw: .16, pitch: -.5}, {t: 4.9, yaw: .06, pitch: -.36}, {t: 6.4, yaw: 0, pitch: 0}],
  hands: [[0, 0], [.9, 1], [5.2, 1], [6.1, 0]],
  sound: [[.2, 'int.pickup'], [1.2, 'echo.scan'], [3.9, 'echo.mode'], [4.4, 'echo.ping']],
  say: [[1.3, 'emma', 'line.emma.tape'], [4.3, 'system', 'line.system.veil_ready']],
 },
}

const ease = (u: number) => u * u * (3 - 2 * u)
function lerpKeys<T>(keys: T[], t: number, at: (k: T) => number, mix: (a: T, b: T, u: number) => T): T {
 if (t <= at(keys[0])) return keys[0]
 for (let i = 1; i < keys.length; i++) if (t < at(keys[i])) return mix(keys[i - 1], keys[i], ease((t - at(keys[i - 1])) / Math.max(1e-6, at(keys[i]) - at(keys[i - 1]))))
 return keys[keys.length - 1]
}

// Im Takt von tick(): beendet die laufende Sequenz nach ihrer Länge und startet die nächste, deren Auslöser wahr ist.
// Jede Sequenz läuft je Spielstand einmal (s.cut). Alte Spielstände ohne s.cut: was schon erfüllt ist, gilt als gesehen.
export function cue(s) {
 if (!Array.isArray(s.cut)) s.cut = Object.keys(SEQ).filter(id => !!s[SEQ[id].on])
 if (s.seq && (!SEQ[s.seq.id] || !(s.time - s.seq.at < SEQ[s.seq.id].len))) s.seq = null
 if (s.seq) return
 for (const [id, q] of Object.entries(SEQ)) if (s[q.on] && !s.cut.includes(id)) {
  s.seq = {id, at: s.time}; s.cut.push(id)
  // Im Koop stehen alle still und sehen nur die Sequenz: Schutz für alle, solange sie läuft (der Wächter sieht und trifft niemanden)
  for (const p of Object.values(s.players || {}) as any[]) p.shield = Math.max(p.shield || 0, q.len)
  if (s.bot) s.bot.burst = s.bot.aim = 0
  return
 }
}

// Sicht und Hände zum Zeitpunkt t (Sekunden seit Start): Versatz zu Blick beim Start
export function pose(id: string, t: number) {
 const q = SEQ[id]
 if (!q) return {yaw: 0, pitch: 0, hands: 0, done: true}
 const c = lerpKeys(q.cam, t, k => k.t, (a, b, u) => ({t, yaw: a.yaw + (b.yaw - a.yaw) * u, pitch: a.pitch + (b.pitch - a.pitch) * u}))
 const h = lerpKeys(q.hands, t, k => k[0], (a, b, u) => [t, a[1] + (b[1] - a[1]) * u] as [number, number])
 return {yaw: c.yaw, pitch: c.pitch, hands: h[1], done: t >= q.len}
}

// Klänge und Untertitel, deren Zeitpunkt in (from, to] liegt – jedes Bild fragt das Stück seit dem letzten Bild ab
export function cues(id: string, from: number, to: number) {
 const q = SEQ[id], hit = (t: number) => t > from && t <= to
 return q ? {sound: q.sound.filter(([t]) => hit(t)).map(([, k]) => k), say: q.say.filter(([t]) => hit(t)).map(([, who, line]) => [who, line] as [string, string])} : {sound: [], say: []}
}

// Überspringen erst ab dem zweiten Mal: seen = auf diesem Rechner schon gesehene Sequenzen
export const skippable = (seen: unknown, id: string) => Array.isArray(seen) && seen.includes(id)
// Beim Überspringen bleibt die letzte Zeile (meist die Freischaltung) stehen, damit nichts Wichtiges verloren geht
export const lastSay = (id: string, t: number) => SEQ[id]?.say.filter(([at]) => at > t).at(-1)?.slice(1) as [string, string] | undefined

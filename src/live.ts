// Live-Interaktionen ohne Pausen-Fenster: Halten mit Fortschritt, Auswahl im HUD, Fundstück-Einblendung.
// Reine Logik ohne DOM (testbar in tests/live.test.mjs). Was erlaubt ist, entscheidet weiter sim.ts;
// hier steht nur, wie lange gehalten wird, welche Antworten es gibt und welcher Befehl am Ende an sim.ts geht.

// Sekunden, die E gehalten werden muss. Der Befehl geht erst am Ende ans Spiel (solo) bzw. an den Server (Koop).
export const HOLD: Record<string, number> = {gate: 1.6, cell: 1.2, spare: 1.2, grid: 1, tower: 2}
export type Hold = {k: string, t: number, spent: boolean}
export const idle = (): Hold => ({k: '', t: 0, spent: false})
// Ein Schritt: wächst, solange E gehalten wird und dasselbe Ziel im Blick bleibt. Loslassen setzt zurück,
// Zielwechsel oder Drücken ohne haltbares Ziel bricht ab, bis E losgelassen wird (kein versehentliches Weiterhalten).
export function holdStep(h: Hold, k: string, down: boolean, dt: number): {h: Hold, done: boolean, v: number} {
 if (!down) return {h: idle(), done: false, v: 0}
 if (h.spent) return {h, done: false, v: 0}
 if (!k || !(k in HOLD) || (h.k && h.k !== k)) return {h: {k: '', t: 0, spent: true}, done: false, v: 0}
 const t = h.t + dt
 if (t >= HOLD[k]) return {h: {k, t: HOLD[k], spent: true}, done: true, v: 1}
 return {h: {k, t, spent: false}, done: false, v: t / HOLD[k]}
}

// Antwort wählen: Ziffern 1–9 (auch Ziffernblock), E nimmt die erste. -1 = keine Wahl.
export function choiceKey(code: string, n: number) {
 if (code === 'KeyF') return n ? 0 : -1 // F (Benutzen) nimmt die erste Antwort
 const m = /^(?:Digit|Numpad)([1-9])$/.exec(code)
 return m && +m[1] <= n ? +m[1] - 1 : -1
}

// Antwort: Text-Schlüssel, optional Befehl an sim.ts (interact) und/oder nächster Gesprächsknoten
export type Choice = {text: string, cmd?: string, next?: string}
export type Node = {tag: string, line: string, choices: Choice[]}
// Gespräch mit Elena. line.* sind gesprochene Sätze (Schlüssel = spätere Tonaufnahme).
export const TALK: Record<string, Node> = {
 first: {tag: 'talk.elena.tag', line: 'line.elena.talk_first', choices: [{text: 'talk.elena.accept', cmd: 'accept'}, {text: 'talk.elena.other', next: 'detail'}, {text: 'later'}]},
 detail: {tag: 'talk.elena.tag2', line: 'line.elena.talk_detail', choices: [{text: 'talk.elena.accept2', cmd: 'accept'}, {text: 'back', next: 'first'}]},
 again: {tag: 'talk.elena.tag', line: 'line.elena.talk_detail', choices: [{text: 'talk.elena.ok'}]},
}
export const opening = (s: any) => s.met ? 'again' : 'first'
// Schaltwarte: Wahl erst nach dem Hochfahren (Halten). „Beide“ nur mit Reservezelle, „dem zweiten Signal antworten“ nur im Neuen Spiel+.
export function gridChoices(s: any): Choice[] {
 return [...(s.spare ? [{text: 'grid.both', cmd: 'both'}] : []), {text: 'grid.archive', cmd: 'archive'}, {text: 'grid.water', cmd: 'water'}, ...(s.plus > 0 ? [{text: 'grid.echo', cmd: 'echo'}] : []), {text: 'grid.later'}]
}
// Wie lange eine Zeile gesprochen wird (Mundbewegung, Ausblenden reiner Sprechzeilen)
// Vorspann: wer zu welcher Sekunde spricht und welcher Text-Schlüssel dazu gehört.
// Normal: Emma, dann Marcus. Neues Spiel+ (Traumbild): Emma, MORPHEUS, Marcus – Emma und MORPHEUS mit eigenen Sätzen.
export function introLine(time: number, dream: boolean): {who: string, key: string} {
 const who = dream ? (time < 3 ? 'emma' : time < 6 ? 'morpheus' : 'marcus') : time < 4.2 ? 'emma' : 'marcus'
 return {who, key: dream && who !== 'marcus' ? 'intro.plus.' + who : 'intro.' + who}
}
export const speakTime = (line: string) => Math.max(2.4, line.length * .06)
// Fundstücke: Einblendung am Rand, nachlesen im Journal (journal: true)
export const FOUND: Record<string, {title: string, text: string, journal: boolean}> = {
 note: {title: 'place.note', text: 'journal.note', journal: true},
 tape: {title: 'place.tape', text: 'journal.tape', journal: true},
 bag: {title: 'place.bag', text: 'found.bag', journal: false},
 ammo: {title: 'place.ammo', text: 'found.ammo', journal: false},
}

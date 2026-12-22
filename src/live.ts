// Live-Interaktionen ohne Pausen-Fenster: Halten mit Fortschritt, Auswahl im HUD, Fundstück-Einblendung.
// Reine Logik ohne DOM (testbar in tests/live.test.mjs). Was erlaubt ist, entscheidet weiter sim.ts;
// hier steht nur, wie lange gehalten wird, welche Antworten es gibt und welcher Befehl am Ende an sim.ts geht.
import {SLOTS, PARTS, RECIPES, IMPLANTS, recipe, options} from './gear.ts'

// Sekunden, die E gehalten werden muss. Der Befehl geht erst am Ende ans Spiel (solo) bzw. an den Server (Koop).
export const HOLD: Record<string, number> = {gate: 1.6, cell: 1.2, spare: 1.2, grid: 1, tower: 2, core: 1.8}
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
// vars: Werte für Platzhalter; Texte darin sind selbst Schlüssel und werden mit übersetzt
export type Choice = {text: string, cmd?: string, next?: string, vars?: Record<string, string | number>}
export type Node = {tag: string, line: string, choices: Choice[]}
// Gespräch mit Elena. line.* sind gesprochene Sätze (Schlüssel = spätere Tonaufnahme).
export const TALK: Record<string, Node> = {
 first: {tag: 'talk.elena.tag', line: 'line.elena.talk_first', choices: [{text: 'talk.elena.accept', cmd: 'accept'}, {text: 'talk.elena.other', next: 'detail'}, {text: 'later'}]},
 detail: {tag: 'talk.elena.tag2', line: 'line.elena.talk_detail', choices: [{text: 'talk.elena.accept2', cmd: 'accept'}, {text: 'back', next: 'first'}]},
 again: {tag: 'talk.elena.tag', line: 'line.elena.talk_detail', choices: [{text: 'talk.elena.ok'}]},
}
export const opening = (s: any) => s.met ? 'again' : 'first'
// Schaltwarte: Wahl erst nach dem Hochfahren (Halten). „Beide“ nur mit Reservezelle.
export function gridChoices(s: any): Choice[] {
 return [...(s.spare ? [{text: 'grid.both', cmd: 'both'}] : []), {text: 'grid.archive', cmd: 'archive'}, {text: 'grid.water', cmd: 'water'}, {text: 'grid.later'}]
}
// Wie lange eine Zeile gesprochen wird (Mundbewegung, Ausblenden reiner Sprechzeilen)
export const speakTime = (line: string) => Math.max(2.4, line.length * .06)
// Fundstücke: Einblendung am Rand, nachlesen im Journal (journal: true)
export const FOUND: Record<string, {title: string, text: string, journal: boolean}> = {
 note: {title: 'place.note', text: 'journal.note', journal: true},
 tape: {title: 'place.tape', text: 'journal.tape', journal: true},
 bag: {title: 'place.bag', text: 'found.bag', journal: false},
 ammo: {title: 'place.ammo', text: 'found.ammo', journal: false},
 locker: {title: 'place.locker', text: 'found.scrap', journal: false},
 crate: {title: 'place.crate', text: 'found.scrap', journal: false},
 toolbox: {title: 'place.toolbox', text: 'found.scrap', journal: false},
 wreck: {title: 'place.wreck', text: 'found.tech', journal: false},
 core: {title: 'ach.core.title', text: 'found.core', journal: false},
}

// Werkbank (#60, #61): bauen bzw. verbessern, was noch geht, dann Implantate, die man noch nicht hat. ok = genug Material.
export function benchChoices(p: any): (Choice & {ok: boolean})[] {
 const out: (Choice & {ok: boolean})[] = []
 for (const k of Object.keys(RECIPES)) {
  const have = p.parts?.[k] || 0, r = recipe(k, have)
  if (r) out.push({text: have ? 'bench.upgrade' : 'bench.build', cmd: 'craft:' + k, vars: {part: 'part.' + k, lv: have + 1, scrap: r.scrap, tech: r.tech}, ok: p.scrap >= r.scrap && p.tech >= r.tech})
 }
 for (const [k, c] of Object.entries(IMPLANTS)) if (!p.implants?.[k]) out.push({text: 'bench.implant', cmd: 'implant:' + k, vars: {what: 'implant.' + k, cores: c.cores}, ok: p.cores >= c.cores})
 out.push({text: 'bench.leave', ok: true})
 return out
}
// Umbau an der Waffe (Taste V halten): je Steckplatz eine Zeile, die Ziffer schaltet zum nächsten vorhandenen Teil weiter
export function kitChoices(p: any): Choice[] {
 return SLOTS.map(slot => {
  const opts = options(slot, p.parts), now = p.kit?.[slot] || '', next = opts[(opts.indexOf(now) + 1) % opts.length]
  const part = (k: string) => k ? 'part.' + k : 'part.none.' + slot
  return {text: opts.length > 1 ? 'kit.slot' : 'kit.slot.empty', cmd: opts.length > 1 ? `kit:${slot}:${next}` : undefined, vars: {slot: 'slot.' + slot, part: part(now), next: part(next), lv: now ? p.parts[now] : 0}}
 })
}
export const PART_KEYS = Object.keys(PARTS)

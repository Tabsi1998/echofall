// Erfolge und Fortschritt (#64): eigenes System, 1:1 auf Steam abbildbar (steam = API-Name des Erfolgs).
// Reine Logik ohne DOM (tests/progress.test.mjs). Die Bedingungen lesen nur den Spielzustand, der Client prüft sie
// regelmäßig und speichert freigeschaltete Erfolge unabhängig vom Spielstand (bleiben bei „Neue Geschichte“ erhalten).
// Texte: ach.<id>.title / ach.<id>.text, Gebiete area.<id>, Kategorien progress.<kat> in src/text/de.ts.
import {KEYS} from './store.ts'

export type Ctx = {s: any, p: any, intro: boolean}
export type Kind = 'main' | 'side' | 'items' | 'challenge'
export type Achievement = {id: string, steam: string, icon: string, area: string, kind: Kind, hidden: boolean, test: (c: Ctx) => boolean}
const crafted = (p: any) => Object.values(p?.parts || {}).some(v => (v as number) > 0)
// Symbol: ein Zeichen, das die Einblendung im Implantat-Rahmen zeigt
export const ACHIEVEMENTS: Achievement[] = [
 {id: 'wake', steam: 'ACH_WAKE', icon: '◉', area: 'intro', kind: 'main', hidden: false, test: c => c.intro},
 {id: 'ally', steam: 'ACH_ALLY', icon: '⬡', area: 'grayford', kind: 'main', hidden: false, test: c => !!c.s.met},
 {id: 'gate', steam: 'ACH_GATE', icon: '▤', area: 'grayford', kind: 'main', hidden: false, test: c => !!c.s.open},
 {id: 'power', steam: 'ACH_POWER', icon: 'ϟ', area: 'grayford', kind: 'main', hidden: false, test: c => !!c.s.grid},
 {id: 'signal', steam: 'ACH_SIGNAL', icon: '◬', area: 'grayford', kind: 'main', hidden: false, test: c => !!c.s.done},
 {id: 'reader', steam: 'ACH_READER', icon: '▣', area: 'grayford', kind: 'items', hidden: false, test: c => !!(c.s.note && c.s.tape)},
 {id: 'tinker', steam: 'ACH_TINKER', icon: '⚙', area: 'grayford', kind: 'side', hidden: false, test: c => crafted(c.p)},
 {id: 'core', steam: 'ACH_CORE', icon: '◈', area: 'grayford', kind: 'challenge', hidden: false, test: c => (c.p?.cores || 0) > 0}, // nur wer selbst gezogen hat (im Koop nicht alle)
 {id: 'both', steam: 'ACH_BOTH', icon: '⊕', area: 'grayford', kind: 'challenge', hidden: true, test: c => c.s.grid === 'both'},
 {id: 'ghost', steam: 'ACH_GHOST', icon: '◌', area: 'grayford', kind: 'challenge', hidden: true, test: c => !!c.s.done && (c.p?.hits || 0) === 0},
]
// Freigeschaltet: id -> Zeitpunkt (ms). Liefert die neu hinzugekommenen ids in Listenreihenfolge.
export function unlock(c: Ctx, have: Record<string, number>, now = Date.now()) {
 const fresh: string[] = []
 if (!c?.s) return fresh
 for (const a of ACHIEVEMENTS) {
  if (have[a.id]) continue
  let ok = false
  try {ok = a.test(c)} catch {}
  if (ok) {have[a.id] = now; fresh.push(a.id)}
 }
 return fresh
}
type Store = Pick<Storage, 'getItem' | 'setItem'>
const known = new Set(ACHIEVEMENTS.map(a => a.id))
// Laden: nur bekannte ids mit gültigem Zeitpunkt; kaputter oder gesperrter Speicher ergibt eine leere Liste
export function load(store: Store): Record<string, number> {
 try {
  const v = JSON.parse(store.getItem(KEYS.achievements) || '{}')
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  return Object.fromEntries(Object.entries(v).filter(([k, t]) => known.has(k) && Number.isFinite(t) && (t as number) > 0)) as Record<string, number>
 } catch {return {}}
}
export function save(store: Store, have: Record<string, number>) {
 try {store.setItem(KEYS.achievements, JSON.stringify(have)); return true} catch {return false}
}
// Fortschritt je Gebiet in Prozent: Hauptgeschichte, Nebenaufgaben, Sammelstücke, Herausforderungen (= Erfolge dieser Art)
export const AREAS: Record<string, Partial<Record<Kind, ((c: Ctx) => boolean)[]>>> = {
 intro: {main: [c => c.intro]},
 grayford: {
  main: [c => !!c.s.met, c => !!c.s.open, c => !!c.s.owner, c => !!c.s.grid, c => !!c.s.done],
  side: [c => !!c.s.spare, c => !!c.s.bag, c => !!c.s.ammo, c => crafted(c.p)],
  items: ['note', 'tape', 'locker', 'crate', 'toolbox', 'wreck'].map(k => (c: Ctx) => !!c.s[k]),
 },
}
export const KINDS: Kind[] = ['main', 'side', 'items', 'challenge']
export function progress(c: Ctx, have: Record<string, number>) {
 const out: Record<string, Partial<Record<Kind | 'total', number>>> = {}
 for (const [area, kinds] of Object.entries(AREAS)) {
  const row: Partial<Record<Kind | 'total', number>> = {}
  let n = 0, done = 0
  for (const kind of KINDS) {
   const checks = kind === 'challenge' ? ACHIEVEMENTS.filter(a => a.area === area && a.kind === 'challenge').map(a => () => !!have[a.id]) : kinds[kind]
   if (!checks?.length) continue
   const k = checks.filter(f => {try {return f(c)} catch {return false}}).length
   row[kind] = Math.round(k / checks.length * 100); n += checks.length; done += k
  }
  row.total = n ? Math.round(done / n * 100) : 0
  out[area] = row
 }
 return out
}

// Spielstände (#49): reine Logik ohne Browser, in Node testbar. client.ts reicht localStorage herein.
// Plätze: 'auto' (laufend, für Fortsetzen), 'check' (letzter Kontrollpunkt), 'camp1'…'camp3' (manuell im Lager).
// Jeder Stand ist ein Umschlag {v, slot, at, time, goal, data:{s,yaw,pitch}}. Bei neuen Spielständen-Formaten
// zählt VERSION hoch und upgrade() hebt alte Stände Schritt für Schritt an; fehlende Felder kommen aus initial().
import {initial, spawn, target} from './sim.ts'
import {KEYS} from './store.ts'

export const VERSION = 2
export const CAMP_SLOTS = ['camp1', 'camp2', 'camp3'] as const
export const SLOTS = ['auto', 'check', ...CAMP_SLOTS] as const
export type Slot = typeof SLOTS[number]
export const slotKey = (slot: Slot) => KEYS.save + '.' + slot
type Store = Pick<Storage, 'getItem' | 'setItem'>
export type Data = {s: any, yaw: number, pitch: number}
export type Entry = {v: number, slot: Slot, at: number, time: number, goal: string, data: Data}

// Lager: sichere Räume, in denen man von Hand speichern darf (Grundriss wie in audio/zones.ts)
export const CAMPS: Record<string, [number, number, number, number]> = {
 maintenance: [-17, -9, -8, 2],   // Wartungsraum im Bahnhofsgebäude
 depot: [-16, -4.6, -52, -40],    // Depot 07 (erst nach dem Tor erreichbar)
}
// Liefert den Namen des Lagers, in dem der Spieler steht, sonst ''. Während der Jagd wird nicht gespeichert.
export function camp(s, p): string {
 if (!p || s.done || s.bot?.mode === 'hunt') return ''
 for (const [k, [x0, x1, z0, z1]] of Object.entries(CAMPS)) if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) return k
 return ''
}

// Fehlende Felder aus der Vorlage ergänzen (neue Spielwerte nach einem Update), Vorhandenes bleibt.
function fill(into, from) {
 for (const [k, v] of Object.entries(from)) {
  if (!(k in into) || into[k] === undefined) into[k] = structuredClone(v)
  else if (v && typeof v === 'object' && !Array.isArray(v) && into[k] && typeof into[k] === 'object' && !Array.isArray(into[k])) fill(into[k], v)
 }
 return into
}
const valid = (d): d is Data => !!d && typeof d === 'object' && !!d.s?.players?.solo && typeof d.s.players.solo === 'object' && Number.isFinite(d.yaw)

// Hebt einen gelesenen Stand auf VERSION an. Version 1 (bis 0.4.0-dev) war der nackte Inhalt {s,yaw,pitch}.
// Liefert null für Kaputtes oder Stände aus einer neueren Spielversion (die wir nicht verstehen und nicht anfassen).
export function upgrade(raw, slot: Slot = 'auto'): Entry | null {
 if (!raw || typeof raw !== 'object') return null
 let e = raw
 if (!('v' in e)) e = {v: 1, data: raw}
 if (!Number.isInteger(e.v) || e.v > VERSION) return null
 if (e.v === 1) e = {v: 2, slot, at: 0, data: e.data}
 // künftig: if (e.v === 2) e = {...}
 const d = e.data
 if (!valid(d)) return null
 const s = fill(d.s, initial())
 for (const p of Object.values(s.players)) fill(p, spawn())
 return {v: VERSION, slot: SLOTS.includes(e.slot) ? e.slot : slot, at: Number.isFinite(e.at) ? e.at : 0, time: s.time || 0, goal: s.done ? 'done' : target(s),
  data: {s, yaw: d.yaw, pitch: Number.isFinite(d.pitch) ? d.pitch : 0}}
}

const parse = (text: string | null) => {try {return text === null ? null : JSON.parse(text)} catch {return null}}
export function read(store: Store, slot: Slot): Entry | null {
 try {
  const text = store.getItem(slotKey(slot))
  // Alter Einzelstand (echofall.grayford.03) zählt als 'auto', solange es den neuen Platz noch nie gab. Er bleibt liegen.
  if (text === null && slot === 'auto') return upgrade(parse(store.getItem(KEYS.save)), 'auto')
  return upgrade(parse(text), slot)
 } catch {return null}
}
export function write(store: Store, slot: Slot, data: Data, at = Date.now()): boolean {
 try {
  const s = data.s
  store.setItem(slotKey(slot), JSON.stringify({v: VERSION, slot, at, time: s.time || 0, goal: s.done ? 'done' : target(s), data}))
  return true
 } catch {return false}
}
// Alle vorhandenen Stände, neuester zuerst
export function list(store: Store): Entry[] {
 return SLOTS.map(k => read(store, k)).filter(Boolean).sort((a, b) => b.at - a.at || b.time - a.time) as Entry[]
}
export const latest = (store: Store) => list(store)[0] || null

// Kontrollpunkte: Fortschritt in der Mission (Ziel wechselt, Fundstück, Ende). Liefert eine Kennung, die sich nur bei echtem Fortschritt ändert.
export const progress = (s) => [target(s), s.done, s.spare, s.note, s.tape, s.bag, s.ammo].map(v => String(v)).join('|')
// Neuer Kontrollpunkt fällig? Nur bei Fortschritt und nie mitten in der Jagd (sonst lädt man direkt in die Verfolgung);
// der Fortschritt bleibt offen und wird geschrieben, sobald der Wächter die Jagd aufgibt.
export const checkpoint = (s, mark: string) => progress(s) !== mark && s.bot?.mode !== 'hunt'
// Neue Geschichte: laufender Stand und Kontrollpunkt werden geleert, die Lager-Stände bleiben (man kann zurück).
// Der alte Einzelstand bleibt unberührt liegen; ein geleerter 'auto'-Platz verdeckt ihn.
export function fresh(store: Store) {
 for (const k of ['auto', 'check'] as Slot[]) try {store.setItem(slotKey(k), 'null')} catch {}
}

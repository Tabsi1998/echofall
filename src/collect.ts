// Sammelstücke, Herausforderungen und Maschinen-Archiv (#65). Reine Logik ohne DOM, Muster für alle Gebiete.
// Jedes Fundstück erzählt etwas (Text unter collect.<k>.text), jede Herausforderung ändert die Spielweise.
// sim.ts nimmt die Orte in `places` auf und setzt beim Aufheben s[k] = true (wie bisher bei Zugprotokoll und Tonband).
// Das Archiv im Menü (client.ts) liest einen Spielstand-übergreifenden Speicher (KEYS.archive), den `record()` füllt.

export type Kind = 'tape' | 'note' | 'drawing' | 'trace'
export const KINDS: Kind[] = ['tape', 'note', 'drawing', 'trace']
// Lage in Metern wie in sim.ts. Zugprotokoll (note) und Band 7 (tape) gab es schon, sie zählen mit.
// inside: nur aus dem Depot heraus aufzuheben (nicht durch die Wand)
export const ITEMS: {k: string, kind: Kind, area: string, at: [number, number], inside?: boolean}[] = [
 {k: 'tape', kind: 'tape', area: 'grayford', at: [-12.5, -6.8]},
 {k: 'tape2', kind: 'tape', area: 'grayford', at: [21, -29]},
 {k: 'note', kind: 'note', area: 'grayford', at: [6.6, 4]},
 {k: 'note2', kind: 'note', area: 'grayford', at: [-15.5, -1]},
 {k: 'drawing1', kind: 'drawing', area: 'grayford', at: [-6.6, -12]},
 {k: 'drawing2', kind: 'drawing', area: 'grayford', at: [-12.5, -49], inside: true},
 {k: 'trace1', kind: 'trace', area: 'grayford', at: [16.5, 12]},
 {k: 'trace2', kind: 'trace', area: 'grayford', at: [11.3, -24]},
 {k: 'trace3', kind: 'trace', area: 'grayford', at: [-6, 28]},
]
export const isItem = (k: string) => ITEMS.some(i => i.k === k)

// Herausforderungen: werden am Ende des Kapitels gewertet. Jede schaltet ein Aussehen frei.
// unseen: der Wächter hat dich nie erfasst (Jagd); spare: du hast ihn nie heruntergefahren; fast: Bestzeit unter `fast` Sekunden.
export const CHALLENGE = {fast: 12 * 60}
export const CHALLENGES: {k: 'unseen' | 'spare' | 'fast', area: string, skin: string}[] = [
 {k: 'unseen', area: 'grayford', skin: 'echo.night'},
 {k: 'spare', area: 'grayford', skin: 'echo.white'},
 {k: 'fast', area: 'grayford', skin: 'gun.blued'},
]
// Aussehen: Farbe des Gehäuses bzw. Schlittens. 'standard' ist immer frei.
export const SKINS: Record<string, {part: 'echo' | 'gun', color: number}> = {
 'echo.standard': {part: 'echo', color: 0x3b4146}, 'echo.night': {part: 'echo', color: 0x0d1418}, 'echo.white': {part: 'echo', color: 0xc9ccc8},
 'gun.standard': {part: 'gun', color: 0x24282c}, 'gun.blued': {part: 'gun', color: 0x1d2a3a},
}

// Maschinen-Archiv: füllt sich durch Scannen. Nach `need` Scans mit Treffer ist der Eintrag ganz offen (Schwachstellen).
export const MACHINES: {k: string, area: string, need: number}[] = [
 {k: 'walker', area: 'grayford', need: 3},
]

export type Archive = {found: Record<string, true>, done: Record<string, true>, best: Record<string, number>, scans: Record<string, number>, skin: {echo: string, gun: string}}
export const empty = (): Archive => ({found: {}, done: {}, best: {}, scans: {}, skin: {echo: 'echo.standard', gun: 'gun.standard'}})
// Kaputte oder alte Einträge dürfen das Menü nicht verhindern
export function clean(a: any): Archive {
 const e = empty(), obj = (v: any) => v && typeof v === 'object' && !Array.isArray(v) ? v : {}
 if (!a || typeof a !== 'object') return e
 for (const k of Object.keys(obj(a.found))) if (isItem(k)) e.found[k] = true
 for (const k of Object.keys(obj(a.done))) if (CHALLENGES.some(c => c.k === k)) e.done[k] = true
 for (const [k, v] of Object.entries(obj(a.best))) if (Number.isFinite(v) && (v as number) > 0) e.best[k] = v as number
 for (const [k, v] of Object.entries(obj(a.scans))) if (MACHINES.some(m => m.k === k) && Number.isFinite(v)) e.scans[k] = Math.max(0, Math.floor(v as number))
 for (const part of ['echo', 'gun'] as const) if (unlocked(e).includes(a.skin?.[part]) && SKINS[a.skin[part]].part === part) e.skin[part] = a.skin[part]
 return e
}
// Ergebnis eines Laufs (Spielstand s) ins Archiv übernehmen. Fundstücke und Scans zählen sofort, Herausforderungen erst am Ende.
export function record(a: Archive, s: any): Archive {
 const out = clean(a)
 for (const i of ITEMS) if (s?.[i.k] === true) out.found[i.k] = true
 for (const m of MACHINES) out.scans[m.k] = Math.max(out.scans[m.k] || 0, Math.floor(s?.scanned?.[m.k] || 0))
 if (s?.done === true) {
  for (const c of results(s)) if (c.ok) out.done[c.k] = true
  if (Number.isFinite(s.time) && s.time > 0) out.best.grayford = Math.min(out.best.grayford || Infinity, s.time)
 }
 return out
}
// Stand der Herausforderungen im laufenden Spiel (ok = bis jetzt geschafft, beim Ende gilt der Wert)
export function results(s: any) {
 return CHALLENGES.map(c => ({k: c.k, ok: c.k === 'unseen' ? !s?.spotted : c.k === 'spare' ? !(s?.downs > 0) : Number.isFinite(s?.time) && s.time <= CHALLENGE.fast}))
}
export const unlocked = (a: Archive) => [...Object.keys(SKINS).filter(k => k.endsWith('.standard')), ...CHALLENGES.filter(c => a.done[c.k]).map(c => c.skin)]
// Fortschritt eines Gebiets in Prozent: Fundstücke, Herausforderungen und Maschinen-Einträge zählen gleich viel je Stück.
// 100 erst, wenn wirklich alles da ist (kein Aufrunden auf 100).
export function percent(a: Archive, area = 'grayford') {
 const items = ITEMS.filter(i => i.area === area), ch = CHALLENGES.filter(c => c.area === area), ms = MACHINES.filter(m => m.area === area)
 const total = items.length + ch.length + ms.reduce((n, m) => n + m.need, 0)
 const got = items.filter(i => a.found[i.k]).length + ch.filter(c => a.done[c.k]).length + ms.reduce((n, m) => n + Math.min(m.need, a.scans[m.k] || 0), 0)
 return got >= total ? 100 : Math.min(99, Math.floor(got / total * 100))
}
// Zählung je Art (für Journal und Archiv): [gefunden, gesamt]
export function count(a: Archive, kind?: Kind, area = 'grayford'): [number, number] {
 const list = ITEMS.filter(i => i.area === area && (!kind || i.kind === kind))
 return [list.filter(i => a.found[i.k]).length, list.length]
}

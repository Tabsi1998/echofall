// Ausrüstung (#60, #61): Aufsätze der Pistole, Werkbank-Rezepte, Implantate. Reine Daten ohne DOM und ohne Spielzustand,
// die Regeln (wer was wann darf) stehen in sim.ts. Texte unter part.*, implant.* in src/text/de.ts.

// Steckplätze der Pistole. '' = Grundausstattung (Mündung frei, Kimme und Korn, 8er-Magazin).
export const SLOTS = ['muzzle', 'sight', 'mag'] as const
export type Slot = typeof SLOTS[number]
// Wirkung je Teil und Stufe (Index = Stufe - 1). loud: Hörweite des Schusses (Faktor), ads/hip: Streuung beim Zielen bzw. aus der Hüfte,
// mag: Magazingröße, kick: Rückstoß in der Hand (nur Darstellung).
export const PARTS: Record<string, {slot: Slot, levels: {loud?: number, ads?: number, hip?: number, mag?: number, kick?: number}[]}> = {
 damper: {slot: 'muzzle', levels: [{loud: .4, kick: .9}, {loud: .25, kick: .85}]},   // Schalldämpfer: Wächter hört den Schuss erst aus der Nähe
 brake: {slot: 'muzzle', levels: [{hip: .8, kick: .6}]},                             // Mündungsbremse: ruhiger aus der Hüfte
 dot: {slot: 'sight', levels: [{ads: .6}, {ads: .45}]},                              // Rotpunkt: genauer über das Visier
 long: {slot: 'mag', levels: [{mag: 12}, {mag: 15}]},                                // Langes Magazin
}
// Werkbank: bauen (Stufe 1) oder verbessern (nächste Stufe). scrap = Material (Fundorte), tech = Maschinenteile (aus Maschinen).
export const RECIPES: Record<string, {scrap: number, tech: number}[]> = {
 damper: [{scrap: 3, tech: 1}, {scrap: 2, tech: 2}],
 brake: [{scrap: 2, tech: 0}],
 dot: [{scrap: 2, tech: 1}, {scrap: 2, tech: 2}],
 long: [{scrap: 4, tech: 0}, {scrap: 3, tech: 1}],
}
// Implantate gegen Maschinenkerne (im Lager, in Grayford an der Werkbank im Depot)
export const IMPLANTS: Record<string, {cores: number}> = {
 stride: {cores: 1}, // leiser Schritt: der Wächter hört einen nur auf die halbe Weite
 cell: {cores: 1},   // Akku lädt anderthalbmal so schnell
 lens: {cores: 2},   // Scan zeigt die Maschine länger
}
export const IMPLANT = {hear: .5, charge: 1.5, show: 1.5}
// Dauer des Umbaus an der Waffe (Sekunden je Teil), in der Zeit kann man nicht schießen
export const TINKER = {swap: 1.1}
// Fundorte für Material: von Hand gesetzt, je Ort einmal. Wert = Anzahl Material.
export const SCRAP: Record<string, number> = {locker: 3, crate: 4, toolbox: 3, wreck: 2}

// Was ein Teil in seiner Stufe bewirkt; ohne Teil leere Wirkung
export function effect(kit: Record<string, string> | undefined, parts: Record<string, number> | undefined) {
 const out = {loud: 1, ads: 1, hip: 1, mag: 0, kick: 1}
 for (const slot of SLOTS) {
  const k = kit?.[slot], lv = k ? parts?.[k] || 0 : 0
  const e = k && lv ? PARTS[k]?.levels[Math.min(lv, PARTS[k].levels.length) - 1] : null
  if (!e) continue
  if (e.loud) out.loud *= e.loud
  if (e.ads) out.ads *= e.ads
  if (e.hip) out.hip *= e.hip
  if (e.mag) out.mag = e.mag
  if (e.kick) out.kick *= e.kick
 }
 return out
}
// Nächstes Rezept für ein Teil (Bauen oder Verbessern) oder null, wenn ausgebaut
export const recipe = (k: string, have = 0) => RECIPES[k]?.[have] || null
// Teile, die man für einen Steckplatz hat, in fester Reihenfolge; '' = Grundausstattung
export const options = (slot: Slot, parts: Record<string, number> | undefined) => ['', ...Object.keys(PARTS).filter(k => PARTS[k].slot === slot && (parts?.[k] || 0) > 0)]

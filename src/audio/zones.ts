// Wo steht der Hörer? Reine Geometrie nach dem Grundriss in sim.ts/station.ts, in Node testbar.
export type Zone = 'open' | 'roof' | 'inside'
const within = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => x > x0 && x < x1 && z > z0 && z < z1
export function zone(x: number, z: number): Zone {
 // Wartungsraum im Bahnhofsgebäude (z -8…2, der Rest des Gebäudes ist nicht begehbar), Depot 07, Stellwerk
 if (within(x, z, -17, -9, -8, 2) || within(x, z, -16, -4.6, -52, -40) || within(x, z, 17, 22, -30, -24)) return 'inside'
 // Bahnsteigdach: Mitte x -5.9, Breite 6.75, Mitte z -3.5, Länge 59
 if (within(x, z, -9.3, -2.5, -33, 26)) return 'roof'
 return 'open'
}
// Pegel der Dauerschleifen je Zone (0..1)
export const LEVELS: Record<Zone, {open: number, roof: number, inside: number, wind: number, wire: number, far: number}> = {
 open: {open: 1, roof: 0, inside: 0, wind: .8, wire: .55, far: 1},      // far: Donner, Glocke, alles Ferne
 roof: {open: .4, roof: .85, inside: 0, wind: .5, wire: .15, far: .8},  // Trommeln auf dem Blech, Regen draußen leiser
 inside: {open: .06, roof: .2, inside: .9, wind: .12, wire: 0, far: .4},
}

// Untergrund unter den Füßen (#26). Pflaster/Asphalt und Beton klingen als 'stone', das Gleisfeld als Schotter,
// die Schienen und die Stahlplatte im Depot als Metall, der Wartungsraum als Holz. In einer Pfütze auf Pflaster oder Asphalt platscht es.
export type Ground = 'stone' | 'gravel' | 'wood' | 'metal' | 'water'
export const GROUNDS: Ground[] = ['stone', 'gravel', 'wood', 'metal', 'water']
const RAILS = [0, 4.5, 9], GAUGE = .7525, RAIL = .1 // Lage wie in station.ts, Schienenkopf plus etwas Schuhsohle
export function ground(x: number, z: number): Ground {
 const where = zone(x, z)
 if (where === 'inside') {
  if (within(x, z, -11.2, -8.8, -51.5, -40.5)) return 'metal' // Stahlplatte über dem Gleisrest im Depot
  return within(x, z, -17, -9, -8, 2) ? 'wood' : 'stone'      // Depot und Stellwerk: Betonboden
 }
 if (x > -3 && x < 14) return RAILS.some(r => Math.abs(Math.abs(x - r) - GAUGE) < RAIL) ? 'metal' : 'gravel'
 if (x >= 14) return 'gravel' // Bahndamm
 // Pflaster (Bahnsteig, Pfützenanteil .5) und Asphalt im Westhof (.55): Pfützen wie im Bild (materials.ts, wet())
 return puddle(x, z) > 1 - (x < -9 ? .55 : .5) + PUDDLE.deep ? 'water' : 'stone'
}
// Pfützenmaske aus materials.ts (puddleTexture, Maßstab .09 je Meter), hier ohne Grafik nachgerechnet.
// deep: Das Pflaster glänzt fast überall nass, platschen soll es nur in der Mitte der großen Pfützen (rund jeder siebte Schritt).
export const PUDDLE = {scale: .09, deep: .22}
export function puddle(x: number, z: number) {
 const n = 256, fx = x * PUDDLE.scale, fz = z * PUDDLE.scale
 const X = (fx - Math.floor(fx)) * n - .5, Y = (fz - Math.floor(fz)) * n - .5 // Texelmitte wie beim linearen Filter
 const rnd = (a: number, b: number) => {const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s)}
 const smooth = (f: number) => {
  const u0 = X * f / n, v0 = Y * f / n, xi = Math.floor(u0), yi = Math.floor(v0), xf = u0 - xi, yf = v0 - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = (a: number, b: number) => rnd((a % f + f) % f, (b % f + f) % f)
  return (w(xi, yi) * (1 - u) + w(xi + 1, yi) * u) * (1 - v) + (w(xi, yi + 1) * (1 - u) + w(xi + 1, yi + 1) * u) * v
 }
 return smooth(4) * .55 + smooth(9) * .3 + smooth(23) * .15
}
// Lautstärke des eigenen Schritts (#26) je Haltung und Untergrund: geduckt leise, rennend laut, Metall hallt nach und braucht weniger.
// Die Hörweite des Wächters folgt derselben Haltung (STANCE in sim.ts: geduckt 3 m, gehend 6 m, rennend 9 m).
export const STEP_GAIN = {duck: .6, walk: 1.7, run: 2.4}
export const GROUND_GAIN: Record<Ground, number> = {stone: 1, gravel: 1, wood: 1, metal: .8, water: .9}
// Hörweite der Maschinen je Untergrund (#26): Metall klingt im Ohr des Spielers gedämpfter (Probe ist laut gemischt), trägt aber weiter; Platschen auch
export const GROUND_LOUD: Record<Ground, number> = {stone: 1, gravel: 1, wood: 1, metal: 1.4, water: 1.3}
export function stepGain(g: Ground, run: boolean, quiet = false) {return (quiet ? STEP_GAIN.duck : run ? STEP_GAIN.run : STEP_GAIN.walk) * GROUND_GAIN[g]}
// Dachkante des Bahnsteigs zum Gleis hin: dort tropft es. Abstand in Metern, Infinity außerhalb der Dachlänge.
export const EDGE = {x: -2.5, z0: -33, z1: 26}
export const edgeDistance = (x: number, z: number) => z < EDGE.z0 || z > EDGE.z1 ? Infinity : Math.abs(x - EDGE.x)

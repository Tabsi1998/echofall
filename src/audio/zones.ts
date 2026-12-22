// Wo steht der Hörer? Reine Geometrie nach dem Grundriss in sim.ts/station.ts, in Node testbar.
import {COACH} from '../sim.ts'
export type Zone = 'open' | 'roof' | 'inside'
const within = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => x > x0 && x < x1 && z > z0 && z < z1
export function zone(x: number, z: number): Zone {
 // Wartungsraum im Bahnhofsgebäude (z -8…2, der Rest des Gebäudes ist nicht begehbar), Depot 07, Stellwerk, begehbarer Wagen
 if (within(x, z, COACH.x - COACH.w / 2, COACH.x + COACH.w / 2, COACH.z0, COACH.z1) || within(x, z, -17, -9, -8, 2) || within(x, z, -16, -4.6, -52, -40) || within(x, z, 17, 22, -30, -24)) return 'inside'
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

// Untergrund unter den Füßen: Bahnsteig (Pflaster), Gleisfeld (Schotter), Innenräume (Holzboden)
export type Ground = 'stone' | 'gravel' | 'wood'
export const ground = (x: number, z: number): Ground => ({roof: 'stone', open: 'gravel', inside: 'wood'} as const)[zone(x, z)]
// Dachkante des Bahnsteigs zum Gleis hin: dort tropft es. Abstand in Metern, Infinity außerhalb der Dachlänge.
export const EDGE = {x: -2.5, z0: -33, z1: 26}
export const edgeDistance = (x: number, z: number) => z < EDGE.z0 || z > EDGE.z1 ? Infinity : Math.abs(x - EDGE.x)

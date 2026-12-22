// Bewegungskurven der Ego-Arme (#24), ohne Three.js und damit in Node testbar.
// Jede Kurve liefert Versatz (x rechts, y oben, z zur Kamera, in m) und Drehung (rx, ry, rz in rad) für den Halter.
// Alle starten und enden bei null, damit sich Animationen ohne Sprung überlagern.
export type Pose = {x: number, y: number, z: number, rx: number, ry: number, rz: number}
export const zero = (): Pose => ({x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0})
const ease = (v: number) => {v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v)}
// Dauer der Animationen in s
export const ANIM = {pulse: .5, scan: 1.1, swap: .32}
export function add(a: Pose, b: Pose, k = 1): Pose {return {x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k, rx: a.rx + b.rx * k, ry: a.ry + b.ry * k, rz: a.rz + b.rz * k}}
// Atmen: langsames Heben und Senken (etwa 15 Atemzüge je Minute), nach dem Rennen tiefer und schneller
export function breath(t: number, puff = 0): Pose {
 const f = .25 + puff * .2, a = 1 + puff * 1.8, s = Math.sin(t * Math.PI * 2 * f), c = Math.sin(t * Math.PI * 2 * f * .5 + 1.3)
 return {x: c * .0006 * a, y: s * .0016 * a, z: -s * .0006 * a, rx: s * .006 * a, ry: c * .003, rz: c * .002 * a}
}
// Laufen: Achterbahn der Hand im Schritt, beim Rennen tiefer und nach innen gekippt. phase in rad, k = 0 (steht) … 1 (geht) … 2 (rennt)
export function walk(phase: number, k: number): Pose {
 const amp = k <= 1 ? k * .006 : .006 + (k - 1) * .008, run = Math.max(0, k - 1)
 const h = Math.sin(phase * .5), v = Math.abs(Math.cos(phase * .5))
 return {x: h * amp, y: v * amp * .8 - amp * .4 - run * .02, z: run * .012, rx: v * amp * 1.5 + run * .1, ry: h * amp * 1.2, rz: h * amp * 2 + run * .14}
}
// Impuls: Gerät stößt kurz nach vorn, das Handgelenk dreht ein, dann federt es zurück. u = 0 … 1 über ANIM.pulse
export function pulse(u: number): Pose {
 if (u <= 0 || u >= 1) return zero()
 const push = u < .18 ? ease(u / .18) : 1 - ease((u - .18) / .82), kick = Math.sin(Math.min(1, u / .5) * Math.PI)
 return {x: -push * .012, y: push * .016 + kick * .004, z: -push * .05, rx: push * .22 + kick * .06, ry: push * .08, rz: -push * .1}
}
// Scan: Gerät hebt sich, schwenkt von links nach rechts durch den Raum und senkt sich wieder. u = 0 … 1 über ANIM.scan
export function scan(u: number): Pose {
 if (u <= 0 || u >= 1) return zero()
 const lift = Math.sin(u * Math.PI), sweep = Math.sin((u - .5) * Math.PI) * lift
 return {x: -lift * .03 - sweep * .012, y: lift * .035, z: -lift * .03, rx: lift * .35, ry: -sweep * .32, rz: sweep * .05}
}
// Wegstecken und Ziehen. swap = 0 (Gerät) … 1 (Pistole); die erste Hälfte steckt das Gerät weg (nach rechts unten, Display
// dreht zum Körper), die zweite zieht die Pistole (kommt von unten, Mündung erst nach oben, richtet sich dann aus).
export function holster(swap: number): Pose {
 if (swap <= 0 || swap >= 1) return zero()
 if (swap < .5) {
  const a = ease(swap * 2)
  return {x: a * .06, y: -a * .22, z: a * .04, rx: -a * .5, ry: -a * .35, rz: -a * .6}
 }
 const b = ease((1 - swap) * 2)
 return {x: b * .03, y: -b * .24, z: b * .03, rx: b * .7, ry: b * .15, rz: b * .25}
}

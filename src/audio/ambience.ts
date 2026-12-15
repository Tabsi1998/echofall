// Klangkulisse Grayford: Regen in Schichten je nach Standort, Wind, Donner, ferne Glocke.
import * as audio from './engine'
import {zone, LEVELS, Zone, ground, edgeDistance} from './zones'

const A = 'assets/audio/'
const ONE: Record<string, string[]> = {
 'thunder': ['thunder_1', 'thunder_2', 'thunder_3'],
 'bell.far': ['amb_bell_far'],
 'walker.step': ['walker_step_1', 'walker_step_2', 'walker_step_3', 'walker_step_4'],
 'walker.servo': ['walker_servo'],
 'player.step.stone': ['step_stone_1', 'step_stone_2', 'step_stone_3'], 'player.step.gravel': ['step_gravel_1', 'step_gravel_2', 'step_gravel_3'],
 'player.step.wood': ['step_wood_1', 'step_wood_2', 'step_wood_3'], 'drip': ['drip_1', 'drip_2', 'drip_3', 'drip_4'],
 'echo.pulse': ['echo_pulse'], 'echo.scan': ['echo_scan'], 'echo.ping': ['echo_ping'], 'echo.mode': ['echo_mode'], 'ui.radio': ['ui_radio'], 'world.gate': ['world_gate'], 'player.hit': ['player_hit'],
 // Live-Interaktionen (tools/audio/build_interact.py): Halten, Zelle, Schaltwarte, Mast, Fundstück
 'int.hold': ['int_hold'], 'int.latch': ['int_latch'], 'int.switch': ['int_switch'], 'int.transmit': ['int_transmit'], 'int.pickup': ['int_pickup'],
 'walker.shot': ['walker_shot_1', 'walker_shot_2', 'walker_shot_3'], 'walker.charge': ['walker_charge'],
 // Pistole und Treffer am Wächter (tools/audio/build_gun.py)
 'gun.shot': ['gun_shot_1', 'gun_shot_2', 'gun_shot_3'], 'gun.empty': ['gun_empty'], 'gun.reload': ['gun_reload'], 'gun.draw': ['gun_draw'],
 'bot.plate': ['bot_plate_1', 'bot_plate_2'], 'bot.weak': ['bot_weak_1', 'bot_weak_2'], 'bot.down': ['bot_down'], 'bot.boot': ['bot_boot'],
 'bullet.cover': ['bullet_impact_1', 'bullet_impact_2', 'bullet_impact_3'], 'bullet.ground': ['bullet_ground_1', 'bullet_ground_2'], 'bullet.pass': ['bullet_pass_1', 'bullet_pass_2'],
}
const LOOPS = {open: 'amb_rain_open', roof: 'amb_rain_roof', inside: 'amb_rain_inside', wind: 'amb_wind', wire: 'amb_wire'} as const
type Layer = keyof typeof LOOPS
let layers: Partial<Record<Layer, NonNullable<ReturnType<typeof audio.loop>>>> = {}
let ready: Promise<void> | null = null, here: Zone | '' = '', bellIn = 150, dripIn = 0, off = false
// Grundpegel der Schleifen: Regen liegt bei den Standardreglern um -29 dBFS, darüber bleibt Platz für Donner und Schritte
const BED = 1.8
const between = (a: number, b: number) => a + Math.random() * (b - a)

// Nach audio.start() aufrufen. Lädt alles einmal und startet die Schleifen stumm; update() blendet sie ein.
// Fehlt danach etwas (Netzfehler), versucht der nächste Aufruf es erneut.
export function init() {
 return ready ||= (async () => {
  await Promise.allSettled([
   ...Object.entries(ONE).map(([name, files]) => audio.load(name, files.map(f => A + f + '.ogg'))),
   ...Object.values(LOOPS).map(f => audio.load(f, A + f + '.ogg')),
  ])
  for (const k of Object.keys(LOOPS) as Layer[]) {
   if (off) return
   if (layers[k]) continue
   const l = audio.loop(LOOPS[k], {bus: 'ambience', gain: 0, fade: .1, cross: 2})
   if (l) layers[k] = l
  }
  here = ''
  const all = [...Object.keys(ONE), ...Object.values(LOOPS)]
  if (!all.every(audio.dev.has)) ready = null
 })()
}
// Jeden Frame mit der Position des Spielers. Zonenwechsel blendet in knapp einer Sekunde um.
export function update(dt: number, x: number, z: number) {
 if (off) return
 const now = zone(x, z), L = LEVELS[now]
 if (now !== here) {
  here = now
  for (const k of Object.keys(layers) as Layer[]) layers[k]!.gain(L[k] * BED, .9)
 }
 if ((bellIn -= dt) <= 0) {
  bellIn = between(240, 420)
  audio.play('bell.far', {bus: 'ambience', gain: .5 * L.far, vary: 0})
 }
 // Tropfen von der Dachkante: nur aus der Nähe (bis 5 m), unregelmäßig, je näher desto lauter
 const d = edgeDistance(x, z)
 if (d < 5 && (dripIn -= dt) <= 0) {
  dripIn = between(.18, .8)
  audio.play('drip', {bus: 'ambience', gain: 1.3 * (1 - d / 5) ** 1.5, vary: .18})
 }
}
// Eigener Schritt: Klang je Untergrund, im Laufen lauter
export function playerStep(x: number, z: number, run: boolean, quiet = false) {
 if (off) return
 audio.play('player.step.' + ground(x, z), {gain: quiet ? .6 : run ? 2.4 : 1.7, vary: .1}) // Spitze um -18 dBFS bei Standardreglern, klar über dem Regen
}
// Donner zum Wetterleuchten: je stärker der Blitz, desto näher und lauter
export function thunder(strength: number) {
 if (off || !here) return
 audio.play('thunder', {bus: 'ambience', gain: (.35 + .65 * strength) * LEVELS[here].far, vary: .08, delay: 3.2 - strength * 2.4})
}
// Schritt des Wächters in d Metern Entfernung: Aufprall, aus der Nähe zusätzlich der Antrieb
export function walkerStep(d: number) {
 if (off) return
 const g = Math.max(0, 1 - d / 55) ** 2 * (here === 'inside' ? .5 : 1)
 if (g > .003) audio.play('walker.step', {gain: g, vary: .07})
 if (d < 22) audio.play('walker.servo', {gain: .5 * (1 - d / 22), vary: .1, delay: .12})
}
// Kampf des Wächters (Ereignis aus der Darstellung, d in m). Schall kommt mit 343 m/s an; drinnen dumpfer.
export function fight(kind: string, d: number) {
 if (off) return
 const delay = d / 343, room = here === 'inside' ? .55 : 1, near = (r: number) => Math.max(0, 1 - d / r)
 if (kind === 'charge') audio.play('walker.charge', {gain: (.2 + .8 * near(35)) * room, vary: 0, delay})
 else if (kind === 'shot') audio.play('walker.shot', {gain: (.25 + .75 * near(80)) * room, vary: .06, delay})
 else if (kind === 'cover' || kind === 'ground') {const g = near(28) ** 1.5 * room; if (g > .01) audio.play('bullet.' + kind, {gain: 1.4 * g, vary: .12, delay})}
 else if (kind === 'pass') audio.play('bullet.pass', {gain: 1 - .6 * Math.min(1, d / 3.5), vary: .1})
 else if (kind === 'gun') audio.play('gun.shot', {gain: (.2 + .7 * near(70)) * room, vary: .06, delay})
 else if (kind === 'plate' || kind === 'weak') {const g = near(60) ** 1.2 * room; if (g > .01) audio.play('bot.' + kind, {gain: 1.5 * g, vary: .1, delay})}
 else if (kind === 'down' || kind === 'boot') audio.play('bot.' + kind, {gain: (.25 + .75 * near(60)) * room, vary: 0, delay})
}
// Kulisse und Wächter-Schritte abschalten, bis die Seite neu geladen wird. Für Messungen der Engine, die Stille brauchen.
export function stop() {
 off = true
 for (const l of Object.values(layers)) l.stop(.05)
 layers = {}
}
export const dev = {get zone() {return here}, layers: () => Object.keys(layers)}

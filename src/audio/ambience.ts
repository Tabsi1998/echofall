// Klangkulisse Grayford: Regen in Schichten je nach Standort, Wind, Donner, ferne Glocke.
import * as audio from './engine'
import {zone, LEVELS, Zone, Ground, ground, edgeDistance, stepGain} from './zones'

const A = 'assets/audio/'
const ONE: Record<string, string[]> = {
 'thunder': ['thunder_1', 'thunder_2', 'thunder_3'],
 'bell.far': ['amb_bell_far'],
 'walker.step': ['walker_step_1', 'walker_step_2', 'walker_step_3', 'walker_step_4'],
 'walker.servo': ['walker_servo'],
 'player.step.stone': ['step_stone_1', 'step_stone_2', 'step_stone_3'], 'player.step.gravel': ['step_gravel_1', 'step_gravel_2', 'step_gravel_3'],
 'player.step.wood': ['step_wood_1', 'step_wood_2', 'step_wood_3'],
 'player.step.metal': ['step_metal_1', 'step_metal_2', 'step_metal_3'], 'player.step.water': ['step_water_1', 'step_water_2', 'step_water_3'], 'drip': ['drip_1', 'drip_2', 'drip_3', 'drip_4'],
 'echo.pulse': ['echo_pulse'], 'echo.scan': ['echo_scan'], 'echo.ping': ['echo_ping'], 'echo.mode': ['echo_mode'], 'ui.radio': ['ui_radio'], 'world.gate': ['world_gate'], 'player.hit': ['player_hit'],
 // Live-Interaktionen (tools/audio/build_interact.py): Halten, Zelle, Schaltwarte, Mast, Fundstück
 'int.hold': ['int_hold'], 'int.latch': ['int_latch'], 'int.switch': ['int_switch'], 'int.transmit': ['int_transmit'], 'int.pickup': ['int_pickup'],
 'walker.shot': ['walker_shot_1', 'walker_shot_2', 'walker_shot_3'], 'walker.charge': ['walker_charge'],
 // Pistole und Treffer am Wächter (tools/audio/build_gun.py)
 'gun.shot': ['gun_shot_1', 'gun_shot_2', 'gun_shot_3'], 'gun.empty': ['gun_empty'], 'gun.reload': ['gun_reload'], 'gun.draw': ['gun_draw'],
 'bot.plate': ['bot_plate_1', 'bot_plate_2'], 'bot.weak': ['bot_weak_1', 'bot_weak_2'], 'bot.down': ['bot_down'], 'bot.boot': ['bot_boot'],
 // Spieler (#26), Schuss-Nachhall und Hülsen (#19), Wächter-Zustände (#15): tools/audio/build_foley.py
 'player.cloth': ['cloth_1', 'cloth_2', 'cloth_3'], 'player.land': ['land_1', 'land_2'], 'gun.shell': ['shell_1', 'shell_2', 'shell_3'],
 'gun.tail.open': ['gun_tail_open'], 'gun.tail.roof': ['gun_tail_roof'], 'gun.tail.inside': ['gun_tail_inside'],
 // Mechanik aus der Nähe und Schuss mit Dämpfer (#19), Metall und Wasser unter den Füßen (#26): tools/audio/build_layers.py
 'gun.mech': ['gun_mech_1', 'gun_mech_2'], 'gun.suppressed': ['gun_suppressed_1', 'gun_suppressed_2'],
 'walker.hydraulic': ['walker_hydraulic_1', 'walker_hydraulic_2'], 'bot.alert': ['bot_alert'], 'bot.search': ['bot_search'], 'bot.calm': ['bot_calm'],
 'bullet.cover': ['bullet_impact_1', 'bullet_impact_2', 'bullet_impact_3'], 'bullet.ground': ['bullet_ground_1', 'bullet_ground_2'], 'bullet.pass': ['bullet_pass_1', 'bullet_pass_2'],
}
const LOOPS = {open: 'amb_rain_open', roof: 'amb_rain_roof', inside: 'amb_rain_inside', wind: 'amb_wind', wire: 'amb_wire'} as const
// Schleifen, die nicht an der Zone hängen: eigener Atem (nach dem Rennen), Summen des Wächters (nach Entfernung)
const OWN = {breath: 'player_breath', hum: 'walker_hum'} as const
type Layer = keyof typeof LOOPS
let layers: Partial<Record<Layer, NonNullable<ReturnType<typeof audio.loop>>>> = {}
let own: Partial<Record<keyof typeof OWN, NonNullable<ReturnType<typeof audio.loop>>>> = {}, effort = 0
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
   ...[...Object.values(LOOPS), ...Object.values(OWN)].map(f => audio.load(f, A + f + '.ogg')),
  ])
  for (const k of Object.keys(LOOPS) as Layer[]) {
   if (off) return
   if (layers[k]) continue
   const l = audio.loop(LOOPS[k], {bus: 'ambience', gain: 0, fade: .1, cross: 2})
   if (l) layers[k] = l
  }
  for (const k of Object.keys(OWN) as (keyof typeof OWN)[]) {
   if (off) return
   if (own[k]) continue
   const l = audio.loop(OWN[k], {bus: 'sfx', gain: 0, fade: .1})
   if (l) own[k] = l
  }
  here = ''
  const all = [...Object.keys(ONE), ...Object.values(LOOPS), ...Object.values(OWN)]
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
// Eigener Schritt (#26): Klang je Untergrund, im Laufen lauter, geduckt leise. Metall und Wasser sind als Probe schon laut, darum im Pegel etwas zurückgenommen; für die Maschinen tragen sie weiter (GROUND_LOUD in zones.ts).
// Pegel je Haltung und Untergrund: stepGain in zones.ts
export function playerStep(x: number, z: number, run: boolean, quiet = false) {
 if (off) return
 const g = ground(x, z)
 audio.play('player.step.' + g, {gain: stepGain(g, run, quiet), vary: .1}) // Spitze um -18 dBFS bei Standardreglern, klar über dem Regen
}
// Anstrengung: steigt beim Rennen (voll nach 5 s), klingt in 8 s ab. Ab einem Viertel hört man den eigenen Atem.
export function exert(dt: number, running: boolean) {
 effort = Math.max(0, Math.min(1, effort + (running ? dt / 5 : -dt / 8)))
 if (!off) own.breath?.gain(Math.max(0, effort - .25) * 1.5, .4)
 return effort
}
// Pause, Menü, Spielende, getrennte Verbindung: Atem und Summen verstummen sofort, die Anstrengung ist vergessen
export function quiet() {
 effort = 0
 for (const l of Object.values(own)) l.gain(0, .15)
}
// Kleidung raschelt bei Haltungswechsel und beim Loslaufen
export function cloth(strength = 1) {
 if (!off) audio.play('player.cloth', {gain: .9 * strength, vary: .15})
}
// Landen: v = Fallgeschwindigkeit in m/s; ein Sprung auf der Stelle landet mit rund 4, der Fall vom Bahnsteig mit rund 3,8
export function land(x: number, z: number, v: number) {
 if (off) return
 const k = Math.max(.35, Math.min(1.3, v / 4))
 audio.play('player.land', {gain: 1.5 * k, vary: .08}); audio.play('player.step.' + ground(x, z), {gain: 1.6 * k, vary: .1, delay: .03})
}
// Eigener Schuss in Schichten (#19): Mündungsknall, Mechanik aus der Nähe, Nachhall je Umgebung, Hülse auf dem Untergrund.
// Mit Dämpfer ersetzt ein dumpfer Stoß den Knall, die Mechanik tritt hervor und der Nachhall bleibt fast weg.
export function gunShot(x: number, z: number, suppressed = false) {
 if (off) return
 if (suppressed) audio.play('gun.suppressed', {gain: .9, vary: .05})
 else audio.play('gun.shot', {vary: .05})
 audio.play('gun.mech', {gain: suppressed ? 1.1 : .7, vary: .06, delay: .012})
 shotTail(true, 0, x, z, suppressed ? .18 : 1)
}
// Schuss-Nachhall je Umgebung des Hörers (#19): draußen spät von den Bergen, unter dem Dach hart und kurz, im Raum dicht.
// own: der eigene Schuss, dann fällt auch die Hülse auf den Boden unter den Füßen.
export function shotTail(own_: boolean, d = 0, x = 0, z = 0, k = 1) {
 if (off || !here) return
 const g = (own_ ? 1 : Math.max(0, 1 - d / 90)) * k
 if (g > .02) audio.play('gun.tail.' + here, {gain: (here === 'open' ? 1.5 : 1.25) * g, vary: .04, delay: d / 343})
 if (own_) audio.play('gun.shell', {gain: SHELL[ground(x, z)], vary: .12, delay: .38 + Math.random() * .12})
}
// Hülse: auf Stahl hell, im Schotter fast weg, in der Pfütze nur ein kurzes Zischen
const SHELL: Record<Ground, number> = {stone: 1.1, wood: .9, gravel: .45, metal: 1.3, water: .25}
// Summen von Scheinwerfer und Aggregat: hörbar bis 26 m, in der Jagd lauter, heruntergefahren still
export function walkerHum(d: number, mode: string) {
 if (off) return
 own.hum?.gain(mode === 'down' ? 0 : Math.max(0, 1 - d / 26) ** 2 * (mode === 'hunt' ? .7 : .45) * (here === 'inside' ? .5 : 1), .3)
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
 if (d < 30) audio.play('walker.hydraulic', {gain: .55 * (1 - d / 30) ** 1.5 * (here === 'inside' ? .5 : 1), vary: .12, delay: .2}) // Bein entlastet nach dem Aufsetzen
}
// Kampf des Wächters (Ereignis aus der Darstellung, d in m). Schall kommt mit 343 m/s an; drinnen dumpfer.
export function fight(kind: string, d: number) {
 if (off) return
 const delay = d / 343, room = here === 'inside' ? .55 : 1, near = (r: number) => Math.max(0, 1 - d / r)
 if (kind === 'charge') audio.play('walker.charge', {gain: (.2 + .8 * near(35)) * room, vary: 0, delay})
 else if (kind === 'shot') audio.play('walker.shot', {gain: (.25 + .75 * near(80)) * room, vary: .06, delay})
 else if (kind === 'cover' || kind === 'ground') {const g = near(28) ** 1.5 * room; if (g > .01) audio.play('bullet.' + kind, {gain: 1.4 * g, vary: .12, delay})}
 else if (kind === 'pass') audio.play('bullet.pass', {gain: 1 - .6 * Math.min(1, d / 3.5), vary: .1})
 else if (kind === 'gun') {audio.play('gun.shot', {gain: (.2 + .7 * near(70)) * room, vary: .06, delay}); shotTail(false, d)}
 // Zustand des Wächters (#15): Ziel erfasst, sucht, gibt auf
 else if (kind === 'alert' || kind === 'search' || kind === 'calm') {const g = near(kind === 'alert' ? 70 : 45) * room; if (g > .01) audio.play('bot.' + kind, {gain: (kind === 'alert' ? 1.1 : .8) * g, vary: 0, delay})}
 else if (kind === 'plate' || kind === 'weak') {const g = near(60) ** 1.2 * room; if (g > .01) audio.play('bot.' + kind, {gain: 1.5 * g, vary: .1, delay})}
 else if (kind === 'down' || kind === 'boot') audio.play('bot.' + kind, {gain: (.25 + .75 * near(60)) * room, vary: 0, delay})
}
// Kulisse und Wächter-Schritte abschalten, bis die Seite neu geladen wird. Für Messungen der Engine, die Stille brauchen.
export function stop() {
 off = true
 for (const l of [...Object.values(layers), ...Object.values(own)]) l.stop(.05)
 layers = {}; own = {}
}
export const dev = {get zone() {return here}, layers: () => Object.keys(layers), own: () => Object.keys(own), get effort() {return effort}}

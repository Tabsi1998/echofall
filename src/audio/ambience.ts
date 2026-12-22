// Klangkulisse Grayford: Regen in Schichten je nach Standort, Wind, Donner, ferne Glocke.
import * as audio from './engine'
import {zone, LEVELS, Zone, ground, edgeDistance} from './zones'
import {room, Room, air, occlusion, echo, botGround, BotState, STATE, BOT_RANGE} from './space'

const A = 'assets/audio/'
const ONE: Record<string, string[]> = {
 'thunder': ['thunder_1', 'thunder_2', 'thunder_3'],
 'bell.far': ['amb_bell_far'],
 'walker.step': ['walker_step_1', 'walker_step_2', 'walker_step_3', 'walker_step_4'],
 // Untergrund unter dem Fuß des Wächters (#15, tools/audio/build_walker_sfx.py): knirschender Schotter, harter Beton, klingende Schiene
 'walker.step.gravel': ['walker_step_gravel_1', 'walker_step_gravel_2', 'walker_step_gravel_3'],
 'walker.step.stone': ['walker_step_stone_1', 'walker_step_stone_2', 'walker_step_stone_3'],
 'walker.step.rail': ['walker_step_rail_1', 'walker_step_rail_2', 'walker_step_rail_3'],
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
 // Spieler (#26), Schuss-Nachhall und Hülsen (#19), Wächter-Zustände (#15): tools/audio/build_foley.py
 'player.cloth': ['cloth_1', 'cloth_2', 'cloth_3'], 'player.land': ['land_1', 'land_2'], 'gun.shell': ['shell_1', 'shell_2', 'shell_3'],
 'gun.tail.open': ['gun_tail_open'], 'gun.tail.roof': ['gun_tail_roof'], 'gun.tail.inside': ['gun_tail_inside'],
 'walker.hydraulic': ['walker_hydraulic_1', 'walker_hydraulic_2'], 'bot.alert': ['bot_alert'], 'bot.search': ['bot_search'], 'bot.calm': ['bot_calm'],
 'bullet.cover': ['bullet_impact_1', 'bullet_impact_2', 'bullet_impact_3'], 'bullet.ground': ['bullet_ground_1', 'bullet_ground_2'], 'bullet.pass': ['bullet_pass_1', 'bullet_pass_2'],
}
const LOOPS = {open: 'amb_rain_open', roof: 'amb_rain_roof', inside: 'amb_rain_inside', wind: 'amb_wind', wire: 'amb_wire'} as const
// Schleifen, die nicht an der Zone hängen: eigener Atem (nach dem Rennen), Summen des Wächters (nach Entfernung)
const OWN = {breath: 'player_breath'} as const
// Schleifen am Wächter (#15, #40): kommen aus seiner Richtung, Wände dämpfen sie. Servo folgt der Gelenkbewegung, layer dem Zustand.
const BOT = {hum: 'walker_hum', servo: 'walker_servo_loop', walker_lock: 'walker_lock', walker_strain: 'walker_strain', walker_seek: 'walker_seek', walker_frozen: 'walker_frozen'} as const
type Layer = keyof typeof LOOPS
let layers: Partial<Record<Layer, NonNullable<ReturnType<typeof audio.loop>>>> = {}
let own: Partial<Record<keyof typeof OWN, NonNullable<ReturnType<typeof audio.loop>>>> = {}, effort = 0
let bot: Partial<Record<keyof typeof BOT, NonNullable<ReturnType<typeof audio.loop>>>> = {}, botIs: BotState | '' = ''
// Hörer (#40): Ort, Raum und ob das Depottor offen ist (offene Türen lassen den Klang durch)
const ear = {x: 0, y: 1.6, z: 0, room: 'open' as Room, open: true}
type P = {x: number, y: number, z: number}
// Quelle im Raum: Pegel nach Verdeckung, Tiefpass aus Luft und Wänden, Hall-Anteil (draußen wenig, drinnen mehr)
function place(at: P, hrtf = true) {
 const d = Math.hypot(at.x - ear.x, at.z - ear.z), o = occlusion(ear.x, ear.z, at.x, at.z, ear.open)
 return {d, k: o.gain, opt: {at, hrtf, cutoff: Math.min(air(d), o.cutoff), send: .35 + .35 * Math.min(1, d / 25)}}
}
// Echo von den Bergen für laute Quellen: gleicher Klang, später, dumpf, von der Gegenseite
function mountains(name: string, at: P, d: number, g: number, loud = 1) {
 const e = echo(d, ear.room, loud)
 if (!e) return
 const back = {x: ear.x - (at.x - ear.x) * 4, y: ear.y + 6, z: ear.z - (at.z - ear.z) * 4}
 audio.play(name, {gain: g * e.gain, vary: .05, delay: d / 343 + e.delay, at: back, cutoff: e.cutoff, send: .6})
}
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
   ...[...Object.values(LOOPS), ...Object.values(OWN), ...Object.values(BOT)].map(f => audio.load(f, A + f + '.ogg')),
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
  for (const k of Object.keys(BOT) as (keyof typeof BOT)[]) {
   if (off) return
   if (bot[k]) continue
   const l = audio.loop(BOT[k], {bus: 'sfx', gain: 0, fade: .1, at: {x: 0, y: 2, z: 0}, hrtf: true, send: .4})
   if (l) bot[k] = l
  }
  here = ''
  const all = [...Object.keys(ONE), ...Object.values(LOOPS), ...Object.values(OWN), ...Object.values(BOT)]
  if (!all.every(audio.dev.has)) ready = null
 })()
}
// Jeden Frame mit der Position des Hörers. Zonenwechsel blendet in knapp einer Sekunde um.
// y, yaw: Ohrhöhe und Blickrichtung (Richtungshören), open: Depottor offen.
export function update(dt: number, x: number, z: number, y = 1.6, yaw = 0, open = true) {
 if (off) return
 const now = zone(x, z), L = LEVELS[now]
 Object.assign(ear, {x, y, z, room: room(x, z), open})
 audio.listen(x, y, z, yaw, ear.room)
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
// Anstrengung: steigt beim Rennen (voll nach 5 s), klingt in 8 s ab. Ab einem Viertel hört man den eigenen Atem.
export function exert(dt: number, running: boolean) {
 effort = Math.max(0, Math.min(1, effort + (running ? dt / 5 : -dt / 8)))
 if (!off) own.breath?.gain(Math.max(0, effort - .25) * 1.5, .4)
 return effort
}
// Pause, Menü, Spielende, getrennte Verbindung: Atem und Summen verstummen sofort, die Anstrengung ist vergessen
export function quiet() {
 effort = 0; botIs = ''
 for (const l of [...Object.values(own), ...Object.values(bot)]) l.gain(0, .15)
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
// Schuss-Nachhall je Umgebung des Hörers (#19): draußen spät von den Bergen, unter dem Dach hart und kurz, im Raum dicht.
// own: der eigene Schuss, dann fällt auch die Hülse auf den Boden unter den Füßen.
export function shotTail(own_: boolean, d = 0, x = 0, z = 0) {
 if (off || !here) return
 const g = own_ ? 1 : Math.max(0, 1 - d / 90)
 if (g > .02) audio.play('gun.tail.' + here, {gain: (here === 'open' ? 1.5 : 1.25) * g, vary: .04, delay: d / 343})
 if (own_) audio.play('gun.shell', {gain: ({stone: 1.1, wood: .9, gravel: .45} as const)[ground(x, z)], vary: .12, delay: .38 + Math.random() * .12})
}
// Wächter als Dauerklang (#15): Summen von Scheinwerfer und Aggregat, Servos nach Gelenkbewegung (motion 0…1),
// eigene Schleife je Zustand (siehe STATE in space.ts). Kommt aus seiner Richtung, Wände dämpfen (#40).
export function walker(at: P, state: BotState, motion: number) {
 if (off) return
 const {d, k, opt} = place(at), S = STATE[state], near = Math.max(0, 1 - d / BOT_RANGE) ** 2 * k
 const changed = state !== botIs; botIs = state
 for (const l of Object.values(bot)) {l.move(at); l.filter(opt.cutoff)}
 bot.hum?.gain(S.hum * near, .3); bot.hum?.rate(S.rate)
 bot.servo?.gain(S.servo * Math.min(1, motion) * .7 * near, .12); bot.servo?.rate(.85 + .35 * Math.min(1, motion))
 for (const name of ['walker_lock', 'walker_strain', 'walker_seek', 'walker_frozen'] as const) bot[name]?.gain(S.layer === name ? S.layerGain * near : 0, changed ? .25 : .3)
}
// Donner zum Wetterleuchten: je stärker der Blitz, desto näher und lauter
export function thunder(strength: number) {
 if (off || !here) return
 audio.play('thunder', {bus: 'ambience', gain: (.35 + .65 * strength) * LEVELS[here].far, vary: .08, delay: 3.2 - strength * 2.4})
}
// Schritt des Wächters: Aufprall, darüber der Untergrund (Schotter, Beton, Schiene), aus der Nähe der Antrieb.
// at: Ort des Fußes (dann aus seiner Richtung, Wände dämpfen); ohne Ort nur nach Abstand d.
export function walkerStep(d: number, at?: P) {
 if (off) return
 const sp = at ? place(at) : null, k = sp ? sp.k : here === 'inside' ? .5 : 1, opt = sp?.opt || {}
 const g = Math.max(0, 1 - d / 55) ** 2 * k
 if (g > .003) audio.play('walker.step', {gain: g, vary: .07, ...opt})
 if (at && d < 40) audio.play('walker.step.' + botGround(at.x, at.z), {gain: .9 * Math.max(0, 1 - d / 40) ** 1.5 * k, vary: .1, ...opt})
 if (d < 22) audio.play('walker.servo', {gain: .5 * (1 - d / 22) * k, vary: .1, delay: .12, ...opt})
 if (d < 30) audio.play('walker.hydraulic', {gain: .55 * (1 - d / 30) ** 1.5 * k, vary: .12, delay: .2, ...opt}) // Bein entlastet nach dem Aufsetzen
}
// Kampf des Wächters (Ereignis aus der Darstellung, d in m). Schall kommt mit 343 m/s an.
// at: Ort der Quelle (#40): Richtung, Verdeckung durch Wände, Luftdämpfung, laute Quellen mit Echo von den Bergen.
// Ohne Ort wie früher: drinnen pauschal dumpfer.
export function fight(kind: string, d: number, at?: P) {
 if (off) return
 const sp = at ? place(at) : null, delay = d / 343, room = sp ? sp.k : here === 'inside' ? .55 : 1, near = (r: number) => Math.max(0, 1 - d / r)
 const o = sp?.opt || {}, far = (name: string, g: number, loud = 1) => {if (at) mountains(name, at, d, g, loud)}
 if (kind === 'charge') audio.play('walker.charge', {gain: (.2 + .8 * near(35)) * room, vary: 0, delay, ...o})
 else if (kind === 'shot') {const g = (.25 + .75 * near(80)) * room; audio.play('walker.shot', {gain: g, vary: .06, delay, ...o}); far('walker.shot', .25 + .75 * near(80))}
 else if (kind === 'cover' || kind === 'ground') {const g = near(28) ** 1.5 * room; if (g > .01) audio.play('bullet.' + kind, {gain: 1.4 * g, vary: .12, delay, ...o})}
 else if (kind === 'pass') audio.play('bullet.pass', {gain: 1 - .6 * Math.min(1, d / 3.5), vary: .1, ...(at ? {at, hrtf: true} : {})})
 else if (kind === 'gun') {audio.play('gun.shot', {gain: (.2 + .7 * near(70)) * room, vary: .06, delay, ...o}); shotTail(false, d); far('gun.shot', .2 + .7 * near(70), .8)}
 // Zustand des Wächters (#15): Ziel erfasst, sucht, gibt auf
 else if (kind === 'alert' || kind === 'search' || kind === 'calm') {const g = near(kind === 'alert' ? 70 : 45) * room; if (g > .01) audio.play('bot.' + kind, {gain: (kind === 'alert' ? 1.1 : .8) * g, vary: 0, delay, ...o}); if (kind === 'alert') far('bot.alert', 1.1 * near(70), .7)}
 else if (kind === 'plate' || kind === 'weak') {const g = near(60) ** 1.2 * room; if (g > .01) audio.play('bot.' + kind, {gain: 1.5 * g, vary: .1, delay, ...o})}
 else if (kind === 'down' || kind === 'boot') audio.play('bot.' + kind, {gain: (.25 + .75 * near(60)) * room, vary: 0, delay, ...o})
}
// Kulisse und Wächter-Schritte abschalten, bis die Seite neu geladen wird. Für Messungen der Engine, die Stille brauchen.
export function stop() {
 off = true
 for (const l of [...Object.values(layers), ...Object.values(own), ...Object.values(bot)]) l.stop(.05)
 layers = {}; own = {}; bot = {}
}
export const dev = {get zone() {return here}, get room() {return ear.room}, get bot() {return botIs}, layers: () => Object.keys(layers), own: () => [...Object.keys(own), ...Object.keys(bot)], get effort() {return effort}}

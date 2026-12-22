// Ton-Grundgerüst: Aufnahmen laden, über Busse mischen, Begrenzer auf dem Ausgang.
// Signalweg: Quelle -> Bus (Umgebung/Effekte/Stimmen/Musik) -> Gesamt -> Begrenzer -> Ausgang.
// Unbekannte Namen werden still übergangen: Aufrufstellen dürfen Klänge nennen, die noch nicht geliefert sind.
import {BUSES, Bus, Volumes, defaults, gain, pick} from './mix'
import {Room, REVERB, impulse} from './space'

let ctx: AudioContext | null = null, master: GainNode, tap: AnalyserNode
const bus = {} as Record<Bus, GainNode>
const buffers = new Map<string, AudioBuffer[]>(), last = new Map<string, number>(), loading = new Map<string, Promise<void>>()
let current: Volumes = {...defaults}, hushed = false
const RAMP = .08 // s, kurz genug für „sofort“, lang genug gegen Knackser

// Erst nach einer Eingabe des Spielers aufrufen (Browser erlauben vorher keinen Ton).
export function start(v?: Volumes) {
 if (v) current = {...v}
 try {
  if (!ctx) {
   ctx = new AudioContext({latencyHint: 'interactive'})
   const limiter = ctx.createDynamicsCompressor()
   limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = .003; limiter.release.value = .12
   master = ctx.createGain(); tap = ctx.createAnalyser(); tap.fftSize = 2048
   master.connect(limiter); limiter.connect(tap); tap.connect(ctx.destination)
   master.gain.value = gain(current.master)
   for (const b of BUSES) {bus[b] = ctx.createGain(); bus[b].gain.value = gain(current[b]); bus[b].connect(master)}
   reverb()
  }
  ctx.resume()
 } catch {ctx = null}
}
export function volumes(v: Volumes) {
 current = {...v}
 if (!ctx) return
 const t = ctx.currentTime
 if (!hushed) master.gain.setTargetAtTime(gain(v.master), t, RAMP / 3)
 for (const b of BUSES) bus[b].gain.setTargetAtTime(gain(v[b]), t, RAMP / 3)
}
// Pause-Menü und Spielende: alles sanft stumm, ohne Quellen zu verlieren.
// Bleibt stumm, auch wenn währenddessen ein Regler bewegt wird.
export function hush(on: boolean) {hushed = on; if (ctx) master.gain.setTargetAtTime(on ? 0 : gain(current.master), ctx.currentTime, .15)}

export function register(name: string, ...variants: AudioBuffer[]) {buffers.set(name, variants)}
// Eine Aufnahme oder mehrere Varianten desselben Klangs laden. Fehler brechen das Spiel nicht ab.
export function load(name: string, urls: string | string[]) {
 if (loading.has(name)) return loading.get(name)!
 if (!ctx) return Promise.resolve() // vor start(): nichts merken, späterer Aufruf lädt wirklich
 const job = (async () => {
  const list = await Promise.all([urls].flat().map(async u => {
   try {return await ctx!.decodeAudioData(await (await fetch(u)).arrayBuffer())} catch {console.warn('Ton fehlt:', u); return null}
  }))
  const ok = list.filter(Boolean) as AudioBuffer[]
  if (ok.length) buffers.set(name, ok)
  if (ok.length < list.length) loading.delete(name) // Fehler nicht festschreiben: nächster Aufruf versucht es erneut
 })()
 loading.set(name, job)
 return job
}
function variant(name: string) {
 const list = buffers.get(name)
 if (!ctx || !list?.length) return null
 const i = pick(list.length, last.get(name) ?? -1)
 last.set(name, i)
 return list[i]
}
// Raumklang (#40). Hörer: Lage und Blick der Kamera, je Bild gesetzt. Hall: je Raum eine Faltung, eingeblendet wird die des Hörers.
export type At = {x: number, y: number, z: number}
let wet: GainNode, rooms = {} as Record<Room, GainNode>, inRoom: Room | '' = ''
function reverb() {
 const c = ctx!
 wet = c.createGain()
 for (const r of Object.keys(REVERB) as Room[]) {
  const conv = c.createConvolver(), [l, rr] = impulse(r, c.sampleRate), buf = c.createBuffer(2, l.length, c.sampleRate)
  buf.copyToChannel(l, 0); buf.copyToChannel(rr, 1)
  rooms[r] = c.createGain(); rooms[r].gain.value = 0
  conv.normalize = true; conv.buffer = buf // normalize vor buffer: gleiche Lautheit wie trocken, der Anteil kommt aus REVERB.wet
  wet.connect(conv); conv.connect(rooms[r]); rooms[r].connect(bus.sfx)
 }
}
export function listen(x: number, y: number, z: number, yaw: number, room: Room) {
 if (!ctx) return
 const L = ctx.listener, t = ctx.currentTime, fx = -Math.sin(yaw), fz = -Math.cos(yaw)
 if (L.positionX) {
  L.positionX.setTargetAtTime(x, t, .02); L.positionY.setTargetAtTime(y, t, .02); L.positionZ.setTargetAtTime(z, t, .02)
  L.forwardX.setTargetAtTime(fx, t, .02); L.forwardY.setTargetAtTime(0, t, .02); L.forwardZ.setTargetAtTime(fz, t, .02)
  L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0
 } else {L.setPosition(x, y, z); L.setOrientation(fx, 0, fz, 0, 1, 0)}
 if (room !== inRoom) {inRoom = room; for (const r of Object.keys(rooms) as Room[]) rooms[r].gain.setTargetAtTime(r === room ? REVERB[r].wet * 2 : 0, t, .3)}
}
// Kette einer Quelle im Raum: Tiefpass (Luft, Wände) -> Richtung (HRTF für wichtige Quellen) -> Bus, dazu ein Anteil in den Hall.
// Den Pegel nach Entfernung rechnen die Aufrufer selbst (ambience.ts), der Panner gibt nur die Richtung.
type Place = {at?: At, hrtf?: boolean, cutoff?: number, send?: number}
// Profil Niedrig (Intel-Onboard): HRTF kostet je Quelle eine eigene Faltung, dort genügt einfaches Stereo-Panning.
let hrtfOk = true
export function lite(on: boolean) {hrtfOk = !on}
function chain(input: AudioNode, b: Bus, {at, hrtf = false, cutoff = 22000, send = 0}: Place) {
 const c = ctx!, nodes: AudioNode[] = []
 let out: AudioNode = input
 let lp: BiquadFilterNode | null = null, pan: PannerNode | null = null
 if (at || cutoff < 20000) {lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(22000, cutoff); lp.Q.value = .5; out.connect(lp); out = lp; nodes.push(lp)}
 if (at) {
  pan = c.createPanner(); pan.panningModel = hrtf && hrtfOk ? 'HRTF' : 'equalpower'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0
  pan.positionX.value = at.x; pan.positionY.value = at.y; pan.positionZ.value = at.z
  out.connect(pan); out = pan; nodes.push(pan)
 }
 out.connect(bus[b])
 let sendG: GainNode | null = null
 if (send > 0 && wet) {sendG = c.createGain(); sendG.gain.value = send; out.connect(sendG); sendG.connect(wet); nodes.push(sendG)}
 return {lp, pan, sendG, free: () => nodes.forEach(n => n.disconnect())}
}
type Shot = {bus?: Bus, gain?: number, vary?: number, rate?: number, delay?: number} & Place
// Einmaliger Klang. vary: zufällige Abweichung von Tonhöhe und Pegel, damit Wiederholungen nicht gleich klingen.
// at: Ort der Quelle (dann kommt der Klang aus dieser Richtung), cutoff: Tiefpass, send: Anteil in den Raumhall.
export function play(name: string, {bus: b = 'sfx', gain: g = 1, vary = .05, rate = 1, delay = 0, ...place}: Shot = {}) {
 const buffer = variant(name)
 if (!buffer) return false
 const src = ctx!.createBufferSource(), amp = ctx!.createGain()
 played.push(name); if (played.length > 60) played.shift()
 src.buffer = buffer; src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary)
 amp.gain.value = g * (1 - Math.random() * vary * 2)
 src.connect(amp)
 const ch = chain(amp, b, place)
 src.start(ctx!.currentTime + delay)
 src.onended = () => {amp.disconnect(); ch.free()}
 return true
}
type Loop = {bus?: Bus, gain?: number, fade?: number, cross?: number} & Place
// Dauerschleife. cross > 0: Ende und Anfang werden überblendet (für Aufnahmen, die nicht nahtlos geschnitten sind).
// Rückgabe: Regler für den Pegel und Stopp mit Ausblenden.
export function loop(name: string, {bus: b = 'ambience', gain: g = 1, fade = 1.5, cross = 0, ...place}: Loop = {}) {
 const buffer = variant(name)
 if (!buffer) return null
 const c = ctx!, out = c.createGain()
 let timer = 0, stopped = false, speed = 1
 const sources = new Set<AudioBufferSourceNode>()
 out.gain.value = 0
 const ch = chain(out, b, place)
 out.gain.setTargetAtTime(g, c.currentTime, Math.max(.01, fade / 3))
 cross = Math.max(0, Math.min(cross, buffer.duration / 3))
 const one = (at: number) => {
  // War der Tab gedrosselt, liegt der geplante Zeitpunkt in der Vergangenheit: dann jetzt neu ansetzen statt nachzuholen
  at = Math.max(at, c.currentTime + .02)
  const src = c.createBufferSource(); src.buffer = buffer; sources.add(src); src.playbackRate.value = speed
  if (!cross) {src.loop = true; src.connect(out); src.start(at); return}
  const amp = c.createGain(), end = at + buffer.duration
  // Gleichleistungs-Blende: Summe bleibt beim Überlappen gleich laut
  amp.gain.setValueAtTime(0, at); amp.gain.setValueCurveAtTime(curve(true), at, cross)
  amp.gain.setValueAtTime(1, end - cross); amp.gain.setValueCurveAtTime(curve(false), end - cross, cross)
  src.connect(amp); amp.connect(out); src.start(at); src.stop(end)
  src.onended = () => {amp.disconnect(); sources.delete(src)}
  const nextAt = end - cross
  timer = window.setTimeout(() => {if (!stopped) one(nextAt)}, Math.max(0, (nextAt - c.currentTime - 1) * 1000))
 }
 one(c.currentTime + .02)
 return {
  gain(v: number, seconds = .5) {out.gain.setTargetAtTime(v, c.currentTime, Math.max(.01, seconds / 3))},
  // Raumklang der Schleife: Ort, Tiefpass, Tonhöhe (nur für Schleifen ohne Überblendung, cross = 0)
  move(at: At) {if (!ch.pan) return; const t = c.currentTime; ch.pan.positionX.setTargetAtTime(at.x, t, .03); ch.pan.positionY.setTargetAtTime(at.y, t, .03); ch.pan.positionZ.setTargetAtTime(at.z, t, .03)},
  filter(hz: number) {ch.lp?.frequency.setTargetAtTime(Math.min(22000, hz), c.currentTime, .08)},
  rate(r: number) {speed = r; for (const s of sources) s.playbackRate.setTargetAtTime(r, c.currentTime, .15)},
  stop(seconds = fade) {
   if (stopped) return
   stopped = true; clearTimeout(timer)
   out.gain.setTargetAtTime(0, c.currentTime, Math.max(.01, seconds / 3))
   setTimeout(() => {for (const s of sources) try {s.stop()} catch {} sources.clear(); out.disconnect(); ch.free()}, seconds * 1000 + 300)
  },
 }
}
const curves: Record<string, Float32Array> = {}
function curve(up: boolean) {
 const k = up ? 'up' : 'down'
 if (!curves[k]) {const a = new Float32Array(64); for (let i = 0; i < 64; i++) {const x = i / 63; a[i] = up ? Math.sin(x * Math.PI / 2) : Math.cos(x * Math.PI / 2)} curves[k] = a}
 return curves[k]
}
// Nur für Tests und Entwicklerhaken: Zugriff auf Kontext und Pegel am Ausgang.
let recorder: MediaStreamAudioDestinationNode | null = null
const played: string[] = [] // die letzten ausgelösten Klänge, nur für Prüfskripte
export const dev = {
 played: () => played.slice(), forget: () => {played.length = 0},
 get ctx() {return ctx},
 has: (name: string) => buffers.has(name),
 get room() {return inRoom},
 // Ausgang als Stream abgreifen, z. B. um ein Rundgang-Video mit Ton aufzunehmen
 capture() {if (!recorder) {recorder = ctx!.createMediaStreamDestination(); tap.connect(recorder)} return recorder.stream},
 // Effektivwert und größter Sprung zwischen zwei Abtastwerten (Knackser zeigen sich als großer Sprung)
 level() {
  if (!ctx) return null
  const d = new Float32Array(tap.fftSize); tap.getFloatTimeDomainData(d)
  let sum = 0, jump = 0
  for (let i = 0; i < d.length; i++) {sum += d[i] * d[i]; if (i) jump = Math.max(jump, Math.abs(d[i] - d[i - 1]))}
  return {rms: Math.sqrt(sum / d.length), jump}
 },
}

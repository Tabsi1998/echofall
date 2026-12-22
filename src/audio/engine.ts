// Ton-Grundgerüst: Aufnahmen laden, über Busse mischen, Begrenzer auf dem Ausgang.
// Signalweg: Quelle -> Bus (Umgebung/Effekte/Stimmen/Musik) -> Gesamt -> Begrenzer -> Ausgang.
// Unbekannte Namen werden still übergangen: Aufrufstellen dürfen Klänge nennen, die noch nicht geliefert sind.
import {BUSES, Bus, DYNAMICS, Hearing, Volumes, defaults, gain, pick} from './mix'

let ctx: AudioContext | null = null, master: GainNode, tap: AnalyserNode, squeeze: DynamicsCompressorNode, makeup: GainNode, sum: GainNode
const bus = {} as Record<Bus, GainNode>
const buffers = new Map<string, AudioBuffer[]>(), last = new Map<string, number>(), loading = new Map<string, Promise<void>>()
let current: Volumes = {...defaults}, hushed = false, ears: Hearing = {range: 'normal', mono: false}
const RAMP = .08 // s, kurz genug für „sofort“, lang genug gegen Knackser

// Erst nach einer Eingabe des Spielers aufrufen (Browser erlauben vorher keinen Ton).
// Signalweg am Ausgang: Gesamt -> Dynamik (Kino/Normal/Nacht) -> Ausgleich -> Begrenzer -> Mono/Stereo -> Ausgang.
export function start(v?: Volumes, h?: Hearing) {
 if (v) current = {...v}
 if (h) ears = {...h}
 try {
  if (!ctx) {
   ctx = new AudioContext({latencyHint: 'interactive'})
   const limiter = ctx.createDynamicsCompressor()
   limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = .003; limiter.release.value = .12
   master = ctx.createGain(); tap = ctx.createAnalyser(); tap.fftSize = 2048
   squeeze = ctx.createDynamicsCompressor(); makeup = ctx.createGain(); sum = ctx.createGain()
   sum.channelInterpretation = 'speakers'; sum.channelCountMode = 'explicit'
   master.connect(squeeze); squeeze.connect(makeup); makeup.connect(limiter); limiter.connect(sum); sum.connect(tap); tap.connect(ctx.destination)
   listen(ears, 0)
   master.gain.value = gain(current.master)
   for (const b of BUSES) {bus[b] = ctx.createGain(); bus[b].gain.value = gain(current[b]); bus[b].connect(master)}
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
// Dynamikumfang und Mono sofort umstellen (Mono: beide Kanäle zusammen auf beide Ohren)
export function listen(h: Hearing, ramp = RAMP / 3) {
 ears = {...h}
 if (!ctx) return
 const d = DYNAMICS[h.range], t = ctx.currentTime
 for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release'] as const) squeeze[k].setTargetAtTime(d[k], t, ramp || .001)
 makeup.gain.setTargetAtTime(d.makeup, t, ramp || .001)
 sum.channelCount = h.mono ? 1 : 2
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
type Shot = {bus?: Bus, gain?: number, vary?: number, rate?: number, delay?: number}
// Einmaliger Klang. vary: zufällige Abweichung von Tonhöhe und Pegel, damit Wiederholungen nicht gleich klingen.
export function play(name: string, {bus: b = 'sfx', gain: g = 1, vary = .05, rate = 1, delay = 0}: Shot = {}) {
 const buffer = variant(name)
 if (!buffer) return false
 const src = ctx!.createBufferSource(), amp = ctx!.createGain()
 played.push(name); if (played.length > 60) played.shift()
 src.buffer = buffer; src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary)
 amp.gain.value = g * (1 - Math.random() * vary * 2)
 src.connect(amp); amp.connect(bus[b]); src.start(ctx!.currentTime + delay)
 src.onended = () => amp.disconnect()
 return true
}
type Loop = {bus?: Bus, gain?: number, fade?: number, cross?: number}
// Dauerschleife. cross > 0: Ende und Anfang werden überblendet (für Aufnahmen, die nicht nahtlos geschnitten sind).
// Rückgabe: Regler für den Pegel und Stopp mit Ausblenden.
export function loop(name: string, {bus: b = 'ambience', gain: g = 1, fade = 1.5, cross = 0}: Loop = {}) {
 const buffer = variant(name)
 if (!buffer) return null
 const c = ctx!, out = c.createGain()
 let timer = 0, stopped = false
 const sources = new Set<AudioBufferSourceNode>()
 out.gain.value = 0; out.connect(bus[b])
 out.gain.setTargetAtTime(g, c.currentTime, Math.max(.01, fade / 3))
 cross = Math.max(0, Math.min(cross, buffer.duration / 3))
 const one = (at: number) => {
  // War der Tab gedrosselt, liegt der geplante Zeitpunkt in der Vergangenheit: dann jetzt neu ansetzen statt nachzuholen
  at = Math.max(at, c.currentTime + .02)
  const src = c.createBufferSource(); src.buffer = buffer; sources.add(src)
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
  stop(seconds = fade) {
   if (stopped) return
   stopped = true; clearTimeout(timer)
   out.gain.setTargetAtTime(0, c.currentTime, Math.max(.01, seconds / 3))
   setTimeout(() => {for (const s of sources) try {s.stop()} catch {} sources.clear(); out.disconnect()}, seconds * 1000 + 300)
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
 get ctx() {return ctx}, get ears() {return {...ears, channels: sum?.channelCount ?? 0}},
 has: (name: string) => buffers.has(name),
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

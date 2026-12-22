// Gesprochene Zeilen (#22). Aufnahmen und Mundspuren kommen aus tools/audio/build_voice.py:
// public/assets/audio/voice/index.json = {"line.elena.talk_first": {"file": "elena_talk_first.ogg", "rate": 30, "v": "…", "a": "…"}, …}
// Fehlt die Datei oder eine Zeile, spricht Elena stumm mit Mundspur aus dem Text (lips.fromText) – das Spiel läuft weiter.
import * as audio from './engine'
import {fromText, Track} from './lips'

const A = 'assets/audio/voice/'
const tracks = new Map<string, Track>()
let ready: Promise<void> | null = null
// Nach audio.start() aufrufen (Laden braucht den Ton-Kontext)
export function init() {
 return ready ||= (async () => {
  try {
   const r = await fetch(A + 'index.json')
   if (!r.ok) return
   const index = await r.json() as Record<string, Track & {file: string}>
   await Promise.all(Object.entries(index).map(([key, e]) => {tracks.set(key, {rate: e.rate, v: e.v, a: e.a}); return audio.load(key, A + e.file)}))
  } catch {ready = null} // Netz weg: beim nächsten Start erneut versuchen
 })()
}
export const has = (key: string) => tracks.has(key)
// Zeile am Ort `at` sprechen. Liefert Dauer, Mundspur und (mit Aufnahme) den Regler des Klangs.
export function say(key: string, text: string, fallback: number, at: [number, number, number], gain = 1) {
 const track = tracks.get(key)
 const sound = track ? audio.spatial(key, {at, gain}) : null
 if (track && sound) return {duration: sound.duration, track, sound}
 return {duration: fallback, track: fromText(text, fallback), sound: null}
}

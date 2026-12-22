// Gesprochene Zeilen (#20): Tondateien aus tools/voice/build_voice.py, ID = Text-Schlüssel (z. B. line.marcus.cover).
// Welche Zeilen es gibt, steht in assets/voice/index.json. Fehlt eine Zeile, bleibt es still (Untertitel genügt).
// funk: Fassung mit Funkfilter; at: Ort der Sprecherin im Raum (z. B. Elena im Gespräch, #40).
import * as audio from './engine'

type Entry = {seconds?: number, funk?: boolean}
let index: Record<string, Entry> | null = null, asked: Promise<void> | null = null
export function init() {
 return asked ||= fetch('assets/voice/index.json').then(r => r.ok ? r.json() : {}).then(j => {index = j && typeof j === 'object' ? j : {}}, () => {index = {}})
}
// Länge der Zeile in Sekunden (0, wenn es keine Aufnahme gibt). Für die Anzeigedauer der Untertitel.
export const seconds = (key: string) => index?.[key]?.seconds || 0
export async function say(key: string, {funk = false, at}: {funk?: boolean, at?: audio.At} = {}) {
 await init()
 const e = index?.[key]
 if (!e) return false
 const file = funk && e.funk ? key + '.funk' : key
 await audio.load('voice:' + file, 'assets/voice/' + file + '.ogg')
 return audio.play('voice:' + file, {bus: 'voice', vary: 0, ...(at ? {at, hrtf: true, send: .25} : {})})
}

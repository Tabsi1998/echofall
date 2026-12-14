// Klang des Hauptmenüs: Musikstimmung in zwei taktgleichen Schichten, Funkstörungen (Emmas Signal), Menü-Töne.
// Alle Dateien erzeugt tools/audio/build_menu.py. Lautstärke läuft über die Regler Musik, Stimmen und Effekte.
import * as audio from './engine'

const A = 'assets/audio/'
const FILES: Record<string, string[]> = {
 'music.menu.bed': ['music_menu_bed'], 'music.menu.theme': ['music_menu_theme'],
 'radio.static': ['radio_static_1', 'radio_static_2', 'radio_static_3'],
 'ui.move': ['ui_move'], 'ui.ok': ['ui_ok'], 'ui.back': ['ui_back'],
}
// Pegel der Schichten: die Fläche trägt, das Thema liegt leicht darüber
// Gemessen: bei Standardreglern liegt die Musik so um -25 dBFS, gut 5 dB über dem Regen unter dem Dach
const BED = 2.6, THEME = 2.2
type Loop = NonNullable<ReturnType<typeof audio.loop>>
let ready: Promise<unknown> | null = null, bed: Loop | null = null, theme: Loop | null = null
let on = false, themeIn = 0, staticIn = 0, lastUi = 0

// Nach audio.start() aufrufen; lädt einmal. Fehlende Dateien werden still übergangen.
export const init = () => ready ||= Promise.allSettled(Object.entries(FILES).map(([name, files]) => audio.load(name, files.map(f => A + f + '.ogg'))))

// Menü betreten: Fläche blendet ein, das Thema folgt nach einigen Sekunden, beide laufen taktgleich
export function enter() {
 if (on) return
 on = true; themeIn = 7; staticIn = 14
 init().then(() => {
  if (!on || bed) return
  bed = audio.loop('music.menu.bed', {bus: 'music', gain: 0, fade: .1})
  theme = audio.loop('music.menu.theme', {bus: 'music', gain: 0, fade: .1})
  bed?.gain(BED, 5)
 })
}
// Menü verlassen: Musik blendet über die Dauer des Übergangs aus
export function leave(seconds = 2) {
 on = false
 bed?.stop(seconds); theme?.stop(seconds); bed = theme = null
}
// Jeden Frame im Menü: Thema einblenden, ab und zu ein Fetzen Funkstörung
export function update(dt: number) {
 if (!on || !bed) return
 if (themeIn > 0 && (themeIn -= dt) <= 0) theme?.gain(THEME, 9)
 if ((staticIn -= dt) <= 0) {staticIn = 16 + Math.random() * 24; audio.play('radio.static', {bus: 'voice', gain: .3, vary: .08})}
}
// Menü-Töne. Beim Öffnen eines Fensters wandert der Fokus mit: der Wähl-Ton direkt nach einem Klick entfällt.
export function ui(kind: 'move' | 'ok' | 'back') {
 const now = performance.now()
 if (kind === 'move' && now - lastUi < 140) return
 lastUi = now
 audio.play('ui.' + kind, {bus: 'sfx', gain: kind === 'move' ? .5 : .6, vary: .02})
}
export const dev = {playing: () => !!bed, on: () => on}

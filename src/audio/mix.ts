// Reine Mischlogik ohne Web Audio, damit sie in Node testbar bleibt.
export const BUSES = ['ambience', 'sfx', 'voice', 'music'] as const
export type Bus = typeof BUSES[number]
export type Volumes = Record<Bus | 'master', number>
export const defaults: Volumes = {master: .75, ambience: .75, sfx: .75, voice: 1, music: .5}

const clamp = (v: unknown, fallback: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback
// Regler 0..1 -> Verstärkung. Quadratisch, weil das Ohr Lautstärke nicht linear hört.
export const gain = (v: number) => clamp(v, 0) ** 2

// Gespeicherte Einstellungen lesen. Alte Spielstände kannten nur „Ton an/aus“ und „Stimme an/aus“.
export function normalize(saved: any): Volumes {
 const v = saved?.volumes || {}, out = {} as Volumes
 for (const k of ['master', ...BUSES] as const) out[k] = clamp(v[k], defaults[k])
 // Alte Schalter gelten nur dort, wo kein gültiger neuer Wert steht
 const missing = (k: string) => typeof v[k] !== 'number' || !Number.isFinite(v[k])
 if (saved?.audio === false && missing('master')) out.master = 0
 if (saved?.voice === false && missing('voice')) out.voice = 0
 return out
}
// Reglerstufen im Menü: 0, 25, 50, 75, 100 %
export const next = (v: number) => (Math.round(clamp(v, 0) * 4) + 1) % 5 / 4
// Zufällige Variante, aber nie zweimal dieselbe hintereinander (sonst hört man die Wiederholung).
export function pick(count: number, last: number, rnd = Math.random()) {
 if (count < 2) return 0
 const i = Math.floor(rnd * (count - 1))
 return i >= last && last >= 0 ? i + 1 : i
}

// Hörhilfen (#44): Dynamikumfang und Mono. Kino lässt die volle Spanne, Nacht hebt Leises an und drückt Lautes.
export const DYNAMICS = {
 cinema: {threshold: 0, knee: 0, ratio: 1, attack: .003, release: .25, makeup: 1},
 normal: {threshold: -22, knee: 10, ratio: 2, attack: .006, release: .25, makeup: 1.15},
 night: {threshold: -42, knee: 8, ratio: 10, attack: .002, release: .3, makeup: 2.6},
} as const
export type Range = keyof typeof DYNAMICS
export type Hearing = {range: Range, mono: boolean}
export function hearing(saved: any): Hearing {
 const r = saved?.range
 return {range: typeof r === 'string' && Object.hasOwn(DYNAMICS, r) ? r as Range : 'normal', mono: saved?.mono === true}
}

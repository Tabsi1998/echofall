// Frei belegbare Steuerung (#50): Aktionen, Standardbelegung für Tastatur/Maus und Gamepad, Umbelegen ohne Doppelbelegung.
// Tastatur: KeyboardEvent.code, Maustasten als Mouse0 (links), Mouse1 (Mitte), Mouse2 (rechts), Mouse3/4 (Seite).
// Gamepad: Tastennummer im Standard-Layout (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Select, 9 Start, 10/11 Sticks, 12–15 Steuerkreuz).
// Laufen und Umsehen liegen am Gamepad fest auf den Sticks.
export const ACTIONS = ['forward', 'back', 'left', 'right', 'run', 'jump', 'duck', 'leanL', 'leanR', 'use', 'fire', 'aim', 'pulse', 'scan', 'mode', 'echo', 'gun', 'swap', 'reload', 'aid', 'map', 'journal'] as const
export type Action = typeof ACTIONS[number]
export type Binds = Partial<Record<Action, string>>
export type PadBinds = Partial<Record<Action, number>>

export const KEYS: Record<Action, string> = {
 forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', jump: 'Space', duck: 'KeyC', leanL: 'KeyQ', leanR: 'KeyE',
 use: 'KeyF', fire: 'Mouse0', aim: 'Mouse2', pulse: 'KeyG', scan: 'KeyT', mode: 'KeyV', echo: 'Digit1', gun: 'Digit2', swap: 'KeyX', reload: 'KeyR', aid: 'KeyH', map: 'KeyM', journal: 'KeyJ',
}
// Ohne Stick-Aktionen (forward/back/left/right); -1 = nicht belegt
export const PAD: PadBinds = {jump: 0, duck: 1, use: 2, swap: 3, pulse: 4, scan: 5, aim: 6, fire: 7, map: 8, run: 10, mode: 11, aid: 12, reload: 13, leanL: 14, leanR: 15, journal: -1, echo: -1, gun: -1}
// Am Gamepad belegbar: alles außer den Stick-Richtungen
export const PAD_ACTIONS = ACTIONS.filter(a => !['forward', 'back', 'left', 'right'].includes(a))
// Escape öffnet immer das Menü, Strg+W schließt den Tab: beides ist nicht belegbar. Start (9) pausiert immer.
const LOCKED = new Set(['Escape', 'ControlLeft', 'ControlRight', 'MetaLeft', 'MetaRight', 'F5', 'F11', 'F12'])
export const PAD_LOCKED = new Set([9])
export const bindable = (code: string) => !!code && !LOCKED.has(code)

// Gespeicherte Belegung über die Standardwerte legen; Unbrauchbares fällt auf den Standard zurück.
export function keymap(saved: unknown): Record<Action, string> {
 const m = {...KEYS}, o = saved && typeof saved === 'object' ? saved as Record<string, unknown> : {}
 for (const a of ACTIONS) {const c = o[a]; if (typeof c === 'string' && bindable(c)) m[a] = c}
 return m
}
export function padmap(saved: unknown): PadBinds {
 const m = {...PAD}, o = saved && typeof saved === 'object' ? saved as Record<string, unknown> : {}
 for (const a of PAD_ACTIONS) {const c = o[a]; if (Number.isInteger(c) && (c as number) >= -1 && (c as number) < 18 && !PAD_LOCKED.has(c as number)) m[a] = c as number}
 return m
}
// Neue Taste für eine Aktion. Hatte eine andere Aktion die Taste, bekommt sie die alte Taste der umbelegten (Tausch) –
// so bleibt nie etwas doppelt belegt und nichts verloren.
export function rebind<T extends string | number>(map: Partial<Record<Action, T>>, action: Action, code: T): Partial<Record<Action, T>> {
 if (typeof code === 'string' ? !bindable(code) : PAD_LOCKED.has(code as number)) return map
 const out = {...map}, old = out[action]
 for (const a of Object.keys(out) as Action[]) if (a !== action && out[a] === code && code !== -1) out[a] = old as T
 out[action] = code
 return out
}
// Welche Aktion(en) eine Taste auslöst
export const actionsOf = <T>(map: Partial<Record<Action, T>>, code: T) => (Object.keys(map) as Action[]).filter(a => map[a] === code)

// Stick mit Totzone: unter dz nichts, darüber weich von 0 bis 1 (Richtung bleibt)
export function stick(x: number, y: number, dz = .18): [number, number] {
 const m = Math.hypot(x, y)
 if (m < dz) return [0, 0]
 const k = Math.min(1, (m - dz) / (1 - dz)) / m
 return [x * k, y * k]
}
// Umsehen mit dem rechten Stick: quadratische Kurve für feines Zielen, Umkehren der Senkrechten einstellbar
export function look(x: number, y: number, sense: number, invert: boolean, dt: number): [number, number] {
 const [sx, sy] = stick(x, y, .14), rate = 2.4 * sense
 return [-sx * Math.abs(sx) * rate * dt, -sy * Math.abs(sy) * rate * dt * (invert ? -1 : 1)]
}

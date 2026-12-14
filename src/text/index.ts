// Texte des Spiels. Im Code stehen nur Schlüssel, die Sätze liegen je Sprache in einer Datei.
// Neue Sprache: Datei wie de.ts anlegen und unten eintragen. Fehlt ein Schlüssel, gilt Deutsch.
import de from './de.ts'

export const languages: Record<string, {name: string, text: Record<string, string>}> = {de: {name: 'Deutsch', text: de}}
let current = 'de'
export const language = () => current
export function setLanguage(key: string) {if (languages[key]) current = key; return current}

// t('hud.range', {name, m}) setzt {name} und {m} ein. Unbekannte Schlüssel kommen sichtbar zurück, damit sie auffallen.
export function t(key: string, vars?: Record<string, unknown>): string {
 const s = languages[current].text[key] ?? de[key]
 if (s === undefined) return key
 return vars ? s.replace(/\{(\w+)\}/g, (all, name) => name in vars ? String(vars[name]) : all) : s
}

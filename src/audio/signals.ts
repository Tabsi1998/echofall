// Klangsprache der Maschinen (#43): Das Motiv sagt den Zustand, die Stimme sagt die Klasse. Reine Tabellen, in Node testbar.
// Dateien aus tools/audio/build_signals.py (sig_<klasse>_<zustand>.ogg), MORPHEUS aus tools/audio/build_morpheus.py.
export const CLASSES = ['drone', 'quad', 'humanoid', 'walker', 'heavy', 'titan'] as const
export const STATES = ['search', 'alert', 'call', 'calm'] as const
export type Machine = typeof CLASSES[number]
export type Signal = typeof STATES[number]
// Im Spiel ist bisher nur der Wächter (walker) unterwegs; geladen wird, was im Kapitel vorkommt
export const PRESENT: Machine[] = ['walker']
export const signal = (cls: Machine, state: Signal) => `sig.${cls}.${state}`
export const SIGNALS: Record<string, string[]> = Object.fromEntries([
 ...PRESENT.flatMap(c => STATES.map(st => [signal(c, st), [`sig_${c}_${st}`]])),
 ['mech.radio', ['mech_radio_1', 'mech_radio_2', 'mech_radio_3']],
])
// Sätze von MORPHEUS: Schlüssel line.morpheus.<id> in src/text/de.ts, Datei morpheus_<id>.ogg
export const LINES = ['station', 'station2', 'found', 'search', 'reboot'] as const
export const MORPHEUS: Record<string, string[]> = Object.fromEntries(LINES.map(k => ['morpheus.' + k, ['morpheus_' + k]]))
// Durchsagen am Bahnhof: erste nach 45 s, dann alle 3–4 Minuten, abwechselnd
export const ANNOUNCE = {first: 45, every: [180, 250] as [number, number], lines: ['station', 'station2'] as const}
// Was die Maschine selbst sagt, und wie lange sie danach schweigt (s)
export const SAYS: Record<string, {line: typeof LINES[number], quiet: number}> = {hunt: {line: 'found', quiet: 40}, search: {line: 'search', quiet: 60}, boot: {line: 'reboot', quiet: 0}}

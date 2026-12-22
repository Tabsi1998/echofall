// Speicher-Schlüssel im Browser. Bis 0.3 hießen sie gig.*, seit 0.4 echofall.*.
export const KEYS = {save: 'echofall.grayford.03', options: 'echofall.grayford.03.options', graphics: 'echofall.grafik', achievements: 'echofall.erfolge'}
const OLD: [string, string][] = [['gig.grayford.03', KEYS.save], ['gig.grayford.03.options', KEYS.options], ['gig.grafik', KEYS.graphics]]
type Store = Pick<Storage, 'getItem' | 'setItem'>
// Einmalige Übernahme: alte Einträge werden kopiert, wenn es den neuen noch nicht gibt. Die alten bleiben liegen, es geht nichts verloren.
// Liefert die übernommenen Schlüssel. Ein gesperrter Speicher (privater Modus) ist kein Fehler.
export function migrate(store: Store): string[] {
 const moved: string[] = []
 for (const [from, to] of OLD) {
  try {
   const old = store.getItem(from)
   if (old !== null && store.getItem(to) === null) {store.setItem(to, old); moved.push(to)}
  } catch {}
 }
 return moved
}

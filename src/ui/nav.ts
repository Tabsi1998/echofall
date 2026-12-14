// Menüs ohne Maus bedienen: Pfeiltasten und Gamepad bewegen den Fokus, links/rechts stellt Regler und Auswahlen.
const usable = (e: HTMLElement) => !!e.offsetParent && !(e as HTMLButtonElement).disabled && !(e.getAttribute('role') === 'radio' && e.getAttribute('aria-checked') !== 'true')
export const items = (scope: Element) => [...scope.querySelectorAll<HTMLElement>('button,input,a[href]')].filter(usable)

// Nächster Eintrag, am Ende wieder von vorn. Ohne Fokus beginnt es oben (oder unten bei „hoch“).
export function step(count: number, at: number, dir: number) {
 if (!count) return -1
 return at < 0 ? (dir > 0 ? 0 : count - 1) : (at + dir + count) % count
}
export function move(scope: Element, dir: number) {
 const list = items(scope), n = step(list.length, list.indexOf(document.activeElement as HTMLElement), dir)
 if (n < 0) return
 list[n].focus(); list[n].scrollIntoView({block: 'nearest'})
}
// Links/rechts: Regler einen Schritt, Auswahl zur Nachbar-Option. Meldet, ob etwas verstellt wurde.
export function side(dir: number) {
 const e = document.activeElement as HTMLElement | null
 if (e instanceof HTMLInputElement && e.type === 'range') {
  dir > 0 ? e.stepUp() : e.stepDown(); e.dispatchEvent(new Event('input', {bubbles: true})); return true
 }
 const group = e?.closest('[role=radiogroup]')
 if (!group) return false
 const all = [...group.querySelectorAll<HTMLElement>('[role=radio]')], n = all[all.indexOf(e!) + dir]
 if (n) n.click()
 return true
}
// Gamepad abfragen (einmal pro Bild). Steuerkreuz und linker Stick wiederholen beim Halten, Tasten lösen einmal aus.
type Handlers = {move(dir: number): void, side(dir: number): void, ok(): void, back(): void, menu(): void}
let held = 0, repeat = 0
const was: boolean[] = []
export function gamepad(now: number, on: Handlers) {
 const pad = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected)
 if (!pad) return
 const b = (i: number) => !!pad.buttons[i]?.pressed, ax = (i: number) => pad.axes[i] || 0
 const dy = b(12) || ax(1) < -.6 ? -1 : b(13) || ax(1) > .6 ? 1 : 0, dx = b(14) || ax(0) < -.6 ? -1 : b(15) || ax(0) > .6 ? 1 : 0
 const dir = dy ? dy * 2 : dx
 if (dir !== held) {held = dir; repeat = now + 380}
 else if (dir && now > repeat) repeat = now + 130
 else if (dir) return buttons()
 if (dir) Math.abs(dir) === 2 ? on.move(dir / 2) : on.side(dir)
 buttons()
 function buttons() {
  for (const [i, fn] of [[0, on.ok], [1, on.back], [9, on.menu]] as const) {const p = b(i); if (p && !was[i]) fn(); was[i] = p}
 }
}

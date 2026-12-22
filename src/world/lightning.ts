// Wetterleuchten: seltenes, kurzes Aufflackern des Himmels. Liefert die Helligkeit 0..1 für diesen Frame.
// Zufall kommt von außen, damit der Ablauf in Node prüfbar ist.
export function lightning(rnd: () => number = Math.random, first = 9) {
 let wait = first, age = 1e9, strength = 0, second = 0, pending = false
 return {
  // true im Frame, in dem ein Blitz beginnt (für den Donner)
  struck: false, strength: 0,
  // Fester Wert 0..1 statt Ablauf, für Standbilder und Prüfungen; -1 = normaler Ablauf
  fixed: -1,
  // Häufigkeit (#39): 1 = Normalfall, 0 = kein Gewitter, 2 = doppelt so oft
  rate: 1,
  update(dt: number) {
   // Ein Blitz von außen (strike() zwischen zwei Frames) zählt im nächsten Frame als Beginn
   this.struck = pending; pending = false
   if (this.fixed >= 0) return this.fixed
   if (this.struck) age = 0
   else age += dt
   if ((wait -= dt * this.rate) <= 0) {this.strike(.45 + rnd() * .55); this.struck = true; pending = false}
   // Zwei Zacken: harter erster Blitz, schwächeres Nachflackern
   const pulse = (t: number, len: number) => t < 0 ? 0 : t < .04 ? t / .04 : Math.max(0, 1 - (t - .04) / len) ** 2
   return strength * Math.min(1, pulse(age, .28) + .55 * pulse(age - second, .5))
  },
  strike(k = 1) {
   wait = 16 + rnd() * 34; age = 0; strength = this.strength = k; second = .12 + rnd() * .22; pending = true
  },
 }
}

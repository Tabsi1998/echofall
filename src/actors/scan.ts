import * as THREE from 'three'
import {ECHO, FIGHT, ZONES, height} from '../sim'

// Anzeige des ECHO-Scans (#25): eine Welle läuft vom Sender über den Boden; erreicht sie den Wächter, zeigen Marken seine
// Schwachstellen (durch Wände sichtbar) und ein Fächer am Boden seinen Sichtkegel. Regeln und Dauer stehen in sim.ts (ECHO).
const WAVE = 1.15 // Sekunden, bis die Welle die volle Reichweite erreicht hat
const LIFT = .3 // Welle und Fächer schweben knapp über Schotter und Schienen, sonst liegen sie darunter

function ring(color: string, cross: boolean) {
 const c = document.createElement('canvas'); c.width = c.height = 128
 const g = c.getContext('2d')!
 g.strokeStyle = color; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.stroke()
 g.lineWidth = 5
 if (cross) for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {g.beginPath(); g.moveTo(64 + x * 30, 64 + y * 30); g.lineTo(64 + x * 60, 64 + y * 60); g.stroke()}
 else {g.fillStyle = color; g.beginPath(); g.arc(64, 64, 9, 0, Math.PI * 2); g.fill()}
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
 return t
}

export function scanView(scene: THREE.Scene) {
 const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false})
 const wave = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 128), flat(0x5ff5e4, 0))
 wave.rotation.x = -Math.PI / 2; wave.visible = false; wave.renderOrder = 29; wave.frustumCulled = false; scene.add(wave)
 // Sichtkegel: Fächer mit hellem Rand, je ein Satz für Streife (schmal) und Jagd (breit)
 const cone = new THREE.Group(), fans = {} as Record<string, THREE.Group>
 for (const [k, half] of [['narrow', .7], ['wide', 1.3]] as [string, number][]) {
  const f = new THREE.Group()
  f.add(new THREE.Mesh(new THREE.CircleGeometry(1, 40, -half, half * 2), flat(0xffb75a, .1)), new THREE.Mesh(new THREE.RingGeometry(.985, 1, 40, 1, -half, half * 2), flat(0xffb75a, .7)))
  // Seitenkanten, damit der Fächer auch aus flachem Winkel zu lesen ist
  for (const a of [-half, half]) {const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, .012), flat(0xffb75a, .7)); edge.position.set(Math.cos(a) / 2, Math.sin(a) / 2, 0); edge.rotation.z = a; f.add(edge)}
  f.traverse(o => {o.renderOrder = 29})
  f.rotation.x = -Math.PI / 2; f.scale.setScalar(FIGHT.sight); fans[k] = f; cone.add(f)
 }
 cone.visible = false; scene.add(cone)
 // Schwachstellen aus den Trefferzonen (ohne Panzerplatte), dazu eine Marke über dem Rumpf zum Wiederfinden
 const weak = ring('#ffb75a', false), find = ring('#5ff5e4', true)
 const sprite = (map: THREE.Texture, size: number) => {const m = new THREE.Sprite(new THREE.SpriteMaterial({map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false})); m.scale.setScalar(size); m.renderOrder = 30; m.visible = false; scene.add(m); return m}
 const marks = ZONES.filter(z => z.k !== 'plate').map(z => {
  const at = 'ball' in z && z.ball ? z.ball.slice(0, 3) : [(z.box![0] + z.box![3]) / 2, z.k === 'joint' ? 1.7 : (z.box![1] + z.box![4]) / 2, (z.box![2] + z.box![5]) / 2]
  return {at, m: sprite(weak, z.k === 'joint' ? .62 : .8)}
 })
 const top = sprite(find, 1.5)
 let seen = 0, waveT = 9, reach = 0, show = 0, lastN = -1
 return {
  // n: Zähler der Scans, at: [x, z, gefunden], b: Wächter (x, z, h, mode, scan, blind), drop: wie weit er abgesackt ist (m)
  update(dt: number, t: number, n: number, at: number[] | undefined, b: any, drop = 0) {
   if (lastN < 0) lastN = n // Spielstand geladen: keine alte Welle nachspielen
   if (n > lastN && at) {lastN = n; waveT = 0; reach = Math.hypot(at[0] - b.x, at[1] - b.z); wave.position.set(at[0], height(at[0], at[1]) + LIFT, at[1])}
   if (n < lastN) lastN = n
   waveT += dt
   const u = Math.min(1, waveT / WAVE)
   wave.visible = u < 1
   if (wave.visible) {wave.scale.setScalar(Math.max(.01, ECHO.range * (1 - (1 - u) ** 2))); (wave.material as THREE.MeshBasicMaterial).opacity = .85 * (1 - u) ** 1.2}
   // Marken erst, wenn die Welle ihn erreicht hat; am Ende blenden sie aus
   const arrived = waveT > WAVE * (1 - Math.sqrt(1 - Math.min(1, reach / ECHO.range)))
   show = (b.scan || 0) > 0 && arrived ? Math.min(1, b.scan / .7) : 0
   seen += (show - seen) * Math.min(1, dt * 8)
   const on = seen > .01, sin = Math.sin(b.h), cos = Math.cos(b.h), y0 = height(b.x, b.z) - drop, beat = .85 + .15 * Math.sin(t * 7)
   for (const {at: [x, y, z], m} of marks) {
    m.visible = on
    if (on) {m.position.set(b.x + cos * x + sin * z, y0 + y, b.z - sin * x + cos * z); m.material.opacity = seen * beat}
   }
   top.visible = on
   if (on) {top.position.set(b.x, y0 + 6.1, b.z); top.material.opacity = seen * .9; top.material.rotation = t * .6}
   // Sichtkegel nur, solange er sehen kann
   const sees = on && b.mode !== 'down' && !(b.blind > 0)
   cone.visible = sees
   if (sees) {
    cone.position.set(b.x, height(b.x, b.z) + LIFT, b.z); cone.rotation.y = b.h - Math.PI / 2
    fans.narrow.visible = b.mode !== 'hunt'; fans.wide.visible = b.mode === 'hunt'
    for (const f of Object.values(fans)) f.children.forEach((c: any, i) => {c.material.opacity = seen * (i ? .7 : .1)})
   }
  },
  get shown() {return seen},
 }
}

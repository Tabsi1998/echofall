import * as THREE from 'three'
import {glow} from './walker'

// Leuchtspur, Einschlagfunken, Staub und Lichtblitz am Einschlag. Nur Darstellung: ob und wo eine Kugel trifft, rechnet src/sim.ts.
// Arten: hit (Spieler getroffen), air (ins Leere), cover, ground, plate (Panzerung des Wächters), weak (Schwachstelle: helle, bläuliche Funken)
const SPEED = 120, LEN = 3.4, SPARKS = 240
export function gunfire(scene: THREE.Scene, onImpact: (kind: string, at: THREE.Vector3) => void) {
 const hot = new THREE.Color().setRGB(10, 5, 1.6)
 // Leuchtspur: Kopf am Ursprung, Schweif nach hinten (-z), Länge über scale.z
 const geo = new THREE.CylinderGeometry(.03, .016, 1, 6, 1, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, -.5)
 const mat = new THREE.MeshBasicMaterial({color: hot, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})
 const tracers = Array.from({length: 8}, () => {
  const mesh = new THREE.Mesh(geo, mat.clone()); mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh)
  return {mesh, from: new THREE.Vector3(), dir: new THREE.Vector3(), dist: 0, run: 0, kind: '', done: true}
 })
 // Funken als Punktwolke, je Teilchen Geschwindigkeit und Restzeit
 const pos = new Float32Array(SPARKS * 3).fill(-999), col = new Float32Array(SPARKS * 3), vel = new Float32Array(SPARKS * 3), life = new Float32Array(SPARKS), max = new Float32Array(SPARKS), tint = new Float32Array(SPARKS * 3)
 const cloud = new THREE.BufferGeometry()
 cloud.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cloud.setAttribute('color', new THREE.BufferAttribute(col, 3))
 const points = new THREE.Points(cloud, new THREE.PointsMaterial({size: .15, map: glow(), vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}))
 points.frustumCulled = false; scene.add(points)
 let next = 0
 const seg = new THREE.Line3(), closest = new THREE.Vector3()
 // Blitz und Staubwolke am Einschlag
 const flashes = Array.from({length: 4}, () => {const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glow(), color: hot, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})); s.visible = false; scene.add(s); return {s, t: 0}})
 const dusts = Array.from({length: 10}, () => {const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glow(), color: 0x8a8278, depthWrite: false, transparent: true, opacity: 0})); s.visible = false; scene.add(s); return {s, t: 0, life: .7, rise: .35, size: 1.4, dense: .45}})
 let fi = 0, di = 0
 function burst(at: THREE.Vector3, back: THREE.Vector3, kind: string) {
  const n = kind === 'weak' ? 46 : kind === 'cover' || kind === 'plate' ? 22 : 12
  for (let k = 0; k < n; k++) {
   const i = next; next = (next + 1) % SPARKS
   tint.set(kind === 'weak' && k % 3 ? [5, 8, 12] : [10, 4.2, 1.1], i * 3)
   // Zurück zum Schützen und nach oben gestreut, auf dem Boden flacher
   const v = new THREE.Vector3(back.x + (Math.random() - .5) * 1.6, Math.random() * (kind === 'cover' ? 1.1 : 1.6) + .2, back.z + (Math.random() - .5) * 1.6).normalize().multiplyScalar(2.5 + Math.random() * 5)
   pos.set([at.x, at.y, at.z], i * 3); vel.set([v.x, v.y, v.z], i * 3)
   life[i] = max[i] = (.18 + Math.random() * .45) * (kind === 'weak' ? 1.6 : 1)
  }
  const f = flashes[fi]; fi = (fi + 1) % flashes.length
  f.s.position.copy(at); f.s.scale.setScalar(kind === 'weak' ? 2 : kind === 'cover' || kind === 'plate' ? 1.2 : .7); f.t = kind === 'weak' ? .09 : .06; f.s.visible = true
  const d = dusts[di]; di = (di + 1) % dusts.length
  Object.assign(d, {t: .7, life: .7, rise: .35, size: 1.4, dense: .45})
  d.s.position.copy(at).addScaledVector(back, .2); d.s.visible = true; d.s.material.color.set(kind === 'ground' ? 0x8a8278 : 0x6f6b66)
 }
 return {
  // Rauch aus einer beschädigten Maschine: dunkle Wolke, die langsam aufsteigt
  smoke(at: THREE.Vector3) {
   const d = dusts[di]; di = (di + 1) % dusts.length
   Object.assign(d, {t: 2.2, life: 2.2, rise: .9, size: 2.6, dense: .34})
   d.s.position.copy(at); d.s.position.x += (Math.random() - .5) * .3; d.s.position.z += (Math.random() - .5) * .3; d.s.visible = true; d.s.material.color.set(0x23211f)
  },
  // Kugel abfeuern: von der Mündung zum Einschlagpunkt aus der Simulation
  shoot(from: THREE.Vector3, to: THREE.Vector3, kind: string) {
   const tr = tracers.find(x => x.done) || tracers[0]
   tr.from.copy(from); tr.dir.copy(to).sub(from); tr.dist = tr.dir.length(); tr.dir.divideScalar(tr.dist || 1)
   tr.run = 0; tr.kind = kind; tr.done = false
   tr.mesh.position.copy(from); tr.mesh.lookAt(to); tr.mesh.scale.set(1, 1, .01); tr.mesh.visible = true
  },
  update(dt: number, eye: THREE.Vector3) {
   for (const tr of tracers) {
    if (tr.done) continue
    const before = tr.run; tr.run += SPEED * dt
    const head = Math.min(tr.run, tr.dist), tail = Math.max(0, tr.run - LEN)
    tr.mesh.position.copy(tr.from).addScaledVector(tr.dir, head); tr.mesh.scale.z = Math.max(.01, head - tail)
    // Knapp am Kopf vorbei würde die Spur das halbe Bild überstrahlen: nahe der Kamera ausblenden
    seg.start.copy(tr.from).addScaledVector(tr.dir, tail); seg.end.copy(tr.mesh.position)
    const near = seg.closestPointToPoint(eye, true, closest).distanceTo(eye);(tr.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, Math.max(.06, (near - .6) / 4))
    if (before < tr.dist && tr.run >= tr.dist) {
     const at = tr.mesh.position.clone()
     if (tr.kind !== 'hit' && tr.kind !== 'air') burst(at, tr.dir.clone().negate(), tr.kind)
     onImpact(tr.kind, at)
    }
    if (tail >= tr.dist) {tr.done = true; tr.mesh.visible = false}
   }
   for (let i = 0; i < SPARKS; i++) {
    if (life[i] <= 0) continue
    life[i] -= dt
    vel[i * 3 + 1] -= 9.8 * dt
    for (let a = 0; a < 3; a++) pos[i * 3 + a] += vel[i * 3 + a] * dt
    const k = Math.max(0, life[i] / max[i]) ** 1.5
    col.set([tint[i * 3] * k, tint[i * 3 + 1] * k, tint[i * 3 + 2] * k], i * 3)
    if (life[i] <= 0) {pos[i * 3 + 1] = -999; col.fill(0, i * 3, i * 3 + 3)}
   }
   cloud.attributes.position.needsUpdate = cloud.attributes.color.needsUpdate = true
   for (const f of flashes) if (f.s.visible && (f.t -= dt) <= 0) f.s.visible = false
   for (const d of dusts) {
    if (!d.s.visible) continue
    d.t -= dt
    const u = 1 - d.t / d.life
    d.s.scale.setScalar(.3 + u * d.size); d.s.position.y += dt * d.rise; d.s.material.opacity = d.dense * Math.min(1, u * 8) * (1 - u) ** 1.5
    if (d.t <= 0) d.s.visible = false
   }
  },
 }
}

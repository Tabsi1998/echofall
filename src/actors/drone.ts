import * as THREE from 'three'
import {DRONE, WINGS, height} from '../sim'

// Späher-Drohne (#47): Rumpf mit vier Auslegern und Rotoren in Schutzringen, Linse vorn unten, Suchlicht als Kegel mit
// Lichtkreis am Boden. Regeln und Lage der Teile in sim.ts (DRONE, WINGS). Modell vorerst aus Grundkörpern gebaut,
// die Maße der Teile entsprechen den Trefferkugeln.
// Licht: weiß auf Streife, gelb sobald jemand im Kreis steht, rot nach der Meldung; geblendet flackert es.
// Ein echtes SpotLight nur ab 4 Spot-Plätzen im Profil (Mittel und höher), sonst nur Kegel und Lichtkreis (Intel-Grafik).
const WHITE = new THREE.Color(0xdfe9ff), AMBER = new THREE.Color(0xffc25a), RED = new THREE.Color(0xff3b2e)

export function droneView(scene: THREE.Scene, spots: number) {
 const root = new THREE.Group(), tilt = new THREE.Group()
 root.add(tilt); scene.add(root)
 const shell = new THREE.MeshStandardMaterial({color: 0x30363b, roughness: .42, metalness: .75})
 const dark = new THREE.MeshStandardMaterial({color: 0x14171a, roughness: .7, metalness: .35})
 const lensMat = new THREE.MeshBasicMaterial({color: WHITE.clone()})
 const navMat = [new THREE.MeshBasicMaterial({color: 0xff2a1a}), new THREE.MeshBasicMaterial({color: 0x21ff6a})]
 const body = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 14), shell)
 body.scale.set(.95, .5, 1.2); body.castShadow = true; tilt.add(body)
 const spine = new THREE.Mesh(new THREE.BoxGeometry(.16, .1, .7), dark); spine.position.y = .2; tilt.add(spine)
 // Linse vorn unten (Schwachstelle), mit dunkler Fassung
 const lensAt = WINGS.find(w => w.k === 'lens')!.ball
 const mount = new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .12, 18), dark)
 mount.rotation.x = Math.PI / 2; mount.position.set(lensAt[0], lensAt[1], lensAt[2] - .05); tilt.add(mount)
 const lens = new THREE.Mesh(new THREE.SphereGeometry(lensAt[3] * .8, 16, 10), lensMat)
 lens.position.set(lensAt[0], lensAt[1], lensAt[2]); tilt.add(lens)
 // Ausleger, Schutzringe, Rotorblätter
 const blades: THREE.Object3D[] = []
 for (const w of WINGS.filter(w => w.k === 'rotor')) {
  const [x, y, z, r] = w.ball, len = Math.hypot(x, z)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.07, .05, len), dark)
  arm.position.set(x / 2, y - .04, z / 2); arm.rotation.y = Math.atan2(x, z); tilt.add(arm)
  const guard = new THREE.Mesh(new THREE.TorusGeometry(r, .025, 6, 28), shell)
  guard.rotation.x = Math.PI / 2; guard.position.set(x, y, z); tilt.add(guard)
  const hub = new THREE.Group(); hub.position.set(x, y + .02, z); tilt.add(hub)
  const blade = new THREE.Mesh(new THREE.BoxGeometry(r * 1.85, .012, .06), dark)
  const blade2 = blade.clone(); blade2.rotation.y = Math.PI / 2
  hub.add(blade, blade2); blades.push(hub)
  // Positionslichter an den hinteren Auslegern
  if (z < 0) {const nav = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), navMat[x < 0 ? 0 : 1]); nav.position.set(x, y - .06, z); tilt.add(nav)}
 }
 // Suchlicht: offener Kegel (Spitze an der Linse) und Lichtkreis am Boden, beide additiv und ohne Tiefenschreiben
 const beamMat = new THREE.MeshBasicMaterial({color: WHITE.clone(), transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false})
 const coneGeo = new THREE.ConeGeometry(1, 1, 32, 1, true); coneGeo.translate(0, -.5, 0) // Spitze bei 0, Grundfläche bei -1
 const beam = new THREE.Mesh(coneGeo, beamMat); beam.renderOrder = 28; beam.frustumCulled = false; scene.add(beam)
 const spotTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!, grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,.9)'); grad.addColorStop(.75, 'rgba(255,255,255,.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
 })()
 const poolMat = new THREE.MeshBasicMaterial({map: spotTex, color: WHITE.clone(), transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false})
 const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), poolMat)
 pool.rotation.x = -Math.PI / 2; pool.renderOrder = 28; pool.scale.setScalar(DRONE.beam); scene.add(pool)
 const light = spots >= 4 ? new THREE.SpotLight(WHITE.clone(), 60, 22, .5, .45, 1.6) : null
 if (light) {light.castShadow = false; scene.add(light, light.target)}
 const color = WHITE.clone(), down = new THREE.Vector3(0, -1, 0), dir = new THREE.Vector3(), at = new THREE.Vector3(), ground = new THREE.Vector3()
 let spin = 0, lastX = 0, lastZ = 0, roll = 0, pitch = 0

 function update(dt: number, t: number, q: any) {
  const show = !!q && q.mode !== 'dock'
  root.visible = beam.visible = pool.visible = show
  if (light) light.visible = show
  if (!show) return
  root.position.set(q.x, q.y, q.z); root.rotation.y = q.h
  // Neigung in Flugrichtung (aus der Bewegung seit dem letzten Bild), abgestürzt liegt sie schief
  const vx = (q.x - lastX) / Math.max(dt, 1e-3), vz = (q.z - lastZ) / Math.max(dt, 1e-3); lastX = q.x; lastZ = q.z
  const fwd = vx * Math.sin(q.h) + vz * Math.cos(q.h), side = vx * Math.cos(q.h) - vz * Math.sin(q.h)
  const isDown = q.mode === 'down', k = Math.min(1, dt * 3)
  pitch += ((isDown ? .5 : Math.max(-.3, Math.min(.3, fwd * .06))) - pitch) * k
  roll += ((isDown ? .9 : Math.max(-.3, Math.min(.3, -side * .06))) - roll) * k
  tilt.rotation.set(pitch, 0, roll)
  tilt.position.y = isDown ? 0 : Math.sin(t * 1.7) * .06 // schwebt leicht
  // Rotoren: im Flug ein Schleier, abgestürzt stehen sie
  spin += dt * (isDown ? 0 : q.mode === 'track' ? 70 : 55)
  blades.forEach((b, i) => {b.rotation.y = spin * (i % 2 ? -1 : 1)})
  navMat.forEach((m, i) => {m.visible = !isDown && Math.sin(t * 6 + i * Math.PI) > .6})
  // Farbe des Lichts nach Zustand
  color.copy(q.mode === 'track' ? (q.lit >= DRONE.report ? RED : AMBER) : WHITE)
  const flicker = q.blind > 0 ? (Math.sin(t * 47) > .2 ? .15 : 1) : 1, on = isDown ? 0 : (q.blind > 0 ? .25 : 1) * flicker
  lensMat.color.copy(color).multiplyScalar(.3 + .7 * on)
  beamMat.color.copy(color); beamMat.opacity = .07 * on
  poolMat.color.copy(color); poolMat.opacity = .35 * on
  // Kegel von der Linse zum Lichtkreis
  lens.getWorldPosition(at)
  ground.set(q.lx, height(q.lx, q.lz) + .06, q.lz)
  pool.position.copy(ground)
  dir.copy(ground).sub(at)
  const len = dir.length(); dir.normalize()
  beam.position.copy(at); beam.quaternion.setFromUnitVectors(down, dir); beam.scale.set(DRONE.beam, len, DRONE.beam)
  if (light) {light.position.copy(at); light.target.position.copy(ground); light.color.copy(color); light.intensity = 60 * on; light.target.updateMatrixWorld()}
 }
 return {root, update, position: root.position}
}

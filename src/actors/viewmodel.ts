import * as THREE from 'three'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {Kit} from '../render/kit'
import {pbr} from '../render/materials'

// Ego-Ansicht: Jonas' Arme (Rocketbox Gardener, Arbeitshandschuhe) halten das ECHO-Gerät.
// Das ganze Modell ist auf 45 % verkleinert und näher an der Kamera: gleiche Bildgröße,
// aber kein Durchdringen von Wänden (Kollisionsradius 0,29 m).
const SCALE = .45
export function viewmodel(camera: THREE.Camera, src: GLTF) {
 const holder = new THREE.Group(); camera.add(holder)
 const rig = clone(src.scene) as THREE.Object3D
 rig.scale.setScalar(SCALE)
 holder.add(rig)
 const bones: Record<string, THREE.Bone> = {}
 rig.traverse((o: any) => {
  if (o.isBone) bones[o.name.replace(/_/g, ' ')] = o
  if (o.isMesh) {o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true
   const mats = Array.isArray(o.material) ? o.material : [o.material]
   for (const m of mats) {m.envMapIntensity = .6; if (m.transparent) {m.transparent = false; m.alphaTest = .45}}
  }
 })
 const b = (n: string) => bones['Bip01 ' + n]
 // Nur Arme behalten: Dreiecke entfernen, deren Ecken überwiegend an Rumpf-, Kopf- oder Beinknochen hängen.
 // Die Geometrie wird dafür kopiert (das Original nutzen die Mitspieler-Figuren weiter).
 rig.traverse((o: any) => {
  if (!o.isSkinnedMesh) return
  const names = o.skeleton.bones.map((x: THREE.Bone) => x.name)
  const keep = new Set(names.map((n: string, i: number) => /(Forearm|ForeTwist|Hand|Finger)/.test(n) ? i : -1).filter((i: number) => i >= 0))
  const g = o.geometry.clone(), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index
  if (!idx) return
  const armVert = (v: number) => {let w = 0; for (let k = 0; k < 4; k++) if (keep.has(si.getComponent(v, k))) w += sw.getComponent(v, k); return w > .5}
  const out: number[] = []
  for (let i = 0; i < idx.count; i += 3) {const a = idx.getX(i), c = idx.getX(i + 1), d = idx.getX(i + 2); if (armVert(a) && armVert(c) && armVert(d)) out.push(a, c, d)}
  g.setIndex(out)
  // Gruppen (Mehrfachmaterialien) passen nach dem Ausdünnen nicht mehr: ein Material genügt für die Arme
  g.clearGroups()
  if (Array.isArray(o.material)) o.material = o.material.find((m: any) => /body/.test(m.name)) || o.material[0]
  o.geometry = g
 })
 // Kopf, Beine und Becken ausblenden (Knochen auf null skalieren)
 const hidden = ['Head', 'L Thigh', 'R Thigh'].map(b).filter(Boolean)
 const mixer = new THREE.AnimationMixer(rig)
 const c = src.animations.find(a => a.name === 'm_cell_phone_textmessage')
 let hold: THREE.AnimationAction | null = null
 if (c) {
  const copy = c.clone()
  // Kopf/Nacken-Spuren entfernen (Kamera ist der Kopf), Becken ruhig halten
  copy.tracks = copy.tracks.filter(t => !/(Head|Neck|Pelvis\.position|Eye)/.test(t.name))
  // Nur die ruhige Phase (3–12 s) vor und zurück: gegen Ende des Clips kommt die linke Hand leer ins Bild
  hold = mixer.clipAction(THREE.AnimationUtils.subclip(copy, 'hold', 90, 360, 30)); hold.setLoop(THREE.LoopPingPong, Infinity); hold.play()
 }
 // ECHO-Gerät: robustes Handgerät mit Gummikanten, Spule, Antenne und Display
 const device = new THREE.Group()
 const kit = new Kit()
 const shell = pbr('rusty_painted_metal', {metal: 1, color: 0x3b4146, normal: .6})
 const rubber = new THREE.MeshStandardMaterial({color: 0x15171a, roughness: .75})
 const brass = new THREE.MeshStandardMaterial({color: 0x9c6a2c, metalness: 1, roughness: .35})
 kit.box(shell, 0, 0, 0, .085, .17, .028, .2)
 for (const s of [-1, 1]) {kit.box(rubber, s * .046, 0, 0, .012, .18, .034, .2); kit.box(rubber, 0, s * .088, 0, .095, .012, .034, .2)}
 kit.box(rubber, 0, -.03, -.018, .06, .09, .012, .2)
 kit.cyl(brass, 0, .1, .004, .022, .02, 16, .022, Math.PI / 2)
 kit.cyl(rubber, .03, .12, 0, .005, .09, 6)
 for (let i = 0; i < 3; i++) kit.box(brass, -.025 + i * .025, -.068, .016, .012, .008, .004, .1)
 kit.build(device, false)
 const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 384
 const screenTex = new THREE.CanvasTexture(canvas); screenTex.colorSpace = THREE.SRGBColorSpace
 const screenMat = new THREE.MeshStandardMaterial({color: 0x000000, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1.25, roughness: .25})
 const screen = new THREE.Mesh(new THREE.PlaneGeometry(.07, .105), screenMat); screen.position.set(0, .018, .0145); device.add(screen)
 const coil = new THREE.Mesh(new THREE.TorusGeometry(.016, .003, 6, 24), new THREE.MeshStandardMaterial({color: 0x001a18, emissive: 0x46fff0, emissiveIntensity: 3}))
 coil.position.set(0, .1, .016); device.add(coil)
 // Kein eigenes Licht (kostet in jedem Pixel): Leuchten über Emission und Bloom
 device.traverse((o: any) => {if (o.isMesh) {o.frustumCulled = false}})
 const hand = b('R Hand')
 holder.add(device)
 // Gerät wird jedes Bild an die Hand gesetzt (Knochen tragen FBX-Skalierung 0,01, daher nicht anhängen).
 const tune = {pos: new THREE.Vector3(-.012, .028, -.004), rot: new THREE.Euler(-.5, -.3, .1), grip: new THREE.Vector3(.1, -.098, -.17), body: new THREE.Euler(-.35, -.25, 0)}
 const hp = new THREE.Vector3(), hq = new THREE.Quaternion(), hs = new THREE.Vector3(), pq = new THREE.Quaternion()
 const placeDevice = () => {
  if (!hand) {device.position.set(.09, -.11, -.25); return}
  // Display zeigt zur Kamera, leicht nach hinten gekippt; Position folgt der Handfläche
  hand.getWorldPosition(hp)
  const local = holder.worldToLocal(hp.clone())
  device.quaternion.setFromEuler(tune.rot)
  device.position.copy(local).add(tune.pos)
  device.scale.setScalar(SCALE * .82)
 }
 let lastDraw = 0, kick = 0, bobT = 0, reachV = 0
 const head = b('Head')
 const draw = (energy: number, freeze: number, t: number, link = 0) => {
  const g = canvas.getContext('2d')!
  g.fillStyle = '#03100f'; g.fillRect(0, 0, 256, 384)
  g.fillStyle = '#5ff5e4'; g.font = 'bold 30px monospace'; g.fillText('ECHO', 22, 46)
  g.font = '18px monospace'; g.fillStyle = '#2fa59a'; g.fillText(link > .02 ? 'KOPPELN ' + Math.round(link * 100) + ' %' : freeze > 0 ? 'IMPULS AKTIV' : energy >= 50 ? 'BEREIT' : 'LÄDT …', 22, 76)
  g.strokeStyle = '#5ff5e4'; g.lineWidth = 2; g.beginPath()
  for (let x = 0; x < 212; x += 3) {const y = 170 + Math.sin(x * .08 + t * 6) * 22 * Math.sin(x * .021 + t) + (Math.random() - .5) * 8; x ? g.lineTo(22 + x, y) : g.moveTo(22, y)}
  g.stroke()
  for (let i = 0; i < 10; i++) {g.fillStyle = i < energy / 10 ? '#ffb75a' : '#2a3534'; g.fillRect(22 + i * 21, 300, 16, 36)}
  g.fillStyle = '#2fa59a'; g.font = '16px monospace'; g.fillText(Math.floor(energy) + ' %', 22, 362)
  screenTex.needsUpdate = true
 }
 return {
  holder, device, tune, rig,
  // reach (0…1): gehaltene Aktion – Hand und Gerät strecken sich zum Objekt, das Display zeigt das Koppeln
  update(dt: number, t: number, walking: boolean, running: boolean, energy: number, freeze: number, visible: boolean, aspect: number, reach = 0) {
   holder.visible = visible
   mixer.update(dt) // läuft auch verdeckt weiter, sonst zeigen die ersten Bilder nach dem Einblenden die Pose im Übergang
   if (!visible) return
   for (const h of hidden) h!.scale.setScalar(.0001)
   bobT += dt * (running ? 13 : walking ? 8.5 : 1.2)
   const amp = running ? .012 : walking ? .006 : .0015
   kick = Math.max(0, kick - dt * 3)
   reachV += (reach - reachV) * Math.min(1, dt * (reach > reachV ? 7 : 5))
   const r = reachV * reachV * (3 - 2 * reachV)
   // Wackeln und Rückstoß wirken auf den ganzen Halter
   holder.position.set(Math.sin(bobT * .5) * amp - r * .04, Math.abs(Math.cos(bobT * .5)) * amp * .8 - kick * .02 + r * .03, kick * .03 - r * .1)
   holder.rotation.set(kick * .25 + r * .12, r * .1, Math.sin(bobT * .5) * amp * 2 - r * .06)
   // Körper so verschieben, dass die rechte Hand im unteren rechten Bilddrittel liegt
   rig.position.set(0, 0, 0); rig.rotation.set(tune.body.x, Math.PI + tune.body.y, tune.body.z)
   holder.updateMatrixWorld(true); rig.updateMatrixWorld(true)
   if (hand) {
    const hpos = holder.worldToLocal(hand.getWorldPosition(new THREE.Vector3()))
    const wide = Math.min(.03, Math.max(0, (aspect - 1.6) * .03))
    rig.position.set(tune.grip.x + wide - hpos.x, tune.grip.y - hpos.y, tune.grip.z - hpos.z)
   }
   coil.visible = energy >= 50
   ;(coil.material as THREE.MeshStandardMaterial).emissiveIntensity = freeze > 0 ? 8 : 3 + r * 5 * (.6 + .4 * Math.sin(t * 20))
   rig.updateMatrixWorld(true); placeDevice()
   if (t - lastDraw > (reach ? .06 : .12)) {lastDraw = t; draw(energy, freeze, t, reachV)}
  },
  pulse() {kick = 1},
 }
}

import * as THREE from 'three'
import {ECHO} from '../sim'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {Kit} from '../render/kit'
import {pbr} from '../render/materials'
import {glow} from './walker'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {ANIM, add, breath, holster, pulse as pulsePose, scan as scanPose, walk} from './poses'

// Ego-Ansicht: Jonas' Arme (Rocketbox Gardener) in Regenjacke und Handschuhen halten das ECHO-Gerät oder die Pistole.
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
  // Jacke und Handschuhe (#24) wie bei Jonas im Hauptmenü: Maske je Eckpunkt aus den Knochengewichten
  // (Unterarm = Ärmel, Hand und Finger = Handschuh), Farbe im Shader, damit Licht und Falten des Modells bleiben
  const sleeve = new Float32Array(si.count), glove = new Float32Array(si.count)
  for (let v = 0; v < si.count; v++) for (let k = 0; k < 4; k++) {
   const n = names[si.getComponent(v, k)] || '', w = sw.getComponent(v, k)
   if (/(Forearm|ForeTwist|UpperArm|UpArmTwist)/.test(n)) sleeve[v] += w; else if (/(Hand|Finger)/.test(n)) glove[v] += w
  }
  g.setAttribute('sleeve', new THREE.BufferAttribute(sleeve, 1)); g.setAttribute('glove', new THREE.BufferAttribute(glove, 1))
  const m = (o.material as THREE.MeshStandardMaterial).clone()
  m.onBeforeCompile = sh => {
   sh.uniforms.jacketColor = {value: new THREE.Color(0x1c2933)}; sh.uniforms.gloveColor = {value: new THREE.Color(0x17191b)}
   sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sleeve,glove;varying float vSleeve,vGlove;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSleeve=sleeve;vGlove=glove;')
   sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSleeve,vGlove;uniform vec3 jacketColor,gloveColor;')
    .replace('#include <map_fragment>', `#include <map_fragment>
     float jk=smoothstep(.4,.62,vSleeve),gk=smoothstep(.45,.7,vGlove)*(1.-jk);float jl=dot(diffuseColor.rgb,vec3(.3,.6,.1));
     diffuseColor.rgb=mix(diffuseColor.rgb,jacketColor*(.45+jl*1.5),jk);
     diffuseColor.rgb=mix(diffuseColor.rgb,gloveColor*(.6+jl*1.2),gk);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,jk);roughnessFactor=mix(roughnessFactor,.68,gk);')
  }
  m.customProgramCacheKey = () => 'arms-jacket'
  o.material = m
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
 // ECHO-Gerät (#24): handlich (6,6 × 12,5 × 2,2 cm vor der Verkleinerung), gerundetes Gehäuse mit Gummiecken,
 // abgewetzten Kanten, eingelassenem Display, Emitterspule oben, kurzer Antenne, drei Tasten und Trageöse.
 const device = new THREE.Group()
 const kit = new Kit()
 const shell = pbr('rusty_painted_metal', {metal: 1, color: 0x434a50, normal: .6})
 const rubber = new THREE.MeshStandardMaterial({color: 0x141618, roughness: .82})
 const brass = new THREE.MeshStandardMaterial({color: 0x9c6a2c, metalness: 1, roughness: .38})
 const worn = new THREE.MeshStandardMaterial({color: 0x9aa0a4, metalness: 1, roughness: .42})
 const bezel = new THREE.MeshStandardMaterial({color: 0x0b0d0e, roughness: .5})
 const W = .066, H = .125, D = .022
 kit.add(shell, new RoundedBoxGeometry(W, H, D, 3, .006))
 // Gummiecken statt umlaufender Leisten: hier hält man es, hier schlägt es auf
 for (const sx of [-1, 1]) for (const sy of [-1, 1]) kit.add(rubber, new RoundedBoxGeometry(.016, .02, D + .004, 2, .005), new THREE.Matrix4().makeTranslation(sx * (W / 2 - .006), sy * (H / 2 - .008), 0))
 // Griffmulde hinten, Display-Rahmen vorn
 kit.add(rubber, new RoundedBoxGeometry(.046, .06, .006, 2, .0025), new THREE.Matrix4().makeTranslation(0, -.022, -D / 2 - .001))
 kit.add(bezel, new RoundedBoxGeometry(.056, .07, .003, 2, .0012), new THREE.Matrix4().makeTranslation(0, .006, D / 2))
 // Abgewetzte Kanten: blankes Metall an den Längskanten, wo der Daumen reibt, und an der Unterkante
 for (const sx of [-1, 1]) kit.box(worn, sx * (W / 2 - .0005), .006, D / 2 - .002, .0012, .05, .0014, .05)
 kit.box(worn, .008, -H / 2 + .0005, D / 2 - .003, .026, .0012, .0014, .05)
 // Emitter oben mit Messingring, kurze Antenne, Öse unten
 kit.cyl(brass, 0, H / 2 + .006, .002, .015, .012, 18, .015, Math.PI / 2)
 kit.cyl(rubber, .022, H / 2 + .02, 0, .0035, .04, 6, .0025)
 kit.cyl(worn, -.022, -H / 2 - .002, 0, .0035, .006, 8, .0035, 0, Math.PI / 2)
 // drei Tasten unter dem Display, eine Taste an der Seite (Daumen)
 for (let i = 0; i < 3; i++) kit.add(rubber, new RoundedBoxGeometry(.012, .007, .004, 1, .0015), new THREE.Matrix4().makeTranslation(-.016 + i * .016, -.041, D / 2 + .001))
 kit.box(brass, W / 2 + .001, .02, 0, .003, .014, .008, .1)
 // Schrauben
 for (const sx of [-1, 1]) for (const sy of [-1, 1]) kit.cyl(worn, sx * .022, sy * .052, D / 2 + .0006, .0016, .001, 6, .0016, Math.PI / 2)
 kit.build(device, false)
 // Display: große, kontrastreiche Schrift, damit es auch im Augenwinkel lesbar ist
 const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 320
 const screenTex = new THREE.CanvasTexture(canvas); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 4
 const screenMat = new THREE.MeshStandardMaterial({color: 0x000000, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1.3, roughness: .18})
 const screen = new THREE.Mesh(new THREE.PlaneGeometry(.05, .0625), screenMat); screen.position.set(0, .006, D / 2 + .0016); device.add(screen)
 const coil = new THREE.Mesh(new THREE.TorusGeometry(.011, .0025, 6, 24), new THREE.MeshStandardMaterial({color: 0x001a18, emissive: 0x46fff0, emissiveIntensity: 3}))
 coil.position.set(0, H / 2 + .006, .009); device.add(coil)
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
 // Pistole (#17): eigener Entwurf aus dem Baukasten. Ursprung am Griff, Lauf zeigt nach -z, Maße in Metern (vor der Verkleinerung).
 const gun = new THREE.Group(), slide = new THREE.Group(), mag = new THREE.Group()
 const steel = new THREE.MeshStandardMaterial({color: 0x24282c, metalness: .9, roughness: .36})
 const poly = new THREE.MeshStandardMaterial({color: 0x15171a, roughness: .64, metalness: .1})
 const bare = new THREE.MeshStandardMaterial({color: 0x7b8085, metalness: 1, roughness: .3})
 const dot = new THREE.MeshStandardMaterial({color: 0x08140c, emissive: 0x7dffb0, emissiveIntensity: 2.4})
 {
  const k = new Kit()
  // Verschluss: Riffelung hinten, Auswurffenster rechts, Kimme und Korn mit Leuchtpunkten
  k.box(steel, 0, .052, -.045, .027, .03, .2, .2); k.box(steel, 0, .0685, -.045, .019, .004, .2, .2)
  for (let i = 0; i < 6; i++) k.box(bare, 0, .052, .022 + i * .0066, .0284, .022, .0022, .1)
  k.box(bare, .0125, .058, -.05, .003, .012, .034, .1)
  k.box(steel, 0, .0745, -.136, .004, .009, .007, .1)
  for (const s of [-1, 1]) k.box(steel, s * .0075, .0745, .046, .006, .009, .008, .1)
  k.box(dot, 0, .0755, -.1322, .0022, .0026, .001, .1)
  for (const s of [-1, 1]) k.box(dot, s * .0075, .0755, .0503, .0022, .0026, .001, .1)
  k.build(slide, false)
  // Griffstück mit Schiene, Abzugsbügel, Abzug und nach hinten geneigtem Griff
  k.box(poly, 0, .03, -.04, .026, .016, .185, .2); k.box(poly, 0, .018, -.095, .024, .012, .075, .2)
  for (let i = 0; i < 3; i++) k.box(poly, 0, .0105, -.075 - i * .016, .0255, .004, .006, .1)
  k.cyl(bare, 0, .052, -.149, .0078, .012, 10, .0078, Math.PI / 2)
  k.cyl(poly, 0, .052, -.1555, .0052, .002, 10, .0052, Math.PI / 2) // Mündung: dunkle Bohrung
  k.box(poly, 0, -.014, -.036, .011, .004, .052, .1); k.box(poly, 0, .003, -.062, .011, .032, .004, .1)
  k.box(bare, 0, .004, -.028, .005, .022, .005, .1, 0, .3)
  k.box(poly, 0, -.037, .019, .029, .104, .044, .1, 0, -.22)
  for (const s of [-1, 1]) k.box(rubber, s * .0152, -.037, .019, .002, .08, .034, .05, 0, -.22)
  k.box(poly, 0, .027, .056, .02, .016, .022, .1)
  k.build(gun, false)
  k.box(steel, 0, -.04, .02, .02, .1, .03, .1, 0, -.22); k.box(poly, 0, -.0925, .0318, .03, .008, .05, .1, 0, -.22)
  k.build(mag, false)
 }
 gun.add(slide, mag)
 const tip = new THREE.Object3D(); tip.position.set(0, .052, -.165); gun.add(tip)
 // Mündungsfeuer: Lichtfleck und Feuerzunge (nur emissiv), dazu ein kurzes Licht auf Hände und Umgebung
 const hot = new THREE.Color().setRGB(4.5, 2.6, 1)
 const flash = new THREE.Sprite(new THREE.SpriteMaterial({map: glow(), color: hot, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})); flash.visible = false; flash.scale.setScalar(.2); tip.add(flash)
 const tongueMat = new THREE.MeshBasicMaterial({map: glow(), color: hot, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide})
 const tongue = new THREE.Group(); tongue.visible = false; tip.add(tongue)
 for (const r of [0, Math.PI / 2]) {const q = new THREE.Mesh(new THREE.PlaneGeometry(.05, .16), tongueMat); q.rotation.set(Math.PI / 2, r, 0); q.position.z = -.075; tongue.add(q)}
 const light = new THREE.PointLight(0xffb36a, 0, 9, 2); light.position.set(.06, -.02, -.5); holder.add(light)
 gun.traverse((o: any) => {if (o.isMesh) o.frustumCulled = false})
 gun.visible = false; holder.add(gun)
 // Lage der Pistole im Bild: aus der Hüfte (at) und über Kimme und Korn (ads); hand = Abstand Hand -> Griff
 const aim = {at: new THREE.Vector3(.056, -.06, -.175), ads: new THREE.Vector3(0, -.0338, -.2), rot: new THREE.Euler(.02, .05, 0), hand: new THREE.Vector3(.008, -.022, .04), body: new THREE.Euler(.15, -.25, -.6)}
 const gunAt = new THREE.Vector3(), gunRot = new THREE.Euler(), slip = new THREE.Vector3(0, -1, .22).normalize()
 let swap = 0, adsV = 0, gk = 0, flashT = 0, slideT = 0, lagX = 0, lagY = 0
 let lastDraw = 0, kick = 0, bobT = 0, reachV = 0, walkK = 0
 const head = b('Head')
 let pulseT = 1, scanT = 1, puff = 0
 const draw = (energy: number, freeze: number, t: number, link = 0, mode = 'pulse', scan = 0) => {
  const g = canvas.getContext('2d')!
  g.fillStyle = '#03100f'; g.fillRect(0, 0, 256, 320)
  // Kopfzeile: Name links, Akku als Zahl rechts
  g.fillStyle = '#5ff5e4'; g.font = 'bold 34px monospace'; g.fillText('ECHO', 16, 42)
  g.textAlign = 'right'; g.fillStyle = energy < 20 ? '#ff7a4a' : '#ffb75a'; g.font = 'bold 30px monospace'; g.fillText(Math.floor(energy) + '%', 240, 42); g.textAlign = 'left'
  // Zustand groß in der Mitte
  const state = link > .02 ? 'KOPPELN ' + Math.round(link * 100) + '%' : pulseT < 1 || freeze > 0 ? 'IMPULS' : scanT < 1 ? 'SCAN …' : scan > 0 ? 'ZIEL ' + Math.ceil(scan) + ' s' : energy >= (mode === 'scan' ? ECHO.scan : ECHO.pulse) ? 'BEREIT' : 'LÄDT …'
  g.fillStyle = pulseT < .3 ? '#e8fffb' : '#5ff5e4'; g.font = 'bold 30px monospace'; g.fillText(state, 16, 92)
  // Modus (#25): beide stehen auf dem Gerät, der gewählte ist hell hinterlegt
  g.font = 'bold 22px monospace'
  for (const [k, label, x] of [['pulse', 'IMPULS', 16], ['scan', 'SCAN', 134]] as [string, string, number][]) {
   const on = k === mode
   g.fillStyle = on ? '#5ff5e4' : '#0d2a27'; g.fillRect(x, 110, 106, 36)
   g.fillStyle = on ? '#03100f' : '#2fa59a'; g.fillText(label, x + (k === 'scan' ? 26 : 10), 136)
  }
  // Welle; beim Scan läuft ein heller Balken darüber
  g.strokeStyle = '#5ff5e4'; g.lineWidth = 3; g.beginPath()
  for (let x = 0; x < 224; x += 4) {const y = 196 + Math.sin(x * .08 + t * 6) * 24 * Math.sin(x * .021 + t) + (Math.random() - .5) * 6; x ? g.lineTo(16 + x, y) : g.moveTo(16, y)}
  g.stroke()
  if (scanT < 1) {g.fillStyle = 'rgba(95,245,228,.35)'; g.fillRect(16 + scanT * 210, 164, 14, 64)}
  // Akku als zehn Felder
  for (let i = 0; i < 10; i++) {g.fillStyle = i < energy / 10 ? '#ffb75a' : '#2a3534'; g.fillRect(16 + i * 23, 252, 18, 44)}
  // Gebrauchsspuren auf dem Glas: feine Kratzer
  g.strokeStyle = 'rgba(160,220,214,.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(30, 300); g.lineTo(150, 230); g.moveTo(180, 60); g.lineTo(240, 20); g.moveTo(60, 160); g.lineTo(120, 150); g.stroke()
  screenTex.needsUpdate = true
 }
 return {
  holder, device, tune, rig, gun, aim, bones,
  get ads() {return adsV},
  // reach (0…1): gehaltene Aktion – Hand und Gerät strecken sich zum Objekt, das Display zeigt das Koppeln
  // g: Pistole in der Hand, Zielen, Nachladen (Anteil, der noch fehlt: 1 → 0), turn = Drehung der Kamera in rad/s (Waffe zieht nach)
  update(dt: number, t: number, walking: boolean, running: boolean, energy: number, freeze: number, visible: boolean, aspect: number, reach = 0, g: {gun?: boolean, ads?: boolean, reload?: number, turn?: number[], away?: number, mode?: string, scan?: number} = {}) {
   holder.visible = visible
   mixer.update(dt) // läuft auch verdeckt weiter, sonst zeigen die ersten Bilder nach dem Einblenden die Pose im Übergang
   // Wechsel Gerät <-> Pistole: die Hand taucht nach unten weg, unten wird getauscht
   swap = Math.max(0, Math.min(1, swap + (g.gun ? 1 : -1) * dt / ANIM.swap))
   const armed = swap > .5, dip = Math.min(1.3, (g.away || 0) * 1.3) // away: Hände sind weg (Hochziehen)
   pulseT = Math.min(1, pulseT + dt / ANIM.pulse); scanT = Math.min(1, scanT + dt / ANIM.scan)
   puff += ((running ? 1 : 0) - puff) * Math.min(1, dt * (running ? .5 : .15)) // nach dem Rennen atmet er eine Weile tiefer
   device.visible = !armed; gun.visible = armed
   gk = Math.max(0, gk - dt * 7); slideT = Math.max(0, slideT - dt * 13); flashT -= dt
   flash.visible = tongue.visible = flashT > 0; light.intensity = flashT > 0 ? 5 : 0
   if (!visible) return
   const rl = armed && g.reload! > 0 ? 1 - Math.min(1, g.reload!) : 0
   const tilt = rl ? Math.min(1, Math.min(rl, 1 - rl) * 7) : 0, tl = tilt * tilt * (3 - 2 * tilt)
   adsV += ((g.ads && armed && !rl ? 1 : 0) - adsV) * Math.min(1, dt * 13)
   const a = adsV * adsV * (3 - 2 * adsV)
   lagX += (Math.max(-.02, Math.min(.02, (g.turn?.[0] || 0) * .006)) - lagX) * Math.min(1, dt * 9)
   lagY += (Math.max(-.02, Math.min(.02, (g.turn?.[1] || 0) * .006)) - lagY) * Math.min(1, dt * 9)
   for (const h of hidden) h!.scale.setScalar(.0001)
   bobT += dt * (running ? 13 : walking ? 8.5 : 0)
   kick = Math.max(0, kick - dt * 3)
   reachV += (reach - reachV) * Math.min(1, dt * (reach > reachV ? 7 : 5))
   const r = reachV * reachV * (3 - 2 * reachV)
   // Wackeln und Rückstoß wirken auf den ganzen Halter
   const hip = 1 - a, back = gk * gk
   // Atmen, Laufen, Wegstecken/Ziehen, Impuls und Scan (Kurven in poses.ts); beim Zielen bleibt nur ein Rest
   walkK += ((running ? 2 : walking ? 1 : 0) - walkK) * Math.min(1, dt * 6)
   let q = add(breath(t, puff), walk(bobT, walkK), 1 - .75 * a)
   q = add(q, holster(swap))
   if (!armed) {q = add(q, pulsePose(pulseT)); q = add(q, scanPose(scanT))}
   holder.position.set(q.x - r * .04 + lagX * hip, q.y - kick * .02 + r * .03 - dip * .24 - tl * .05 - lagY * hip + back * .004, q.z + kick * .03 - r * .1 + back * (.018 + .02 * hip))
   holder.rotation.set(q.rx + kick * .25 + r * .12 + gk * (.035 + .075 * hip) + tl * .4 - lagY * 2 * hip, q.ry + r * .1 + lagX * 2 * hip, q.rz - r * .06 - tl * .5)
   // Körper so verschieben, dass die rechte Hand im unteren rechten Bilddrittel liegt (Gerät) bzw. am Griff der Pistole
   const body = armed ? aim.body : tune.body
   rig.position.set(0, 0, 0); rig.rotation.set(body.x, Math.PI + body.y, body.z)
   holder.updateMatrixWorld(true); rig.updateMatrixWorld(true)
   const wide = Math.min(.03, Math.max(0, (aspect - 1.6) * .03))
   gunAt.copy(aim.at); gunAt.x += wide; gunAt.lerp(aim.ads, a)
   if (hand) {
    const hpos = holder.worldToLocal(hand.getWorldPosition(new THREE.Vector3()))
    if (armed) rig.position.set(gunAt.x + aim.hand.x - hpos.x, gunAt.y + aim.hand.y - hpos.y, gunAt.z + aim.hand.z - hpos.z)
    else rig.position.set(tune.grip.x + wide - hpos.x, tune.grip.y - hpos.y, tune.grip.z - hpos.z)
   }
   if (armed) {
    gun.position.copy(gunAt); gun.rotation.set(aim.rot.x * hip, aim.rot.y * hip, aim.rot.z * hip); gun.scale.setScalar(SCALE)
    slide.position.z = slideT * (2 - slideT) * .03
    // Nachladen: Magazin fällt heraus, das neue schiebt sich von unten hinein
    const out = rl < .1 ? 0 : rl < .26 ? (rl - .1) / .16 : rl < .56 ? 1 : rl < .7 ? 1 - (rl - .56) / .14 : 0
    mag.position.copy(slip).multiplyScalar(out * .15); mag.visible = !(rl > .26 && rl < .5)
   }
   coil.visible = energy >= (g.mode === 'scan' ? ECHO.scan : ECHO.pulse)
   ;(coil.material as THREE.MeshStandardMaterial).emissiveIntensity = freeze > 0 ? 8 : 3 + r * 5 * (.6 + .4 * Math.sin(t * 20))
   rig.updateMatrixWorld(true); placeDevice()
   if (t - lastDraw > (reach || scanT < 1 || pulseT < 1 ? .05 : .12)) {lastDraw = t; draw(energy, freeze, t, reachV, g.mode, g.scan)}
  },
  pulse() {kick = .5; pulseT = 0},
  // Scan (#24, #25): Gerät hebt sich und schwenkt durch den Raum
  scan() {scanT = 0},
  // Schuss: Rückstoß, Verschluss läuft zurück, Mündungsfeuer für zwei, drei Bilder
  shoot() {gk = 1; slideT = 1; flashT = .05; flash.material.rotation = Math.random() * Math.PI; flash.scale.setScalar(.085 + Math.random() * .05); tongue.rotation.z = Math.random() * Math.PI; tongue.scale.set(1, 1, .7 + Math.random() * .7)},
  dry() {gk = Math.max(gk, .18)},
  muzzle(v: THREE.Vector3) {return tip.getWorldPosition(v)},
 }
}

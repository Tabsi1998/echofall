import * as THREE from 'three'
import {ECHO} from '../sim'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {Kit} from '../render/kit'
import {pbr} from '../render/materials'
import {glow} from './walker'

// Ego-Ansicht: Jonas' Arme (Rocketbox Gardener, Arbeitshandschuhe) halten das ECHO-Gerät oder die Pistole.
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
 // Aufsätze (#60): Schalldämpfer und Mündungsbremse vorn am Lauf, Rotpunkt auf dem Verschluss, langes Magazin unten am Griff
 const parts: Record<string, THREE.Group> = {damper: new THREE.Group(), brake: new THREE.Group(), dot: new THREE.Group(), long: new THREE.Group()}
 {
  const k = new Kit()
  k.cyl(steel, 0, .052, -.215, .0125, .11, 14, .0125, Math.PI / 2); k.cyl(poly, 0, .052, -.271, .006, .002, 10, .006, Math.PI / 2)
  k.build(parts.damper, false)
  k.box(steel, 0, .052, -.172, .02, .018, .03, .1); for (const s of [-1, 1]) k.box(poly, s * .0101, .056, -.172, .001, .006, .02, .1)
  k.build(parts.brake, false)
  k.box(poly, 0, .082, -.02, .018, .014, .03, .1); k.box(steel, 0, .094, -.031, .018, .012, .003, .1); k.box(dot, 0, .094, -.0325, .0018, .0018, .0005, .1)
  k.build(parts.dot, false)
  k.box(steel, 0, -.108, .036, .021, .04, .031, .1, 0, -.22); k.box(poly, 0, -.13, .041, .03, .008, .05, .1, 0, -.22)
  k.build(parts.long, false)
 }
 gun.add(parts.damper, parts.brake); slide.add(parts.dot); mag.add(parts.long)
 for (const k in parts) parts[k].visible = false
 const slotOf: Record<string, string> = {damper: 'muzzle', brake: 'muzzle', dot: 'sight', long: 'mag'}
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
 let lastDraw = 0, kick = 0, bobT = 0, reachV = 0, tinkV = 0
 const head = b('Head')
 const draw = (energy: number, freeze: number, t: number, link = 0, mode = 'pulse', scan = 0) => {
  const g = canvas.getContext('2d')!
  g.fillStyle = '#03100f'; g.fillRect(0, 0, 256, 384)
  g.fillStyle = '#5ff5e4'; g.font = 'bold 30px monospace'; g.fillText('ECHO', 22, 46)
  g.font = '18px monospace'; g.fillStyle = '#2fa59a'; g.fillText(link > .02 ? 'KOPPELN ' + Math.round(link * 100) + ' %' : freeze > 0 ? 'IMPULS AKTIV' : scan > 0 ? 'ZIEL ERFASST ' + Math.ceil(scan) + ' s' : energy >= (mode === 'scan' ? ECHO.scan : ECHO.pulse) ? 'BEREIT' : 'LÄDT …', 22, 76)
  // Modus (#25): beide stehen auf dem Gerät, der gewählte ist hell hinterlegt
  g.font = 'bold 17px monospace'
  for (const [k, label, x] of [['pulse', 'IMPULS', 22], ['scan', 'SCAN', 132]] as [string, string, number][]) {
   const on = k === mode
   g.fillStyle = on ? '#5ff5e4' : '#0d2a27'; g.fillRect(x, 92, 102, 30)
   g.fillStyle = on ? '#03100f' : '#2fa59a'; g.fillText(label, x + (k === 'scan' ? 30 : 20), 113)
  }
  g.font = '18px monospace'
  g.strokeStyle = '#5ff5e4'; g.lineWidth = 2; g.beginPath()
  for (let x = 0; x < 212; x += 3) {const y = 170 + Math.sin(x * .08 + t * 6) * 22 * Math.sin(x * .021 + t) + (Math.random() - .5) * 8; x ? g.lineTo(22 + x, y) : g.moveTo(22, y)}
  g.stroke()
  for (let i = 0; i < 10; i++) {g.fillStyle = i < energy / 10 ? '#ffb75a' : '#2a3534'; g.fillRect(22 + i * 21, 300, 16, 36)}
  g.fillStyle = '#2fa59a'; g.font = '16px monospace'; g.fillText(Math.floor(energy) + ' %', 22, 362)
  screenTex.needsUpdate = true
 }
 return {
  holder, device, tune, rig, gun, aim, bones,
  get ads() {return adsV},
  // reach (0…1): gehaltene Aktion – Hand und Gerät strecken sich zum Objekt, das Display zeigt das Koppeln
  // g: Pistole in der Hand, Zielen, Nachladen (Anteil, der noch fehlt: 1 → 0), turn = Drehung der Kamera in rad/s (Waffe zieht nach)
  update(dt: number, t: number, walking: boolean, running: boolean, energy: number, freeze: number, visible: boolean, aspect: number, reach = 0, g: {gun?: boolean, ads?: boolean, reload?: number, turn?: number[], away?: number, mode?: string, scan?: number, tinker?: boolean, kit?: Record<string, string>, refit?: {slot: string, part: string, v: number} | null} = {}) {
   holder.visible = visible
   mixer.update(dt) // läuft auch verdeckt weiter, sonst zeigen die ersten Bilder nach dem Einblenden die Pose im Übergang
   // Wechsel Gerät <-> Pistole: die Hand taucht nach unten weg, unten wird getauscht
   swap = Math.max(0, Math.min(1, swap + (g.gun ? 1 : -1) * dt / .32))
   const armed = swap > .5, dip = Math.min(1.3, Math.sin(swap * Math.PI) + (g.away || 0) * 1.3) // away: Hände sind weg (Hochziehen)
   device.visible = !armed; gun.visible = armed
   gk = Math.max(0, gk - dt * 7); slideT = Math.max(0, slideT - dt * 13); flashT -= dt
   flash.visible = tongue.visible = flashT > 0; light.intensity = flashT > 0 ? 5 : 0
   if (!visible) return
   const rl = armed && g.reload! > 0 ? 1 - Math.min(1, g.reload!) : 0
   const tilt = rl ? Math.min(1, Math.min(rl, 1 - rl) * 7) : 0, tl = tilt * tilt * (3 - 2 * tilt)
   adsV += ((g.ads && armed && !rl && !g.tinker ? 1 : 0) - adsV) * Math.min(1, dt * 13)
   // Umbau: Waffe schräg vors Gesicht heben, die Steckplätze zeigen nach oben
   tinkV += ((g.tinker && armed ? 1 : 0) - tinkV) * Math.min(1, dt * 8)
   const tk = tinkV * tinkV * (3 - 2 * tinkV)
   const a = adsV * adsV * (3 - 2 * adsV)
   lagX += (Math.max(-.02, Math.min(.02, (g.turn?.[0] || 0) * .006)) - lagX) * Math.min(1, dt * 9)
   lagY += (Math.max(-.02, Math.min(.02, (g.turn?.[1] || 0) * .006)) - lagY) * Math.min(1, dt * 9)
   for (const h of hidden) h!.scale.setScalar(.0001)
   bobT += dt * (running ? 13 : walking ? 8.5 : 1.2)
   const amp = (running ? .012 : walking ? .006 : .0015) * (1 - .75 * a)
   kick = Math.max(0, kick - dt * 3)
   reachV += (reach - reachV) * Math.min(1, dt * (reach > reachV ? 7 : 5))
   const r = reachV * reachV * (3 - 2 * reachV)
   // Wackeln und Rückstoß wirken auf den ganzen Halter
   const hip = 1 - a, back = gk * gk
   holder.position.set(Math.sin(bobT * .5) * amp - r * .04 + lagX * hip, Math.abs(Math.cos(bobT * .5)) * amp * .8 - kick * .02 + r * .03 - dip * .24 - tl * .05 - lagY * hip + back * .004, kick * .03 - r * .1 + back * (.018 + .02 * hip))
   holder.rotation.set(kick * .25 + r * .12 + gk * (.035 + .075 * hip) + tl * .4 - lagY * 2 * hip, r * .1 + lagX * 2 * hip, Math.sin(bobT * .5) * amp * 2 - r * .06 - tl * .5)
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
    if (tk) {gun.position.x -= tk * .045; gun.position.y += tk * .035; gun.position.z += tk * .035; gun.rotation.x += tk * .35; gun.rotation.y += tk * .9; gun.rotation.z -= tk * .55}
    // Eingebaute Teile zeigen; das Teil im Umbau gleitet ab bzw. auf (v: 0 → 1)
    for (const k in parts) {
     const slot = slotOf[k], on = (g.kit?.[slot] || '') === k, r = g.refit && g.refit.slot === slot ? g.refit : null
     const into = r ? r.part === k : false, v = r ? (into ? Math.min(1, r.v * 2 - 1) : Math.max(0, 1 - r.v * 2)) : 1
     parts[k].visible = r ? (into ? v > 0 : on && v > 0) : on
     const off = 1 - Math.max(0, v), dir = slot === 'muzzle' ? [0, 0, -.06] : slot === 'sight' ? [0, .04, 0] : [0, -.06, .02]
     parts[k].position.set(dir[0] * off, dir[1] * off, dir[2] * off)
    }
    tip.position.z = parts.damper.visible ? -.272 : -.165
    slide.position.z = slideT * (2 - slideT) * .03
    // Nachladen: Magazin fällt heraus, das neue schiebt sich von unten hinein
    const out = rl < .1 ? 0 : rl < .26 ? (rl - .1) / .16 : rl < .56 ? 1 : rl < .7 ? 1 - (rl - .56) / .14 : 0
    mag.position.copy(slip).multiplyScalar(out * .15); mag.visible = !(rl > .26 && rl < .5)
   }
   coil.visible = energy >= (g.mode === 'scan' ? ECHO.scan : ECHO.pulse)
   ;(coil.material as THREE.MeshStandardMaterial).emissiveIntensity = freeze > 0 ? 8 : 3 + r * 5 * (.6 + .4 * Math.sin(t * 20))
   rig.updateMatrixWorld(true); placeDevice()
   if (t - lastDraw > (reach ? .06 : .12)) {lastDraw = t; draw(energy, freeze, t, reachV, g.mode, g.scan)}
  },
  pulse() {kick = 1},
  // Schuss: Rückstoß, Verschluss läuft zurück, Mündungsfeuer für zwei, drei Bilder
  shoot() {gk = 1; slideT = 1; flashT = .05; flash.material.rotation = Math.random() * Math.PI; flash.scale.setScalar(.085 + Math.random() * .05); tongue.rotation.z = Math.random() * Math.PI; tongue.scale.set(1, 1, .7 + Math.random() * .7)},
  dry() {gk = Math.max(gk, .18)},
  muzzle(v: THREE.Vector3) {return tip.getWorldPosition(v)},
 }
}

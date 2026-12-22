import * as THREE from 'three'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {Kit} from '../render/kit'
import {Mats} from './station'
import {BED, places} from '../sim'
import {Profile} from '../render/quality'
import {LightPool} from '../render/lights'

type Lib = Record<string, GLTF>
const put = (lib: Lib, root: THREE.Object3D, key: string, x: number, y: number, z: number, ry = 0, s = 1) => {
 const g = lib[key]; if (!g) return null
 const o = g.scene.clone(true)
 o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s)
 o.traverse((m: any) => {if (m.isMesh) {m.castShadow = true; m.receiveShadow = true}})
 root.add(o); return o
}

// Requisiten, Leuchten, Interaktionsobjekte. Gibt Aktualisierung für Tor, Zellen und Flackern zurück.
export function dressing(scene: THREE.Scene, root: THREE.Object3D, lib: Lib, M: Mats, profile: Profile, streak: {add: Function}, pool: LightPool) {
 // Bänke zum Gleis, Abfall, Fässer, Kisten
 put(lib, root, 'painted_wooden_bench', -7.6, 0, 9.5, Math.PI / 2, 1)
 put(lib, root, 'painted_wooden_bench', -7.6, 0, -12, Math.PI / 2, 1)
 put(lib, root, 'metal_trash_can', -8.4, 0, 7.6, .4)
 put(lib, root, 'trashbag', -8.3, 0, 6.8, 1.3); put(lib, root, 'trashbag', -8.6, 0, -14.1, .3)
 put(lib, root, 'barrel_03', -19, 0, -16, .3); put(lib, root, 'barrel_03', -19.8, 0, -15.3, 1.1); put(lib, root, 'barrel_03', -6, 0, -50.5, 2)
 put(lib, root, 'wooden_crate_02', -18.6, 0, -18.4, .2); put(lib, root, 'wooden_crate_02', -18.4, .6, -18.2, .9, .9)
 put(lib, root, 'concrete_road_barrier', -12, 0, 24, .1); put(lib, root, 'concrete_road_barrier', -14.4, 0, 24.2, -.08)
 put(lib, root, 'old_tyre', 3.1, BED + .02, 9, 1.2); put(lib, root, 'old_tyre', 11.6, BED + .02, -2, .3)
 put(lib, root, 'metal_jerrycan', -6.1, 0, 3.4, 2.2)
 put(lib, root, 'portable_generator', -14, 0, -45, .6)
 put(lib, root, 'metal_jerrycan', -13.2, 0, -44.5, .2)
 // Wartungsraum (Innenraum): Tisch, Stuhl, Regal, Funkgerät mit Tonband
 put(lib, root, 'metal_office_desk', -11.5, 0, -7.35, Math.PI, 1)
 put(lib, root, 'plastic_monobloc_chair_01', -11.8, 0, -6.4, .3)
 put(lib, root, 'wooden_bookshelf_worn', -16.5, 0, -5.5, Math.PI / 2)
 put(lib, root, 'vintage_radio_transceiver', -12.5, .76, -7.4, Math.PI + .2, 1)
 put(lib, root, 'industrial_wall_lamp', -8.85, 2.85, 1.5, -Math.PI / 2)
 put(lib, root, 'industrial_wall_lamp', -8.85, 2.85, 11, -Math.PI / 2)
 // Hängelampen unter dem Bahnsteigdach: Schirm, Glühkörper, Spotlicht
 const kit = new Kit()
 const lampZ = [-24, -12, 0, 12, 24]
 const shade = new THREE.MeshStandardMaterial({color: 0x2f3a3c, roughness: .45, metalness: .6, side: THREE.DoubleSide})
 for (const z of lampZ) {
  kit.cyl(M.dark, -5.8, 3.95, z, .012, .55, 4)
  kit.add(shade, new THREE.CylinderGeometry(.06, .3, .2, 20, 1, true), new THREE.Matrix4().makeTranslation(-5.8, 3.58, z))
  kit.add(M.warm, new THREE.SphereGeometry(.07, 12, 8), new THREE.Matrix4().makeTranslation(-5.8, 3.5, z))
  pool.add({kind: 'spot', pos: new THREE.Vector3(-5.8, 3.45, z), target: new THREE.Vector3(-5.8, 0, z), color: 0xffb066, intensity: 34, distance: 16, decay: 1.7, angle: 1.05, penumbra: .7, shadow: true})
  streak.add(new THREE.Vector3(-5.8, 0, z), 0xffa055, .85, 0, .5)
 }
 // Peitschenmasten im Westhof und am Depot
 for (const [x, z] of [[-20, 4], [-20, -26], [-9, -36]]) {
  kit.cyl(M.dark, x, 3, z, .07, 6, 8, .05)
  kit.beam(M.dark, new THREE.Vector3(x, 5.9, z), new THREE.Vector3(x + 1.1, 6.15, z), .045, 6)
  kit.box(M.dark, x + 1.25, 6.1, z, .5, .1, .25)
  kit.box(M.warm, x + 1.25, 6.04, z, .4, .02, .18)
  pool.add({kind: 'spot', pos: new THREE.Vector3(x + 1.25, 6, z), target: new THREE.Vector3(x + 1.6, 0, z), color: 0xffa860, intensity: 70, distance: 24, decay: 1.6, angle: 1.1, penumbra: .8})
  streak.add(new THREE.Vector3(x + 1.25, 0, z), 0xff9a50, 1.1, 0, .55)
 }
 // Wartungsraum: kaltes flackerndes Licht
 const room = pool.add({kind: 'point', pos: new THREE.Vector3(-13, 2.9, -3), color: 0xbfe4ff, intensity: 9, distance: 9})
 kit.box(M.cyan, -13, 3.12, -3, 1.2, .04, .12)
 // Depot innen, Stellwerkspult, Mast
 pool.add({kind: 'point', pos: new THREE.Vector3(-10, 5, -46), color: 0x8fd8ff, intensity: 14, distance: 14})
 const console = pool.add({kind: 'point', pos: new THREE.Vector3(17, 1.3, -27), color: 0x40f0e6, intensity: 1.1, distance: 4})
 const mastLight = pool.add({kind: 'point', pos: new THREE.Vector3(19, 27, 16), color: 0xff2a10, intensity: 8, distance: 10})
 kit.build(root)
 // Rolltor Depot 07
 const gate = new THREE.Group(); gate.position.set(-10, 0, -39.85); scene.add(gate)
 {
  const k = new Kit()
  for (let i = 0; i < 28; i++) k.box(M.shutter, 0, .08 + i * .155, 0, 3.9, .15, .06, 1.2)
  k.box(M.dark, 0, .04, .02, 3.95, .08, .1)
  k.build(gate)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .55), new THREE.MeshStandardMaterial({map: label('DEPOT 07', '#d9c9a4', '#2a2f2c'), roughness: .8}))
  sign.position.set(0, 4.85, -.1); scene.add(sign); sign.position.add(gate.position)
 }
 // Energiezellen und Fundstücke: leuchtende Kerne, verschwinden nach Aufnahme
 const items: Record<string, THREE.Object3D> = {}
 const cellMat = new THREE.MeshStandardMaterial({color: 0x07201f, emissive: 0x2ff7ea, emissiveIntensity: 3})
 const cell = (x: number, y: number, z: number) => {
  const g = new THREE.Group(); g.position.set(x, y, z)
  const k = new Kit()
  k.cyl(M.dark, 0, .25, 0, .17, .5, 16); k.cyl(M.rust, 0, .52, 0, .12, .06, 12); k.cyl(M.rust, 0, -.0, 0, .19, .06, 16)
  k.add(cellMat, new THREE.CylinderGeometry(.13, .13, .32, 16), new THREE.Matrix4().makeTranslation(0, .26, 0))
  k.build(g)
  const anchor = new THREE.Object3D(); anchor.position.y = .5; g.add(anchor)
  pool.add({kind: 'point', pos: new THREE.Vector3(), follow: anchor, on: () => g.visible, color: 0x30fff0, intensity: 2.5, distance: 3})
  scene.add(g); return g
 }
 items.cell = cell(-10, .9, -47)
 const bench = new Kit(); bench.box(M.wood, -10, .44, -47, 1.4, .06, .8); bench.box(M.dark, -10, .2, -47, 1.3, .4, .7); bench.build(root)
 items.cell.position.y = .47
 items.spare = cell(12, BED, -21)
 items.note = new THREE.Group(); items.note.position.set(places.note[0] as number, BED, places.note[1] as number); scene.add(items.note)
 {
  const clip = new THREE.Mesh(new THREE.BoxGeometry(.24, .02, .32), new THREE.MeshStandardMaterial({color: 0xcfc6ae, roughness: .9}))
  clip.position.set(0, .05, 0); clip.rotation.y = .4; items.note.add(clip)
  const anchor = new THREE.Object3D(); anchor.position.y = .4; items.note.add(anchor)
  const note = items.note
  pool.add({kind: 'point', pos: new THREE.Vector3(), follow: anchor, on: () => note.visible, color: 0x70e8ff, intensity: .8, distance: 2})
 }
 items.tape = new THREE.Group(); items.tape.position.set(-12.5, .78, -7.15); scene.add(items.tape)
 items.tape.add(new THREE.Mesh(new THREE.BoxGeometry(.11, .02, .07), new THREE.MeshStandardMaterial({color: 0x1a1a1a, roughness: .4})))
 items.bag = new THREE.Group(); items.bag.position.set(-8.2, 0, 13); scene.add(items.bag)
 {
  const b = new THREE.Mesh(new THREE.BoxGeometry(.42, .26, .22), new THREE.MeshStandardMaterial({color: 0x7d1a12, roughness: .6})); b.position.y = .13; items.bag.add(b)
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .225), new THREE.MeshStandardMaterial({color: 0xe0dccf})); c1.position.y = .15; items.bag.add(c1)
 }
 // Munitionsschachtel auf der Werkbank im Depot: Pappschachtel mit Banderole, zwei Patronen liegen daneben
 items.ammo = new THREE.Group(); items.ammo.position.set(-5.25, .94, -43.3); items.ammo.rotation.y = .5; scene.add(items.ammo)
 {
  const card = new THREE.MeshStandardMaterial({color: 0x6e5a3a, roughness: .9}), band = new THREE.MeshStandardMaterial({color: 0xb9451f, roughness: .7, emissive: 0x2a0d04}), brass = new THREE.MeshStandardMaterial({color: 0xb08a3c, metalness: 1, roughness: .35})
  const box = new THREE.Mesh(new THREE.BoxGeometry(.13, .055, .085), card); box.position.y = .0275; box.castShadow = true; items.ammo.add(box)
  const strip = new THREE.Mesh(new THREE.BoxGeometry(.132, .02, .087), band); strip.position.y = .03; items.ammo.add(strip)
  for (const [x, z, r] of [[.11, .02, .4], [.125, -.03, 1.9]]) {const c = new THREE.Mesh(new THREE.CylinderGeometry(.0048, .0048, .028, 8), brass); c.rotation.set(Math.PI / 2, 0, r); c.position.set(x, .005, z); items.ammo.add(c)}
  const anchor = new THREE.Object3D(); anchor.position.y = .3; items.ammo.add(anchor)
  const ammo = items.ammo
  pool.add({kind: 'point', pos: new THREE.Vector3(), follow: anchor, on: () => ammo.visible, color: 0xffb070, intensity: .9, distance: 2.2})
 }
 // Material-Fundorte (#60): Spind, Kiste und Wrack bleiben stehen, nur das Bündel Teile (Rohre, Platinen, Schrauben) verschwindet
 const steelM = new THREE.MeshStandardMaterial({color: 0x5b6266, metalness: .8, roughness: .45}), boardM = new THREE.MeshStandardMaterial({color: 0x1d4a2c, roughness: .6, emissive: 0x0b2a14})
 const loot = (k: string, x: number, y: number, z: number) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = x * 1.7; scene.add(g)
  for (const [px, pz, r] of [[0, 0, .3], [.07, .05, 1.2], [-.06, .04, 2.2]]) {const c = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .32, 8), steelM); c.rotation.set(Math.PI / 2, 0, r); c.position.set(px, .02, pz); g.add(c)}
  const b = new THREE.Mesh(new THREE.BoxGeometry(.14, .012, .1), boardM); b.position.set(.02, .05, -.02); b.rotation.set(.1, .4, 0); g.add(b)
  const anchor = new THREE.Object3D(); anchor.position.y = .35; g.add(anchor)
  pool.add({kind: 'point', pos: new THREE.Vector3(), follow: anchor, on: () => g.visible, color: 0x9fe8ff, intensity: .6, distance: 1.8})
  items[k] = g
 }
 {
  const k = new Kit()
  k.box(steelM, -16.62, .95, .9, .55, 1.9, .8) // Spind an der Westwand, Tür steht offen
  k.box(steelM, -16.1, .95, 1.36, .03, 1.85, .55, .3, .9)
  k.box(M.wood, -14.6, .3, -50.95, .9, .6, .65); k.box(M.wood, -14.6, .62, -50.95, .94, .04, .69) // Ersatzteilkiste im Depot
  k.box(M.dark, 6.4, BED + .22, -44.3, 1.1, .4, .8, .3, .35) // Drohnenwrack: Rumpf, abgeknickte Ausleger
  k.box(M.dark, 5.7, BED + .1, -43.6, .9, .06, .08, .3, .8); k.box(M.dark, 7.1, BED + .25, -44.9, .9, .06, .08, .4, -.5)
  k.build(root)
 }
 loot('locker', -16.15, 0, .9); loot('crate', -14.6, .64, -50.95); loot('wreck', 6.0, BED + .02, -43.8)
 // Werkzeugkasten im Stellwerk: wird ganz mitgenommen
 items.toolbox = new THREE.Group(); items.toolbox.position.set(21.3, 0, -28.9); items.toolbox.rotation.y = .3; scene.add(items.toolbox)
 {
  const red = new THREE.MeshStandardMaterial({color: 0x9c2416, roughness: .5, metalness: .3})
  const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .22, .22), red); body.position.y = .11; items.toolbox.add(body)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(.3, .03, .03), steelM); grip.position.y = .26; items.toolbox.add(grip)
  const tb = items.toolbox
  pool.add({kind: 'point', pos: new THREE.Vector3(21.3, .5, -28.9), on: () => tb.visible, color: 0xffc890, intensity: .5, distance: 1.6})
 }
 // Schaltwarte: Haupthebel (Mitte) und je ein Hebel mit Leuchte für Archiv (links) und Pumpen (rechts) am Pult
 const lamp = (c: number) => {const m = new THREE.MeshStandardMaterial({color: 0x111111, emissive: c, emissiveIntensity: 0, roughness: .4}); m.userData.lamp = true; return m}
 // Helle Griffe, damit man die Hebel im dunklen Pult umlegen sieht
 const knobMat = new THREE.MeshStandardMaterial({color: 0xd9a632, roughness: .45}), rod = new THREE.MeshStandardMaterial({color: 0xaeb4b8, metalness: .8, roughness: .35})
 const lever = (parent: THREE.Object3D, z: number, light: THREE.MeshStandardMaterial) => {
  const base = new THREE.Mesh(new THREE.BoxGeometry(.04, .09, .12), M.dark); base.position.set(0, .62, z); parent.add(base)
  const arm = new THREE.Group(); arm.position.set(-.025, .62, z); parent.add(arm)
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .28, 8), rod); stick.position.y = .14; arm.add(stick)
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), knobMat); knob.position.y = .29; arm.add(knob)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.026, 10, 8), light); bulb.position.set(-.01, .5, z); parent.add(bulb)
  return arm
 }
 const panel = new THREE.Group(); panel.position.set(17.24, 0, -27); scene.add(panel)
 const lampArchive = lamp(0x5dff8a), lampMain = lamp(0xffa640), lampWater = lamp(0x5dff8a)
 const levers = {archive: lever(panel, -.35, lampArchive), main: lever(panel, 0, lampMain), water: lever(panel, .35, lampWater)}
 // Mast: Sendehebel am Schaltkasten, Sendeleuchte darüber
 const mastBox = new THREE.Group(); mastBox.position.set(17.56, 0, 17.28); scene.add(mastBox)
 const sendLamp = lamp(0xff5a3a)
 const sendArm = new THREE.Group(); sendArm.position.set(0, .9, -.02); mastBox.add(sendArm)
 {
  const plate = new THREE.Mesh(new THREE.BoxGeometry(.16, .16, .02), M.dark); plate.position.set(0, .9, 0); mastBox.add(plate)
  const stick = new THREE.Mesh(new THREE.BoxGeometry(.025, .12, .025), rod); stick.position.y = .06; sendArm.add(stick)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), sendLamp); bulb.position.set(0, 1.08, -.01); mastBox.add(bulb)
 }
 // Aufleuchten im Blick: jedes Objekt bekommt eigene Materialkopien, damit nur dieses heller wird
 const HL = new THREE.Color(0xffdcaa), tint = new THREE.Color()
 const glows: Record<string, {m: THREE.MeshStandardMaterial, c: THREE.Color, i: number}[]> = {}, glowV: Record<string, number> = {}
 const glowable = (k: string, ...objs: THREE.Object3D[]) => {
  const list = glows[k] ||= []
  for (const o of objs) o.traverse((m: any) => {if (m.isMesh && m.material?.emissive && !m.material.userData.lamp) {m.material = m.material.clone(); list.push({m: m.material, c: m.material.emissive.clone(), i: m.material.emissiveIntensity})}})
 }
 for (const k of ['cell', 'spare', 'note', 'tape', 'bag', 'ammo', 'locker', 'crate', 'wreck', 'toolbox']) glowable(k, items[k])
 glowable('gate', gate); glowable('grid', panel); glowable('tower', mastBox)
 // Ankerpunkte für den Hinweis am Objekt (Name und Taste)
 const anchors: Record<string, THREE.Vector3> = {
  elena: new THREE.Vector3(places.elena[0] as number, 1.85, places.elena[1] as number), gate: new THREE.Vector3(-10, 1.9, -39.8),
  cell: new THREE.Vector3(-10, 1.25, -47), spare: new THREE.Vector3(12, BED + .8, -21), grid: new THREE.Vector3(17.25, 1.25, -27),
  tower: new THREE.Vector3(17.4, 1.35, 17.28), note: new THREE.Vector3(places.note[0] as number, BED + .45, places.note[1] as number),
  tape: new THREE.Vector3(-12.5, 1.05, -7.15), bag: new THREE.Vector3(-8.2, .6, 13), ammo: new THREE.Vector3(-5.25, 1.2, -43.3),
  locker: new THREE.Vector3(-16.15, .5, .9), crate: new THREE.Vector3(-14.6, 1, -50.95), wreck: new THREE.Vector3(6.2, BED + .6, -44), toolbox: new THREE.Vector3(21.3, .55, -28.9), bench: new THREE.Vector3(-5, 1.25, -44.4),
 }
 const ease = (a: number, b: number, k: number) => a + (b - a) * k
 let flick = 0, cellLift = 0, spareLift = 0, gateHold = 0
 return {
  items, gate, anchors,
  // act: focus = Ziel im Blick, hold = gehaltene Aktion mit Fortschritt v (0…1), calm = reduzierte Bewegung
  update(dt: number, t: number, s: any, vis: (k: string) => boolean, act = {focus: '', hold: '', v: 0, calm: false}) {
   const k6 = Math.min(1, dt * 6), held = (k: string) => act.hold === k ? act.v : 0
   // Tor ruckelt beim Halten an und hebt sich ein Stück, nach dem Öffnen rollt es ganz hoch
   gateHold = ease(gateHold, held('gate'), k6)
   gate.position.y += ((s.open ? 3.9 : gateHold * .32) - gate.position.y) * Math.min(1, dt * (s.open ? 1.2 : 8))
   gate.position.x = -10 + (!s.open && gateHold > .02 && !act.calm ? Math.sin(t * 47) * .006 * gateHold : 0)
   for (const k in items) items[k].visible = vis(k)
   flick -= dt
   if (flick < 0) {room.intensity = Math.random() < .12 ? 1.5 : 9; flick = .05 + Math.random() * .4}
   console.intensity = s.grid ? 0 : 1.1 + held('grid') * 1.5
   // Mast: Warnlicht blinkt beim Senden schneller, Hebel legt sich um
   const send = held('tower')
   mastLight.intensity = Math.sin(t * (2.2 + send * 12)) > .6 ? 10 : 0
   sendArm.rotation.z = ease(sendArm.rotation.z, -send * 1.5, k6)
   sendLamp.emissiveIntensity = send ? (Math.sin(t * 18) > 0 ? 4 : .6) * send : 0
   // Zelle: beim Halten hört sie auf zu kreisen, hebt sich aus der Halterung und rastet am Ende hörbar aus
   cellLift = ease(cellLift, held('cell'), k6); spareLift = ease(spareLift, held('spare'), k6)
   items.cell.rotation.y += dt * .5 * (1 - cellLift); items.spare.rotation.y -= dt * .4 * (1 - spareLift)
   items.cell.position.y = .47 + cellLift * .16 + (cellLift > .85 && !act.calm ? Math.sin(t * 60) * .004 : 0)
   items.spare.position.y = BED + spareLift * .16
   // Schaltwarte: Haupthebel folgt dem Halten, Leuchten blinken beim Hochfahren; nach der Wahl liegen die Leitungshebel um
   const boot = s.grid ? 1 : held('grid'), on = (k: string) => s.grid === k || s.grid === 'both' ? 1 : 0
   // Aus: zum Spieler geneigt, ein: aufrecht (weiter nach hinten verschwände der Griff im Pult)
   levers.main.rotation.z = ease(levers.main.rotation.z, .75 - boot * .9, k6)
   levers.archive.rotation.z = ease(levers.archive.rotation.z, .75 - on('archive') * .9, k6)
   levers.water.rotation.z = ease(levers.water.rotation.z, .75 - on('water') * .9, k6)
   lampMain.emissiveIntensity = s.grid ? 2.5 : boot >= 1 ? 2.5 : boot > 0 ? (Math.sin(t * 14) > 0 ? 3 : .3) : .15
   lampArchive.emissiveIntensity = on('archive') * 3; lampWater.emissiveIntensity = on('water') * 3
   // Dezentes Aufleuchten des Ziels im Blick (beim Halten etwas stärker)
   for (const k in glows) {
    const want = act.focus === k ? .7 + held(k) * .6 : 0
    const v = glowV[k] = ease(Math.max(0, glowV[k] || 0), want, k6)
    if (v < .001 && !want) {if (glowV[k] !== -1) {for (const g of glows[k]) {g.m.emissive.copy(g.c); g.m.emissiveIntensity = g.i} glowV[k] = -1} continue}
    const pulse = act.calm ? 1 : .82 + .18 * Math.sin(t * 3.6)
    for (const g of glows[k]) {g.m.emissive.copy(g.c).multiplyScalar(g.i).add(tint.copy(HL).multiplyScalar(v * pulse * .045)); g.m.emissiveIntensity = 1}
   }
  },
 }
}

function label(text: string, fg: string, bg: string) {
 const c = document.createElement('canvas'); c.width = 512; c.height = 128
 const g = c.getContext('2d')!
 g.fillStyle = bg; g.fillRect(0, 0, 512, 128)
 g.fillStyle = fg; g.font = 'bold 78px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 70)
 // Abrieb
 for (let i = 0; i < 400; i++) {g.fillStyle = `rgba(40,40,36,${Math.random() * .5})`; g.fillRect(Math.random() * 512, Math.random() * 128, 2 + Math.random() * 8, 1 + Math.random() * 3)}
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

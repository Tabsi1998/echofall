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
 const console = pool.add({kind: 'point', pos: new THREE.Vector3(17, 1.3, -27), color: 0x40f0e6, intensity: 3, distance: 4})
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
 let flick = 0
 return {
  items, gate,
  update(dt: number, t: number, s: any, vis: (k: string) => boolean) {
   gate.position.y += ((s.open ? 3.9 : 0) - gate.position.y) * Math.min(1, dt * 1.2)
   for (const k in items) items[k].visible = vis(k)
   flick -= dt
   if (flick < 0) {room.intensity = Math.random() < .12 ? 1.5 : 9; flick = .05 + Math.random() * .4}
   console.intensity = s.grid ? 0 : 3
   mastLight.intensity = Math.sin(t * 2.2) > .6 ? 10 : 0
   items.cell.rotation.y = t * .5; items.spare.rotation.y = -t * .4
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

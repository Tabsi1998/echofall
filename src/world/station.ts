import * as THREE from 'three'
import {Kit, lattice} from '../render/kit'
import {pbr, wet, paintTexture} from '../render/materials'
import {BED, tracks, height} from '../sim'

// Materialbibliothek der Station. Texturen: Poly Haven (CC0), siehe public/CREDITS.md.
export function stationMaterials() {
 const M = {
  pavers: pbr('square_concrete_pavers', {wet: .5, normal: 1.2, color: 0x8c8f90}),
  gravel: pbr('rocky_gravel', {wet: .18, normal: 1.6, color: 0x8a8680}),
  concrete: pbr('concrete_wall_004', {wet: .0, color: 0x9a9a96}),
  edge: pbr('concrete_wall_004', {color: 0xb5b3ac}),
  asphalt: pbr('worn_asphalt', {wet: .55, color: 0x7b7f82}),
  ground: pbr('brown_mud_leaves_01', {wet: .3, color: 0x7d7b70}),
  rust: pbr('rusty_metal_02', {metal: 1, color: 0xa09a94}),
  steel: pbr('rusty_painted_metal', {metal: 1, color: 0x56606a, normal: .8}),
  dark: pbr('rusty_painted_metal', {metal: 1, color: 0x2c3236, normal: .8}),
  plaster: pbr('worn_mossy_plasterwall', {color: 0xa29d94}),
  plasterIn: pbr('plastered_wall_04', {color: 0x8e8a82}),
  roof: pbr('grey_roof_tiles', {color: 0x5d6266}),
  tin: pbr('rusty_corrugated_iron', {metal: 1, color: 0x8c8682}),
  shutter: pbr('painted_metal_shutter', {metal: 1, color: 0x7d8a80}),
  wood: pbr('weathered_planks', {color: 0x5a4c40}),
  sleeper: pbr('weathered_planks', {color: 0x3c332c, normal: 1.4}),
  tiles: pbr('dirty_tiles', {color: 0x8a8680}),
  floor: pbr('old_wooden_floor_02', {color: 0x6a5c50}),
  glass: new THREE.MeshStandardMaterial({color: 0x0b1015, roughness: .06, metalness: .9, envMapIntensity: 1.2}),
  broken: new THREE.MeshStandardMaterial({color: 0x050607, roughness: .9}),
  line: new THREE.MeshStandardMaterial({color: 0xc9c2a8, roughness: .7}),
  warm: new THREE.MeshStandardMaterial({color: 0x281a0c, emissive: 0xffb15a, emissiveIntensity: 4}),
  windowLit: new THREE.MeshStandardMaterial({color: 0x1d140a, emissive: 0xff9a45, emissiveIntensity: 1.4}),
  cyan: new THREE.MeshStandardMaterial({color: 0x0a1a1c, emissive: 0x2fe6e0, emissiveIntensity: 2.5}),
  red: new THREE.MeshStandardMaterial({color: 0x200404, emissive: 0xff2a10, emissiveIntensity: 6}),
  wire: new THREE.MeshStandardMaterial({color: 0x23282a, roughness: .5, metalness: .8}),
  insulator: new THREE.MeshStandardMaterial({color: 0x5b3524, roughness: .35}),
  cream: new THREE.MeshStandardMaterial({color: 0x9c9070, roughness: .7, metalness: .1}),
  coach: new THREE.MeshStandardMaterial({map: paintTexture('#6e2620', .55, 1024, 7), roughness: .7, metalness: .25}),
  coach2: new THREE.MeshStandardMaterial({map: paintTexture('#5c6a52', .65, 1024, 11), roughness: .75, metalness: .2}),
  boxcar: new THREE.MeshStandardMaterial({map: paintTexture('#5a3a26', .8, 1024, 19), roughness: .85, metalness: .2}),
 }
 for (const k of ['gravel', 'ground'] as const) (M[k] as any).envMapIntensity = .5
 return M
}
export type Mats = ReturnType<typeof stationMaterials>

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function buildStation(root: THREE.Object3D, M: Mats) {
 const kit = new Kit()
 ground(root, M)
 // Bahnsteig mit Kante, Sicherheitslinie, Entwässerungsrinne
 kit.box(M.pavers, -6.15, -.6, -5, 5.7, 1.2, 58, 2.4)
 kit.box(M.edge, -3.25, -.575, -5, .5, 1.12, 58, 1.2)
 kit.box(M.line, -3.72, .002, -5, .08, .006, 58)
 kit.box(M.concrete, -3.02, -.9, -5, .06, .5, 58, 2)
 kit.box(M.dark, -8.85, -.02, -5, .22, .05, 58, 1)
 const ramp = Math.atan2(.75, 6)
 kit.box(M.pavers, -6, -.375 - .6, 27, 6, 1.2, 6.05, 2.4, 0, ramp)
 // Westhof und Nordbereich (Asphalt), Depotvorplatz
 kit.box(M.asphalt, -16.5, -.3, -11, 15, .6, 90, 4)
 kit.box(M.asphalt, -6.05, -.3, -45, 5.9, .6, 22, 4)
 // Gleisfeld: Schotterbett, Gleise mit Schwellen
 kit.box(M.gravel, 5.5, -1.05, -5, 17, .6, 180, 1.6)
 for (const x of tracks) {
  const shoulder = new THREE.Shape([new THREE.Vector2(-1.9, 0), new THREE.Vector2(1.9, 0), new THREE.Vector2(1.35, .16), new THREE.Vector2(-1.35, .16)])
  const g = new THREE.ExtrudeGeometry(shoulder, {depth: 180, bevelEnabled: false})
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6)
  kit.add(M.gravel, g, new THREE.Matrix4().makeTranslation(x, BED - .02, -95))
 }
 rails(root, kit, M)
 canopy(root, kit, M)
 building(kit, M)
 depot(kit, M)
 signalBox(kit, M)
 catenary(kit, M)
 const coaches = train(kit, M)
 mast(kit, M)
 village(kit, M)
 fences(kit, M)
 kit.build(root)
 return {coaches}
}

// Gelände: folgt der Spielhöhe, außerhalb sanfte Hügel zum Wald hin.
function ground(root: THREE.Object3D, M: Mats) {
 const size = 520, n = 130
 const g = new THREE.PlaneGeometry(size, size, n, n); g.rotateX(-Math.PI / 2)
 const p = g.attributes.position, uv = g.attributes.uv
 for (let i = 0; i < p.count; i++) {
  const x = p.getX(i), z = p.getZ(i)
  const inside = Math.max(Math.abs(x - 2) - 26, Math.abs(z + 10) - 52, 0)
  const corridor = Math.abs(x - 5.5) < 9 ? 1 : 0
  let y = height(Math.max(-23.9, Math.min(23.9, x)), Math.max(-55.9, Math.min(33.9, z))) - .04
  if (corridor && (z < -56 || z > 34)) y = BED - .04
  y += (Math.sin(x * .07) * Math.cos(z * .05) * 2.4 + Math.sin(x * .021 + z * .017) * 4) * Math.min(1, inside / 40) * (1 - corridor * .9)
  y += Math.min(1, inside / 60) * inside * .09 * (1 - corridor)
  p.setY(i, y)
  uv.setXY(i, x / 3.2, z / 3.2)
 }
 g.computeVertexNormals()
 const mesh = new THREE.Mesh(g, M.ground)
 mesh.receiveShadow = true
 root.add(mesh)
}

function rails(root: THREE.Object3D, kit: Kit, M: Mats) {
 // Schienenprofil (Fuß, Steg, Kopf) als Extrusion
 const s = new THREE.Shape()
 s.moveTo(-.075, 0); s.lineTo(.075, 0); s.lineTo(.075, .012); s.lineTo(.012, .03); s.lineTo(.01, .12); s.lineTo(.036, .13)
 s.lineTo(.036, .172); s.lineTo(-.036, .172); s.lineTo(-.036, .13); s.lineTo(-.01, .12); s.lineTo(-.012, .03); s.lineTo(-.075, .012); s.closePath()
 const profile = new THREE.ExtrudeGeometry(s, {depth: 180, bevelEnabled: false, curveSegments: 1})
 const top = BED + .14
 for (const x of tracks) for (const side of [-1, 1]) kit.add(M.rust, profile, new THREE.Matrix4().makeTranslation(x + side * .7525, top, -95))
 // Schwellen: Holz, leicht unregelmäßig, einzelne fehlen
 const sleeper = new THREE.BoxGeometry(2.6, .15, .25)
 const count = tracks.length * 270
 const inst = new THREE.InstancedMesh(sleeper, M.sleeper, count)
 const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
 let i = 0, seed = 5
 const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
 for (const x of tracks) for (let k = 0; k < 270; k++) {
  if (r() < .03) continue
  e.set((r() - .5) * .02, (r() - .5) * .06, (r() - .5) * .03); q.setFromEuler(e)
  m.compose(V(x + (r() - .5) * .05, top - .07 + (r() - .5) * .02, -95 + k * .66), q, V(1, 1, 1))
  inst.setMatrixAt(i++, m)
 }
 inst.count = i; inst.castShadow = false; inst.receiveShadow = true
 root.add(inst)
}

// Bahnsteigdach: gusseiserne Stützen, Konsolen, geneigtes Dach, Rinne, Fallrohre
function canopy(root: THREE.Object3D, kit: Kit, M: Mats) {
 for (let z = -30; z <= 24; z += 6) {
  kit.cyl(M.dark, -4.1, 1.8, z, .1, 3.6, 12)
  kit.cyl(M.dark, -4.1, .12, z, .2, .24, 12, .2, 0, 0)
  kit.cyl(M.dark, -4.1, 3.55, z, .12, .2, 12, .2)
  // gebogene Konsole aus Segmenten
  for (const [dir, len] of [[1, 1.4], [-1, 4.6]] as const) {
   let px = -4.1, py = 3.2
   for (let i = 1; i <= 6; i++) {
    const t = i / 6, nx = -4.1 + dir * len * t, ny = 3.2 + Math.sin(t * Math.PI / 2) * .65 + (dir < 0 ? t * .25 : -t * .2)
    kit.beam(M.dark, V(px, py, z), V(nx, ny, z), .045, 6); px = nx; py = ny
   }
  }
  kit.beam(M.dark, V(-4.1, 3.6, z), V(-2.7, 3.72, z), .06, 4, true)
  kit.beam(M.dark, V(-4.1, 3.6, z), V(-9, 4.55, z), .07, 4, true)
  kit.cyl(M.dark, -2.7, 1.9, z + .3, .045, 3.8, 8)
 }
 // Dachfläche: Wellblech oben, Bretter unten
 const roofLen = 59, slope = Math.atan2(4.6 - 3.95, 6.6)
 kit.box(M.tin, -5.9, 4.32, -3.5, 6.75, .05, roofLen, 1.2, 0, 0, -slope)
 kit.box(M.wood, -5.9, 4.24, -3.5, 6.7, .06, roofLen, 1.6, 0, 0, -slope)
 for (let x = -8.6; x < -2.8; x += 1.1) kit.box(M.dark, x, 4.12 - (x + 8.6) * .1, -3.5, .07, .14, roofLen, 2)
 kit.cyl(M.rust, -2.62, 3.92, -3.5, .09, roofLen, 10, .09, Math.PI / 2)
 kit.box(M.dark, -2.6, 3.8, -3.5, .04, .25, roofLen, 2)
}

// Bahnhofsgebäude West mit begehbarem Wartungsraum (z -8…2)
function building(kit: Kit, M: Mats) {
 const x0 = -17, x1 = -9, z0 = -8, z1 = 14, H = 7.6
 // Außenwände mit Türöffnung zum Bahnsteig
 kit.box(M.plaster, x1, H / 2, (z0 - 2.7) / 2, .3, H, -2.7 - z0, 2.2)
 kit.box(M.plaster, x1, H / 2, (-1.3 + z1) / 2, .3, H, z1 + 1.3, 2.2)
 kit.box(M.plaster, x1, (H + 2.4) / 2 + .0, -2, .3, H - 2.4, 1.4, 2.2)
 kit.box(M.plaster, (x0 + x1) / 2, H / 2, z0, x1 - x0, H, .3, 2.2)
 kit.box(M.plaster, (x0 + x1) / 2, H / 2, z1, x1 - x0, H, .3, 2.2)
 kit.box(M.plaster, x0, H / 2, (z0 + z1) / 2, .3, H, z1 - z0, 2.2)
 kit.box(M.plasterIn, (x0 + x1) / 2, 1.6, 2, x1 - x0 - .3, 3.2, .25, 2.2)
 kit.box(M.concrete, x1 + .2, .25, 3, .14, .5, 22, 1)
 // Sockel, Gesims
 kit.box(M.concrete, x1 + .16, 3.35, 3, .2, .18, 22.3, 1)
 kit.box(M.concrete, x1 + .2, H - .1, 3, .3, .3, 22.4, 1)
 // Satteldach
 const ridge = 2.8, half = (x1 - x0) / 2 + .5, ang = Math.atan2(ridge, half)
 for (const s of [-1, 1]) kit.box(M.roof, (x0 + x1) / 2 + s * half / 2, H + ridge / 2, 3, Math.hypot(half, ridge), .12, z1 - z0 + 1, 1.6, 0, 0, -s * ang)
 for (const z of [z0, z1]) {
  const tri = new THREE.Shape([new THREE.Vector2(-half + .5, 0), new THREE.Vector2(half - .5, 0), new THREE.Vector2(0, ridge - .25)])
  const g = new THREE.ExtrudeGeometry(tri, {depth: .3, bevelEnabled: false})
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.2, uv.getY(i) / 2.2)
  kit.add(M.plaster, g, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, H, z - .15))
 }
 kit.cyl(M.rust, x1 + .35, H - .2, 3, .045, 1.2, 6)
 // Fenster (Ostfassade): Erdgeschoss und Obergeschoss
 const win = (z: number, y: number, w: number, h: number, lit = false, broken = false) => {
  kit.box(broken ? M.broken : lit ? M.windowLit : M.glass, x1 + .17, y, z, .04, h, w)
  kit.box(M.concrete, x1 + .2, y - h / 2 - .06, z, .16, .1, w + .25)
  for (const dz of [-w / 2, 0, w / 2]) kit.box(M.dark, x1 + .2, y, z + dz, .05, h, .06)
  kit.box(M.dark, x1 + .2, y + .2, z, .05, .05, w)
 }
 win(-5.6, 1.7, 1.5, 1.7, true); win(5, 1.7, 1.5, 1.7, false, true); win(9.5, 1.7, 1.5, 1.7)
 for (const z of [-5.6, -1, 3.6, 8.2, 12]) win(z, 5.4, 1.2, 1.6, z === 8.2, z === -1)
 // Türrahmen und offener Türflügel
 kit.box(M.dark, x1 + .18, 1.2, -2.75, .12, 2.4, .1); kit.box(M.dark, x1 + .18, 1.2, -1.25, .12, 2.4, .1); kit.box(M.dark, x1 + .18, 2.42, -2, .12, .12, 1.6)
 kit.box(M.wood, x1 - .65, 1.15, -2.68, 1.3, 2.3, .05, 1, .0)
 // Wartungsraum innen: Boden, Decke, Leitungen
 kit.box(M.tiles, (x0 + x1) / 2, .01, (z0 + 2) / 2, x1 - x0 - .3, .02, 9.7, 1.2)
 kit.box(M.plasterIn, (x0 + x1) / 2, 3.2, (z0 + 2) / 2, x1 - x0 - .3, .12, 9.7, 2)
 kit.box(M.plasterIn, x1 - .16, 1.6, -5.35, .02, 3.2, 5.3, 2)
 kit.box(M.plasterIn, (x0 + x1) / 2, 1.6, z0 + .16, x1 - x0, 3.2, .02, 2)
 kit.box(M.plasterIn, x0 + .16, 1.6, -3, .02, 3.2, 10, 2)
 kit.cyl(M.rust, -16.6, 1.6, -3, .05, 3.2, 8)
 kit.beam(M.rust, V(-16.6, 2.9, -7.7), V(-9.4, 2.9, -7.7), .04, 6)
 kit.box(M.dark, -10.2, 1.6, -7.75, .5, .7, .18)
 kit.box(M.cyan, -10.2, 1.7, -7.65, .12, .08, .02)
 // Uhrturm-Dachreiter
 kit.box(M.plaster, -13, H + 3.4, 3, 2.2, 2.2, 2.2, 2)
 kit.cyl(M.roof, -13, H + 5.5, 3, 1.55, 2.2, 4, .02, 0, 0, Math.PI / 4)
}

// Depot 07: Lokschuppen aus Wellblech mit Rolltor (bewegt sich in view.ts)
function depot(kit: Kit, M: Mats) {
 const x0 = -16, x1 = -4.6, z0 = -52, z1 = -40, H = 6.2
 kit.box(M.tin, x0, H / 2, (z0 + z1) / 2, .2, H, z1 - z0, 1.6)
 kit.box(M.tin, x1, H / 2, (z0 + z1) / 2, .2, H, z1 - z0, 1.6)
 kit.box(M.tin, (x0 + x1) / 2, H / 2, z0, x1 - x0, H, .2, 1.6)
 kit.box(M.tin, (x0 - 12) / 2 + 0, H / 2, z1, 4, H, .2, 1.6)
 kit.box(M.tin, (-8 + x1) / 2, H / 2, z1, x1 + 8, H, .2, 1.6)
 kit.box(M.tin, -10, (H + 4.3) / 2, z1, 4, H - 4.3, .2, 1.6)
 for (const s of [-1, 1]) kit.box(M.tin, (x0 + x1) / 2 + s * 2.9, H + .9, (z0 + z1) / 2, 6.1, .08, z1 - z0 + .6, 1.6, 0, 0, -s * .3)
 for (let z = z0; z <= z1; z += 4) for (const x of [x0 + .2, x1 - .2]) kit.box(M.dark, x, H / 2, z, .2, H, .2)
 kit.box(M.dark, -10, 4.4, z1 + .1, 4.4, .25, .4)
 kit.box(M.dark, -12.1, 2.2, z1 + .12, .18, 4.4, .25); kit.box(M.dark, -7.9, 2.2, z1 + .12, .18, 4.4, .25)
 kit.box(M.concrete, (x0 + x1) / 2, .02, (z0 + z1) / 2, x1 - x0, .04, z1 - z0, 2)
 // Werkbank, Regale, Leuchtröhren
 kit.box(M.wood, -5, .9, -44, 1, .08, 3); kit.box(M.dark, -5, .45, -44, .9, .9, 2.9)
 for (const z of [-49, -50.5]) kit.box(M.dark, -15.2, 1.4, z, .8, 2.8, 1.2)
 for (const z of [-43, -47, -51]) kit.box(M.cyan, -10, H - .3, z, .12, .05, 1.6)
 // Gleis ins Depot (Rest)
 kit.box(M.dark, -10, .02, -46, 2.4, .03, 11)
}

// Stellwerk: Klinkersockel, verglaste Kanzel
function signalBox(kit: Kit, M: Mats) {
 const cx = 19.5, cz = -27
 kit.box(M.plaster, cx, 1.6, -30, 5, 3.2, .3, 2); kit.box(M.plaster, cx, 1.6, -24, 5, 3.2, .3, 2); kit.box(M.plaster, 22, 1.6, cz, .3, 3.2, 6, 2)
 kit.box(M.plaster, 17, 1.6, -29.2, .3, 3.2, 1.6, 2); kit.box(M.plaster, 17, 1.6, -24.8, .3, 3.2, 1.6, 2); kit.box(M.plaster, 17, 2.8, cz, .3, .8, 2.8, 2)
 kit.box(M.dark, cx, 3.3, cz, 5.6, .2, 6.6)
 kit.box(M.glass, cx, 4.4, cz, 5.2, 2, 6.2)
 for (let i = 0; i < 6; i++) kit.box(M.dark, 16.92 + i * 1.03, 4.4, -23.86, .07, 2, .07)
 kit.box(M.roof, cx, 5.55, cz, 6.4, .18, 7.4, 2)
 kit.box(M.concrete, cx, .01, cz, 5, .02, 6, 2)
 // Schaltpult hinter der Tür
 kit.box(M.dark, 17.7, .55, cz, .9, 1.1, 2.2)
 kit.box(M.cyan, 17.25, 1.05, cz, .02, .18, 1.6)
 kit.box(M.warm, 17.25, .8, cz - .7, .02, .05, .05); kit.box(M.red, 17.25, .8, cz + .7, .02, .05, .05)
}

function catenary(kit: Kit, M: Mats) {
 const ys = 5.6
 for (const z of [-75, -45, -15, 15, 45]) {
  lattice(kit, M.steel, -2.3, z, 8, .55, .32, 1.05, .028)
  lattice(kit, M.steel, 14.4, z, 8, .55, .32, 1.05, .028)
  // Querträger als Fachwerk
  for (const y of [7.1, 7.8]) kit.beam(M.steel, V(-2.3, y, z), V(14.4, y, z), .045, 4, true)
  for (let x = -2.3, i = 0; x < 14.3; x += .9, i++) kit.beam(M.steel, V(x, 7.1, z), V(x + .9, 7.8, z), .022, 4, true)
  for (const x of tracks) {
   kit.beam(M.steel, V(x, 7.1, z), V(x, ys + .5, z), .03, 6)
   kit.cyl(M.insulator, x, ys + .7, z, .07, .35, 10)
  }
 }
 // Fahrdraht und Tragseil mit Hängern
 for (const x of tracks) {
  kit.beam(M.wire, V(x, ys, -95), V(x, ys, 85), .009, 4)
  for (let z = -75; z < 45; z += 30) {
   let prev = V(x, ys + 1.0, z)
   for (let i = 1; i <= 10; i++) {
    const t = i / 10, sag = Math.sin(t * Math.PI) * .55
    const p = V(x, ys + 1.0 - sag, z + t * 30)
    kit.beam(M.wire, prev, p, .007, 4); prev = p
    if (i < 10) kit.beam(M.wire, p, V(x, ys, p.z), .003, 3)
   }
  }
 }
}

// Abgestellter Zug auf Gleis 3: zwei Personenwagen, ein Güterwagen
function train(kit: Kit, M: Mats) {
 const x = tracks[2], railTop = BED + .172
 const coaches: THREE.Vector3[] = []
 const coach = (z0: number, len: number, mat: THREE.Material, seed: number) => {
  const floor = railTop + .95, w = 2.85, h = 2.75
  kit.box(mat, x, floor + h / 2, z0 + len / 2, w, h, len, 3)
  // gewölbtes Dach
  const roof = new THREE.Shape(); roof.moveTo(-w / 2, 0); roof.quadraticCurveTo(-w / 2, .5, 0, .55); roof.quadraticCurveTo(w / 2, .5, w / 2, 0); roof.closePath()
  const g = new THREE.ExtrudeGeometry(roof, {depth: len, bevelEnabled: false, curveSegments: 6})
  kit.add(M.dark, g, new THREE.Matrix4().makeTranslation(x, floor + h, z0))
  let s = seed
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let z = z0 + 1.6; z < z0 + len - 1.4; z += 1.55) for (const side of [-1, 1]) {
   const broken = r() < .3
   const sx = x + side * (w / 2 + .01)
   kit.box(broken ? M.broken : M.glass, sx - side * .035, floor + 1.65, z, .02, .92, 1.1)
   // Fensterrahmen leicht erhaben, Regenleiste darüber
   kit.box(M.steel, sx + side * .012, floor + 2.13, z, .035, .05, 1.24)
   kit.box(M.steel, sx + side * .012, floor + 1.17, z, .035, .05, 1.24)
   for (const dz of [-.6, .6]) kit.box(M.steel, sx + side * .012, floor + 1.65, z + dz, .035, 1.0, .05)
   kit.box(M.dark, sx + side * .03, floor + 2.24, z, .05, .04, 1.3)
  }
  for (const z of [z0 + .9, z0 + len - .9]) for (const side of [-1, 1]) {
   kit.box(M.dark, x + side * (w / 2 + .02), floor + 1.2, z, .03, 2.2, .9)
   kit.box(M.glass, x + side * (w / 2 + .035), floor + 1.75, z, .02, .6, .5)
   for (const dz of [-.52, .52]) kit.cyl(M.steel, x + side * (w / 2 + .09), floor + .9, z + dz, .018, 1.3, 6)
   for (let i = 0; i < 3; i++) kit.box(M.steel, x + side * (w / 2 - .1), floor - .25 - i * .27, z, .32, .04, .55)
  }
  // Zierstreifen, Längsträger, Faltenbalg an den Wagenenden
  for (const side of [-1, 1]) {
   kit.box(M.cream, x + side * (w / 2 + .015), floor + 1.04, z0 + len / 2, .02, .1, len - 2.2, 3)
   kit.box(M.steel, x + side * (w / 2 + .02), floor + 2.4, z0 + len / 2, .04, .06, len, 3)
  }
  for (const z of [z0 - .15, z0 + len + .15]) kit.box(M.dark, x, floor + 1.25, z, 1.4, 2.3, .3, 1)
  // Untergestell, Drehgestelle, Räder auf Schienenhöhe
  kit.box(M.dark, x, floor - .25, z0 + len / 2, 2.3, .4, len - 1, 2)
  for (const bz of [z0 + 3.2, z0 + len - 3.2]) {
   kit.box(M.rust, x, railTop + .5, bz, 2.1, .35, 2.8, 1)
   for (const dz of [-1.05, 1.05]) for (const side of [-1, 1]) {
    kit.cyl(M.rust, x + side * .7525, railTop + .46, bz + dz, .46, .14, 18, .46, 0, Math.PI / 2)
    kit.cyl(M.dark, x + side * .62, railTop + .46, bz + dz, .14, .2, 10, .14, 0, Math.PI / 2)
   }
   kit.box(M.dark, x, railTop + .46, bz, 1.7, .12, .12)
  }
  coaches.push(V(x, floor, z0 + len / 2))
 }
 coach(-10.8, 22.4, M.coach, 3)
 coach(12, 22.4, M.coach2, 9)
 // Güterwagen
 const fz = -30, flen = 11.8, floor = railTop + .9
 kit.box(M.boxcar, x, floor + 1.5, fz + flen / 2, 2.8, 3, flen, 2.5)
 for (let z = fz + .5; z < fz + flen; z += 1.2) for (const side of [-1, 1]) kit.box(M.dark, x + side * 1.42, floor + 1.5, z, .05, 3, .08)
 kit.box(M.dark, x, floor + 3.05, fz + flen / 2, 3, .12, flen + .2)
 kit.box(M.broken, x - 1.42, floor + 1.4, -21, .04, 2.4, 2.2)
 kit.box(M.dark, x, floor - .25, fz + flen / 2, 2.3, .4, flen - .6)
 for (const bz of [fz + 2.2, fz + flen - 2.2]) for (const side of [-1, 1]) kit.cyl(M.rust, x + side * .7525, railTop + .46, bz, .46, .14, 18, .46, 0, Math.PI / 2)
 return coaches
}

// Funkmast Südost mit Fundament, Antennen, Flugwarnlicht
function mast(kit: Kit, M: Mats) {
 kit.box(M.concrete, 19, .3, 16, 2.6, .6, 2.6, 1.2)
 lattice(kit, M.steel, 19, 16, 24, 2, .5, 1.4, .04)
 for (const y of [17, 20, 23]) {kit.cyl(M.dark, 19.4, y, 16.5, .55, .15, 18, .55, Math.PI / 2 - .2)}
 kit.cyl(M.steel, 19, 25.5, 16, .03, 3, 6)
 kit.box(M.red, 19, 27, 16, .18, .18, .18)
 kit.box(M.dark, 17.2, .7, 17.6, 1, 1.4, .6)
 kit.box(M.cyan, 17.2, 1, 17.29, .5, .08, .02)
}

// Ferne Ortschaft mit Kirchturm als Landmarke im Nordosten
function village(kit: Kit, M: Mats) {
 let s = 21
 const r = () => (s = (s * 16807) % 2147483647) / 2147483647
 for (let i = 0; i < 26; i++) {
  const x = 36 + r() * 90, z = -70 - r() * 110, w = 7 + r() * 5, d = 9 + r() * 5, h = 5 + r() * 4, ry = (r() - .5) * .5
  if (Math.hypot(x - 70, z + 120) < 12) continue
  const y0 = (x - 30) * .06
  kit.box(M.plaster, x, y0 + h / 2, z, w, h, d, 2.5, ry)
  for (const sgn of [-1, 1]) kit.box(M.roof, x + Math.cos(ry) * sgn * w / 4, y0 + h + 1.3, z - Math.sin(ry) * sgn * w / 4, w / 2 * 1.15, .15, d + .6, 2, ry, 0, -sgn * .62)
  if (r() < .35) kit.box(M.windowLit, x + Math.cos(ry) * (w / 2 + .02), y0 + h * .45, z - Math.sin(ry) * (w / 2 + .02), .04, .9, 1, 1, ry)
 }
 const cx = 70, cz = -120, y0 = 2.4
 kit.box(M.plaster, cx, y0 + 6, cz, 10, 12, 22, 3)
 kit.box(M.roof, cx - 3.2, y0 + 14, cz, 7.5, .2, 23, 2, 0, 0, .78); kit.box(M.roof, cx + 3.2, y0 + 14, cz, 7.5, .2, 23, 2, 0, 0, -.78)
 kit.box(M.plaster, cx, y0 + 13, cz + 13, 5, 26, 5, 3)
 kit.cyl(M.roof, cx, y0 + 30, cz + 13, 3.6, 8, 8, .05)
 kit.cyl(M.dark, cx, y0 + 35, cz + 13, .06, 2.5, 4)
 kit.box(M.windowLit, cx, y0 + 20, cz + 10.48, 1.2, 1.2, .04)
}

function fences(kit: Kit, M: Mats) {
 for (const x of [-23.6, 23.6]) for (let z = -55; z < 34; z += 2.5) {
  kit.cyl(M.rust, x, .7, z, .035, 1.4, 6)
  if ((z * 7) % 5 < 4) kit.beam(M.wire, V(x, 1.2, z), V(x, 1.25, z + 2.5), .008, 3)
  kit.beam(M.wire, V(x, .6, z), V(x, .55, z + 2.5), .008, 3)
 }
}

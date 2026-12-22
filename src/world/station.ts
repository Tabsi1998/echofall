import * as THREE from 'three'
import {Kit, lattice} from '../render/kit'
import {pbr, wet, paintTexture, weathered} from '../render/materials'
import {BED, tracks, terrain, COACH} from '../sim'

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
  coach: new THREE.MeshStandardMaterial({...weathered('#6e2620', {rust: .6, peel: .7, seed: 7}), roughness: 1, metalness: .25}),
  coach2: new THREE.MeshStandardMaterial({...weathered('#5c6a52', {rust: .7, peel: .5, seed: 11}), roughness: 1, metalness: .2}),
  // Innenraum des begehbaren Wagens: Polster, Wandverkleidung, Glassplitter
  seat: new THREE.MeshStandardMaterial({map: paintTexture('#2f3b33', .25, 512, 23), roughness: .95}),
  lining: new THREE.MeshStandardMaterial({map: paintTexture('#8a8270', .35, 512, 29), roughness: .8}),
  shard: new THREE.MeshStandardMaterial({color: 0x1a2228, roughness: .04, metalness: .6, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false}),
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
  let y = terrain(Math.max(-23.9, Math.min(23.9, x)), Math.max(-55.9, Math.min(33.9, z))) - .04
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
 // Wellblech mit echter Welle (25 cm), von oben und von unten sichtbar
 {
  const wave = .25, per = 4, n = Math.round(roofLen / wave) * per, w = 6.75, pos: number[] = [], uv: number[] = [], top: number[] = [], under: number[] = []
  for (let i = 0; i <= n; i++) {
   const z = -roofLen / 2 + i * roofLen / n, y = Math.sin(i / per * Math.PI * 2) * .028
   for (const x of [-w / 2, w / 2]) {pos.push(x, y, z); uv.push(x / 1.2, z / 1.2)}
   if (i < n) {const k = i * 2; top.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); under.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)}
  }
  const place = new THREE.Matrix4().makeRotationZ(-slope).setPosition(-5.9, 4.32, -3.5)
  for (const index of [top, under]) {
   const g = new THREE.BufferGeometry()
   g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals()
   kit.add(M.tin, g, place)
  }
 }
 // Zierblende an der Traufe: gezackte Bretter, wie an alten Bahnsteigdächern
 {
  const tooth = .32, board = new THREE.Shape(); board.moveTo(0, 0)
  for (let z = 0; z < roofLen - .01; z += tooth) {board.lineTo(z + .02, -.2); board.lineTo(z + tooth / 2, -.36); board.lineTo(z + tooth - .02, -.2)}
  board.lineTo(roofLen, -.2); board.lineTo(roofLen, 0); board.closePath()
  kit.add(M.wood, new THREE.ExtrudeGeometry(board, {depth: .03, bevelEnabled: false}), new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-2.5, 3.9, -3.5 - roofLen / 2))
 }
 for (let x = -8.6; x < -2.8; x += 1.1) kit.box(M.dark, x, 4.12 - (x + 8.6) * .1, -3.5, .07, .14, roofLen, 2)
 kit.cyl(M.rust, -2.62, 3.92, -3.5, .09, roofLen, 10, .09, Math.PI / 2)
}

type Opening = {u: number, y: number, w: number, h: number, kind: 'lit' | 'dark' | 'broken' | 'door', cap?: boolean}
// Fassade mit Tiefe statt glatter Platte: Die Mauer wird um die Öffnungen herum gebaut, Fenster sitzen in der Laibung.
// Dazu Steingewände, Sohlbank, Sockel, Gurt- und Traufgesims mit Zahnschnitt, Lisenen.
// axis: Richtung der Wandnormalen, at: Lage der Wandmitte, a0…a1: Verlauf entlang der Wand, out: +1/-1 = Außenseite.
function facade(kit: Kit, M: Mats, axis: 'x' | 'z', at: number, a0: number, a1: number, H: number, out: number, ops: Opening[], pilasters: number[]) {
 const T = .3, face = T / 2
 // u = entlang der Wand, n = aus der Wand heraus (ab Wandmitte)
 const B = (mat: THREE.Material, u: number, y: number, n: number, du: number, h: number, dn: number, uv = 1.2) =>
  axis === 'x' ? kit.box(mat, at + out * n, y, u, dn, h, du, uv) : kit.box(mat, u, y, at + out * n, du, h, dn, uv)
 const cuts = [...new Set([a0, a1, ...ops.flatMap(o => [o.u - o.w / 2, o.u + o.w / 2])])].sort((a, b) => a - b)
 for (let i = 0; i < cuts.length - 1; i++) {
  const s = cuts[i], e = cuts[i + 1], mid = (s + e) / 2
  let y = 0
  for (const o of ops.filter(o => Math.abs(mid - o.u) < o.w / 2).sort((a, b) => a.y - b.y)) {
   const lo = o.y - o.h / 2
   if (lo > y + .001) B(M.plaster, mid, (y + lo) / 2, 0, e - s, lo - y, T, 2.2)
   y = o.y + o.h / 2
  }
  B(M.plaster, mid, (y + H) / 2, 0, e - s, H - y, T, 2.2)
 }
 for (const o of ops) {
  const top = o.y + o.h / 2, bot = o.y - o.h / 2
  // Gewände und Sturz aus Stein, im Erdgeschoss mit Verdachung
  for (const s of [-1, 1]) B(M.edge, o.u + s * (o.w / 2 + .09), o.y, face + .025, .18, o.h, .05)
  B(M.edge, o.u, top + .13, face + .03, o.w + .46, .26, .06)
  if (o.cap) {B(M.edge, o.u, top + .3, face + .07, o.w + .6, .08, .14); B(M.edge, o.u, top + .37, face + .04, o.w + .5, .06, .08)}
  if (o.kind === 'door') continue
  B(M.edge, o.u, bot - .06, face + .06, o.w + .36, .12, .2); B(M.edge, o.u, bot - .16, face + .02, o.w + .2, .08, .06)
  // Fenster in der Laibung: Rahmen, Kreuz, Scheibe dahinter
  const n = -.02
  for (const s of [-1, 1]) {B(M.dark, o.u + s * (o.w / 2 - .035), o.y, n, .07, o.h, .09); B(M.dark, o.u, o.y + s * (o.h / 2 - .035), n, o.w, .07, .09)}
  B(M.dark, o.u, o.y, n, .06, o.h, .07); B(M.dark, o.u, o.y + o.h * .18, n, o.w, .05, .07)
  B(o.kind === 'broken' ? M.broken : o.kind === 'lit' ? M.windowLit : M.glass, o.u, o.y, n - .03, o.w, o.h, .02)
 }
 // Sockel, an Türen unterbrochen
 let s0 = a0 - .25
 for (const d of [...ops.filter(o => o.kind === 'door').sort((a, b) => a.u - b.u), null]) {
  const e = d ? d.u - d.w / 2 - .18 : a1 + .25
  B(M.concrete, (s0 + e) / 2, .45, face + .05, e - s0, .9, .1, 1); B(M.concrete, (s0 + e) / 2, .93, face + .03, e - s0, .06, .06, 1)
  if (d) s0 = d.u + d.w / 2 + .18
 }
 const L = a1 - a0 + .5, c = (a0 + a1) / 2
 B(M.edge, c, 3.3, face + .05, L, .16, .1); B(M.edge, c, 3.41, face + .08, L + .1, .07, .16)
 B(M.edge, c, H - .42, face + .04, L, .14, .08); B(M.edge, c, H - .2, face + .09, L + .1, .14, .18); B(M.edge, c, H - .06, face + .13, L + .2, .12, .26)
 for (let u = a0 + .1; u < a1; u += .36) B(M.edge, u, H - .31, face + .07, .14, .1, .12)
 for (const u of pilasters) {
  B(M.plaster, u, (.96 + H - .49) / 2, face + .035, .55, H - 1.45, .07, 2.2)
  B(M.edge, u, 1.05, face + .05, .65, .18, .1); B(M.edge, u, H - .58, face + .05, .65, .18, .1)
 }
}

// Bahnhofsgebäude West mit begehbarem Wartungsraum (z -8…2)
function building(kit: Kit, M: Mats) {
 const x0 = -17, x1 = -9, z0 = -8, z1 = 14, H = 7.6
 // Fassaden mit Tiefe: Ost (Bahnsteig) mit Tür, West (Hof), zwei Giebel
 const up = [-5.6, -1, 3.6, 8.2, 12]
 facade(kit, M, 'x', x1, z0, z1, H, 1, [
  {u: -2, y: 1.2, w: 1.4, h: 2.4, kind: 'door', cap: true},
  {u: -5.6, y: 1.98, w: 1.4, h: 1.6, kind: 'lit', cap: true}, {u: 5, y: 1.98, w: 1.4, h: 1.6, kind: 'broken', cap: true}, {u: 9.5, y: 1.98, w: 1.4, h: 1.6, kind: 'dark', cap: true},
  ...up.map(u => ({u, y: 5.4, w: 1.15, h: 1.7, kind: u === 8.2 ? 'lit' : u === -1 ? 'broken' : 'dark'} as Opening)),
 ], [-3.7, 1.3, 6.6, 10.75])
 facade(kit, M, 'x', x0, z0, z1, H, -1, [
  {u: -3, y: 1.98, w: 1.4, h: 1.6, kind: 'dark', cap: true}, {u: 5, y: 1.98, w: 1.4, h: 1.6, kind: 'dark', cap: true}, {u: 9.5, y: 1.98, w: 1.4, h: 1.6, kind: 'broken', cap: true},
  ...up.map(u => ({u, y: 5.4, w: 1.15, h: 1.7, kind: u === 3.6 ? 'broken' : 'dark'} as Opening)),
 ], [-4.35, .9, 7.2, 10.75])
 facade(kit, M, 'z', z0, x0, x1, H, -1, [{u: -13, y: 5.4, w: 1.15, h: 1.7, kind: 'dark'}], [-15, -11])
 facade(kit, M, 'z', z1, x0, x1, H, 1, [{u: -13, y: 5.4, w: 1.15, h: 1.7, kind: 'dark'}, {u: -13, y: 1.98, w: 1.4, h: 1.6, kind: 'broken', cap: true}], [-15, -11])
 kit.box(M.plasterIn, (x0 + x1) / 2, 1.6, 2, x1 - x0 - .3, 3.2, .25, 2.2)
 // Eckquader: abwechselnd lang und kurz, stehen 5 cm vor
 for (const [cx, sx] of [[x0, -1], [x1, 1]]) for (const [cz, sz] of [[z0, -1], [z1, 1]]) for (let y = 1.16, i = 0; y < H - .6; y += .42, i++) {
  const dx = i % 2 ? .62 : .36, dz = i % 2 ? .36 : .62
  kit.box(M.edge, cx + sx * (.2 - dx / 2), y, cz + sz * (.2 - dz / 2), dx, .37, dz, 1.2)
 }
 // Satteldach
 const ridge = 2.8, half = (x1 - x0) / 2 + .5, ang = Math.atan2(ridge, half)
 for (const s of [-1, 1]) kit.box(M.roof, (x0 + x1) / 2 + s * half / 2, H + ridge / 2, 3, Math.hypot(half, ridge), .12, z1 - z0 + 1, 1.6, 0, 0, -s * ang)
 for (const z of [z0, z1]) {
  const tri = new THREE.Shape([new THREE.Vector2(-half + .5, 0), new THREE.Vector2(half - .5, 0), new THREE.Vector2(0, ridge - .25)])
  const g = new THREE.ExtrudeGeometry(tri, {depth: .3, bevelEnabled: false})
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.2, uv.getY(i) / 2.2)
  kit.add(M.plaster, g, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, H, z - .15))
 }
 // Dach: Firstkappe, Sparrenköpfe unter der Traufe, Rinnen, Fallrohre an der Hofseite, Kamine
 const cx = (x0 + x1) / 2, zc = (z0 + z1) / 2
 kit.cyl(M.roof, cx, H + ridge + .05, zc, .13, z1 - z0 + 1.1, 8, .13, Math.PI / 2)
 for (const s of [-1, 1]) {
  for (let z = z0 - .2; z <= z1 + .21; z += .8) kit.box(M.wood, cx + s * (half - .3), H + .3 * Math.tan(ang) - .13, z, .62, .11, .08, 1, 0, 0, -s * ang)
  kit.cyl(M.rust, cx + s * (half + .07), H - .07, zc, .085, z1 - z0 + 1, 10, .085, Math.PI / 2)
  for (let z = z0; z <= z1; z += 2.75) kit.box(M.dark, cx + s * (half - .05), H - .12, z, .3, .03, .04)
 }
 for (const z of [z0 + .55, z1 - .55]) {
  const gx = x0 - half + (x1 - x0) / 2 - .07
  kit.beam(M.rust, V(gx, H - .1, z), V(x0 - .28, H - .75, z), .05, 8)
  kit.cyl(M.rust, x0 - .28, (H - .75) / 2 + .1, z, .05, H - .95, 8)
  kit.beam(M.rust, V(x0 - .28, .2, z), V(x0 - .5, .04, z), .05, 8)
  for (const y of [1.2, 3.1, 5.2]) kit.box(M.dark, x0 - .24, y, z, .16, .05, .13)
 }
 for (const [x, z, h] of [[-11, -3.5, 2.1], [-15, 9.5, 1.9]]) {
  const base = H + ridge - Math.abs(x - cx) * Math.tan(ang)
  kit.box(M.concrete, x, base + h / 2 - .4, z, .7, h + .8, .7, 1); kit.box(M.edge, x, base + h + .04, z, .9, .1, .9, 1.2)
  for (const dz of [-.16, .16]) kit.cyl(M.rust, x, base + h + .3, z + dz, .1, .45, 8, .12)
 }
 // Türrahmen und offener Türflügel
 kit.box(M.dark, x1, 1.2, -2.66, .14, 2.4, .08); kit.box(M.dark, x1, 1.2, -1.34, .14, 2.4, .08); kit.box(M.dark, x1, 2.36, -2, .14, .08, 1.4)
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
 // Drei kleine, gedimmte Anzeigen über den Hebeln statt eines grellen Streifens: das Pult muss lesbar bleiben
 const dim = M.cyan.clone(); dim.emissiveIntensity *= .16
 for (const dz of [-.35, 0, .35]) kit.box(dim, 17.25, 1.08, cz + dz, .02, .1, .24)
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
 openCoach(kit, M, railTop) // z -10,8…11,6, begehbar (#23)
 coach(12, 22.4, M.coach2, 9)
 coaches.unshift(V(COACH.x, COACH.floor, (COACH.z0 + COACH.z1) / 2))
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

// Freie Abschnitte von a bis b ohne die Lücken holes ([von, bis])
function spans(a: number, b: number, holes: number[][]) {
 const out: number[][] = []
 let at = a
 for (const [h0, h1] of [...holes].sort((p, q) => p[0] - q[0])) {if (h0 > at) out.push([at, h0]); at = Math.max(at, h1)}
 if (b > at) out.push([at, b])
 return out
}
// Begehbarer Personenwagen (#23): Wände mit echten Öffnungen, zerbrochene Scheiben mit Splittern,
// Türen mit Trittstufen (Höhen wie height() in sim.ts), Sitzreihen, Gepäckablage, Verkleidung, Pfützen.
function openCoach(kit: Kit, M: Mats, railTop: number) {
 const {x, z0, z1, w, floor, doors, door, step} = COACH, h = 2.75, len = z1 - z0, zc = (z0 + z1) / 2, t = .08
 let s = 3
 const r = () => (s = (s * 16807) % 2147483647) / 2147483647
 const sill = 1.17, top = 2.13, win = .55
 const windows: number[] = []
 for (let z = z0 + 1.6; z < z1 - 1.4; z += 1.55) if (!doors.some(d => Math.abs(z - d) < door + win + .1)) windows.push(z)
 const doorHoles = doors.map(d => [d - door, d + door]), winHoles = windows.map(z => [z - win, z + win])
 // Boden, Bodenbelag, Untergestell
 kit.box(M.dark, x, floor - .06, zc, w, .12, len, 2)
 kit.box(M.floor, x, floor + .004, zc, w - 2 * t, .008, len - 2 * t, 1.2)
 kit.box(M.dark, x, floor - .3, zc, 2.3, .36, len - 1, 2)
 for (const side of [-1, 1]) {
  const wx = x + side * (w / 2 - t / 2), ix = x + side * (w / 2 - t - .01)
  for (const [a, b] of spans(z0, z1, doorHoles)) {
   kit.box(M.coach, wx, floor + sill / 2, (a + b) / 2, t, sill, b - a, 3)                      // Brüstung
   kit.box(M.lining, ix, floor + .5, (a + b) / 2, .015, .9, b - a, 1.5)                        // Verkleidung innen
  }
  for (const [a, b] of spans(z0, z1, [...doorHoles, ...winHoles])) kit.box(M.coach, wx, floor + (sill + top) / 2, (a + b) / 2, t, top - sill, b - a, 3)
  kit.box(M.coach, wx, floor + (top + h) / 2, zc, t, h - top, len, 3)                            // Fensterband oben
  kit.box(M.cream, x + side * (w / 2 + .005), floor + 1.04, zc, .01, .1, len - 2.2, 3)            // Zierstreifen
  kit.box(M.steel, x + side * (w / 2 + .02), floor + 2.4, zc, .04, .06, len, 3)
  // Fenster: Rahmen, Regenleiste, Scheibe heil, gesprungen oder herausgebrochen mit Splittern im Rahmen
  for (const z of windows) {
   const ox = x + side * (w / 2 + .012)
   kit.box(M.steel, ox, floor + top, z, .035, .05, 2 * win + .1)
   kit.box(M.steel, ox, floor + sill, z, .035, .05, 2 * win + .1)
   for (const dz of [-win, win]) kit.box(M.steel, ox, floor + (sill + top) / 2, z + dz, .035, top - sill, .05)
   kit.box(M.dark, x + side * (w / 2 + .03), floor + top + .1, z, .05, .04, 2 * win + .2)
   kit.box(M.lining, ix, floor + sill + .02, z, .2, .03, 2 * win, 1)                            // Fensterbank innen
   const state = r()
   if (state < .4) kit.box(M.glass, wx, floor + (sill + top) / 2, z, .012, top - sill, 2 * win)
   else {
    // Splitter: spitze Dreiecke von den Rahmenkanten nach innen
    for (let k = 0; k < 5; k++) {
     const edge = k % 4, along = (r() - .5) * 2 * win * .8, depth = .12 + r() * .3, wide = .08 + r() * .14
     const tri = new THREE.Shape([new THREE.Vector2(-wide / 2, 0), new THREE.Vector2(wide / 2, 0), new THREE.Vector2((r() - .5) * .05, depth)])
     const g = new THREE.ShapeGeometry(tri)
     const m = new THREE.Matrix4(), y0 = floor + (edge === 0 ? sill : edge === 1 ? top : (sill + top) / 2 + along * .6)
     const zz = edge < 2 ? z + along : z + (edge === 2 ? -win : win)
     const rot = edge === 0 ? 0 : edge === 1 ? Math.PI : edge === 2 ? Math.PI / 2 : -Math.PI / 2
     m.makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(rot)).setPosition(wx, y0, zz)
     kit.add(M.shard, g, m)
    }
    // Scherben innen auf dem Boden, darunter eine Pfütze vom hereinwehenden Regen
    for (let k = 0; k < 6; k++) kit.box(M.shard, x + side * (w / 2 - .25 - r() * .5), floor + .012, z + (r() - .5) * 1.2, .04 + r() * .06, .004, .03 + r() * .06, 1, r() * 3)
    if (state > .75) kit.box(M.glass, x + side * (w / 2 - .45), floor + .009, z, .7, .002, .9 + r() * .5)
   }
   // Rostläufer unter dem Fenster
   if (r() < .7) kit.box(M.rust, x + side * (w / 2 + .002), floor + sill - .3, z + (r() - .5) * .8, .004, .55 + r() * .4, .04 + r() * .05, .5)
  }
  // Türen: Öffnung mit Rahmen, Schiebetür halb offen außen, Griffstangen, zwei Trittstufen
  for (const d of doors) {
   const ox = x + side * (w / 2 + .012)
   for (const dz of [-door, door]) kit.box(M.steel, ox, floor + top / 2, d + dz, .04, top, .06)
   kit.box(M.steel, ox, floor + top, d, .04, .06, 2 * door + .06)
   kit.box(M.dark, x + side * (w / 2 + .05), floor + 1.06, d + door * 1.15, .03, 2.1, 2 * door * .9)  // Türblatt, aufgeschoben
   kit.box(M.glass, x + side * (w / 2 + .068), floor + 1.7, d + door * 1.15, .01, .55, .5)
   for (const dz of [-door - .08, door + .08]) kit.cyl(M.steel, x + side * (w / 2 + .09), floor + .9, d + dz, .018, 1.3, 6)
   kit.box(M.steel, x + side * (w / 2 + step / 2), floor - .37 - .025, d, step, .05, 2 * door, 1)
   kit.box(M.steel, x + side * (w / 2 + step * 1.5), floor - .74 - .025, d, step, .05, 2 * door, 1)
   for (const dz of [-door + .03, door - .03]) kit.box(M.dark, x + side * (w / 2 + step), floor - .4, d + dz, 2 * step, .8, .03)
  }
 }
 // Stirnwände mit geschlossener Übergangstür, Faltenbalg, Puffer
 for (const [ez, dir] of [[z0, 1], [z1, -1]]) {
  kit.box(M.coach, x, floor + h / 2, ez + dir * t / 2, w, h, t, 3)
  kit.box(M.lining, x, floor + 1.05, ez + dir * (t + .01), .75, 2.05, .02, 1)
  kit.box(M.dark, x, floor + 1.25, ez - dir * .15, 1.4, 2.3, .3, 1)
  for (const bx of [-.85, .85]) kit.cyl(M.rust, x + bx, floor - .35, ez - dir * .35, .17, .5, 10, .17, Math.PI / 2)
 }
 // Decke: Dachwölbung, Deckenplatten, erloschene Leuchten, Gepäckablagen
 const roof = new THREE.Shape(); roof.moveTo(-w / 2, 0); roof.quadraticCurveTo(-w / 2, .5, 0, .55); roof.quadraticCurveTo(w / 2, .5, w / 2, 0); roof.closePath()
 kit.add(M.dark, new THREE.ExtrudeGeometry(roof, {depth: len, bevelEnabled: false, curveSegments: 6}), new THREE.Matrix4().makeTranslation(x, floor + h, z0))
 kit.box(M.lining, x, floor + h - .02, zc, w - 2 * t, .02, len - 2 * t, 1.5)
 for (let z = z0 + 2; z < z1 - 1.5; z += 3.1) kit.box(M.cream, x, floor + h - .05, z, .5, .04, .9)
 for (const side of [-1, 1]) {
  kit.box(M.steel, x + side * 1.1, floor + 1.98, zc, .02, .02, len - 1.4)
  kit.box(M.steel, x + side * .82, floor + 1.98, zc, .02, .02, len - 1.4)
  for (let z = z0 + 1; z < z1 - .8; z += .5) kit.box(M.steel, x + side * .96, floor + 1.98, z, .3, .012, .012)
 }
 // Sitzreihen: Paare einander zugewandt (Lehne abwechselnd vorn und hinten), einige aufgerissen
 COACH.seats.forEach((z, i) => {
  const back = i % 2 ? 1 : -1
  for (const side of [-1, 1]) {
   const sx = x + side * .855
   kit.box(M.seat, sx, floor + .44, z, .86, .1, .46, .5)
   kit.box(M.seat, sx, floor + .78, z + back * .22, .86, .62, .08, .5, 0, back * -.12)
   kit.box(M.dark, sx, floor + .2, z, .7, .38, .05)
   if (r() < .25) kit.box(M.lining, sx + (r() - .5) * .4, floor + .5, z, .3, .02, .25, .4, r()) // herausgerissene Polsterung
  }
 })
 // Liegengebliebenes: Zeitungen, eine Tasche, Laub
 for (let k = 0; k < 8; k++) kit.box(M.line, x + (r() - .5) * .5, floor + .01, z0 + 2 + r() * (len - 4), .3, .004, .22, 1, r() * 3)
 kit.box(M.boxcar, x - .9, floor + .6, -2.6, .5, .25, .3)
 // Drehgestelle: Rahmen, Federn, Radsätze, Bremsklötze
 for (const bz of [z0 + 3.2, z1 - 3.2]) {
  kit.box(M.rust, x, railTop + .62, bz, 2.1, .2, 2.8, 1)
  for (const side of [-1, 1]) {
   kit.box(M.rust, x + side * .95, railTop + .48, bz, .1, .28, 3, 1)
   for (const dz of [-.45, .45]) kit.cyl(M.dark, x + side * .95, railTop + .72, bz + dz, .07, .2, 8)
   for (const dz of [-1.05, 1.05]) {
    kit.cyl(M.rust, x + side * .7525, railTop + .46, bz + dz, .46, .14, 18, .46, 0, Math.PI / 2)
    kit.cyl(M.dark, x + side * .62, railTop + .46, bz + dz, .14, .2, 10, .14, 0, Math.PI / 2)
    kit.box(M.dark, x + side * 1.02, railTop + .46, bz + dz, .12, .22, .22)
    kit.box(M.rust, x + side * .76, railTop + .5, bz + dz - Math.sign(dz) * .5, .1, .3, .08)
   }
  }
  for (const dz of [-1.05, 1.05]) kit.cyl(M.dark, x, railTop + .46, bz + dz, .06, 1.7, 8, .06, 0, Math.PI / 2)
 }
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

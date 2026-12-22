import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as THREE from 'three'
import {Tree} from 'ez-tree-src'
import {shared} from '../render/materials'
import {instanceScene} from '../render/kit'
import {BED, tracks, height, terrain, walls, props, COACH} from '../sim'
import {Profile} from '../render/quality'

let seed = 91
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

// Wind: Vertexverschiebung nach Höhe, für Gras und Nadeln.
function windy(m: THREE.Material, amount: number, key: string) {
 m.onBeforeCompile = s => {
  s.uniforms.uTime = shared.uTime
  s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
   {
    vec4 wp = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
     wp = instanceMatrix * wp;
    #endif
    wp = modelMatrix * wp;
    float k = max(position.y, 0.) * ${amount.toFixed(3)};
    transformed.x += sin(uTime * 1.7 + wp.x * .35 + wp.z * .2) * k + sin(uTime * 4.1 + wp.z) * k * .25;
    transformed.z += cos(uTime * 1.3 + wp.z * .3) * k * .6;
   }`)
 }
 m.customProgramCacheKey = () => 'wind' + key
}

// Grasbüschel: gebogene Halme mit Farbverlauf, als InstancedMesh.
function grassClump(blades = 14) {
 const pos: number[] = [], col: number[] = [], idx: number[] = []
 const base = new THREE.Color(0x2b3320), tipGreen = new THREE.Color(0x6d7a45), tipDry = new THREE.Color(0x9c8a5a)
 for (let b = 0; b < blades; b++) {
  const a = rnd() * Math.PI * 2, r = rnd() * .16, h = .35 + rnd() * .55, lean = .15 + rnd() * .35, w = .012 + rnd() * .014
  const ox = Math.cos(a) * r, oz = Math.sin(a) * r, dx = Math.cos(a + rnd() - .5), dz = Math.sin(a + rnd() - .5)
  const tip = tipGreen.clone().lerp(tipDry, rnd())
  const start = pos.length / 3, seg = 4
  for (let i = 0; i <= seg; i++) {
   const t = i / seg, bend = t * t * lean
   const cx = ox + dx * bend, cz = oz + dz * bend, y = h * t * (1 - t * .1)
   const ww = w * (1 - t * .85)
   pos.push(cx - dz * ww, y, cz + dx * ww, cx + dz * ww, y, cz - dx * ww)
   const c = base.clone().lerp(tip, Math.pow(t, .8))
   col.push(c.r, c.g, c.b, c.r, c.g, c.b)
   if (i < seg) {const k = start + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)}
  }
 }
 const g = new THREE.BufferGeometry()
 g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
 g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
 g.setIndex(idx); g.computeVertexNormals()
 return g
}

const coach = [COACH.x, (COACH.z0 + COACH.z1) / 2, COACH.w + 1.2, COACH.z1 - COACH.z0] // auch nicht durch den Wagenboden oder auf die Trittstufen
const free = (x: number, z: number, pad = .4) => ![...walls, ...props, coach].some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + pad && Math.abs(z - b) < d / 2 + pad)

export function vegetation(root: THREE.Object3D, profile: Profile, props: Record<string, THREE.Object3D>) {
 // Gras: Gleisfeld (zwischen Schwellen, dünn), Damm (dicht), Bahnsteigfugen, Hofränder, Waldrand
 const mat = new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide, roughness: .85})
 windy(mat, .09, 'grass')
 const spots: THREE.Matrix4[] = []
 const add = (x: number, y: number, z: number, s: number) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)), new THREE.Vector3(s, s * (.7 + rnd() * .6), s))
  spots.push(m)
 }
 const n = profile.grass
 for (let i = 0; i < 2600 * n; i++) {const x = -2.8 + rnd() * 16.5, z = -90 + rnd() * 170; if (free(x, z, .2)) add(x, BED - .02 + (tracks.some(t => Math.abs(x - t) < 1.4) ? .14 : 0), z, .5 + rnd() * .7)}
 for (let i = 0; i < 1800 * n; i++) {const x = 14 + rnd() * 9.5, z = -56 + rnd() * 90; if (free(x, z) && !(x > 14.7 && x < 22.2 && z > -30.2 && z < -23.8)) add(x, height(x, z), z, .8 + rnd() * .8)}
 for (let i = 0; i < 260 * n; i++) {const x = -8.9 + rnd() * 5.6, z = -34 + rnd() * 58; if (free(x, z, .3) && Math.abs(x + 4.1) > .4) add(x, .0, z, .35 + rnd() * .4)}
 for (let i = 0; i < 700 * n; i++) {const x = -23.5 + rnd() * 6, z = -55 + rnd() * 88; if (free(x, z)) add(x, 0, z, .7 + rnd() * .8)}
 for (let i = 0; i < 2600 * n; i++) {
  const a = rnd() * Math.PI * 2, r = 26 + rnd() * 30, x = 2 + Math.cos(a) * r * 1.1, z = -10 + Math.sin(a) * r * 1.6
  add(x, groundAt(x, z), z, .9 + rnd())
 }
 const grass = new THREE.InstancedMesh(grassClump(), mat, spots.length)
 spots.forEach((m, i) => grass.setMatrixAt(i, m))
 grass.castShadow = false; grass.receiveShadow = true; grass.computeBoundingSphere()
 root.add(grass)
 // Farne, Unkraut, Sträucher (Poly Haven)
 const scatter = (key: string, count: number, area: () => [number, number, number] | null, s0: number, s1: number) => {
  const src = props[key]; if (!src) return
  const list: THREE.Matrix4[] = []
  for (let i = 0; i < count; i++) {
   const p = area(); if (!p) continue
   const s = s0 + rnd() * (s1 - s0)
   list.push(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)), new THREE.Vector3(s, s, s)))
  }
  instanceScene(src, list, root, false)
 }
 const bed = (): [number, number, number] | null => {const x = -2.6 + rnd() * 16, z = -60 + rnd() * 120; return free(x, z, .3) ? [x, BED + .02, z] : null}
 const bank = (): [number, number, number] | null => {const x = 14.5 + rnd() * 9, z = -55 + rnd() * 88; return free(x, z, .6) ? [x, height(x, z), z] : null}
 const yard = (): [number, number, number] | null => {const x = -23.2 + rnd() * 5, z = -55 + rnd() * 85; return free(x, z, .6) ? [x, 0, z] : null}
 const edge = (): [number, number, number] | null => {const a = rnd() * Math.PI * 2, r = 25 + rnd() * 16; const x = 2 + Math.cos(a) * r * 1.1, z = -10 + Math.sin(a) * r * 1.6; return [x, groundAt(x, z), z]}
 scatter('weed_plant_02', Math.round(160 * n), bed, .5, 1)
 scatter('fern_02', Math.round(120 * n), bank, .8, 1.4)
 scatter('fern_02', Math.round(60 * n), yard, .7, 1.2)
 scatter('shrub_03', Math.round(70 * n), edge, .9, 1.6)
 scatter('shrub_03', Math.round(30 * n), bank, .7, 1.1)
 scatter('dry_branches_medium_01', Math.round(40 * n), edge, .8, 1.3)
 scatter('rock_moss_set_01', Math.round(24 * n), edge, .8, 1.6)
 scatter('tree_stump_01', 10, edge, .8, 1.2)
}

export function groundAt(x: number, z: number) {
 const inside = Math.max(Math.abs(x - 2) - 26, Math.abs(z + 10) - 52, 0)
 const corridor = Math.abs(x - 5.5) < 9 ? 1 : 0
 let y = terrain(Math.max(-23.9, Math.min(23.9, x)), Math.max(-55.9, Math.min(33.9, z))) - .04
 if (corridor && (z < -56 || z > 34)) y = BED - .04
 y += (Math.sin(x * .07) * Math.cos(z * .05) * 2.4 + Math.sin(x * .021 + z * .017) * 4) * Math.min(1, inside / 40) * (1 - corridor * .9)
 y += Math.min(1, inside / 60) * inside * .09 * (1 - corridor)
 return y
}

// Nadelwald: drei ez-tree-Varianten (MIT), instanziert, PBR statt Phong.
// Impostor: Baum einmal von der Seite in eine Textur rendern, fern als zwei gekreuzte Flächen zeigen.
function impostor(renderer: THREE.WebGLRenderer, lod: {bg: THREE.BufferGeometry, lg: THREE.BufferGeometry}, bark: any, leaves: any) {
 const sc = new THREE.Scene()
 sc.add(new THREE.Mesh(lod.bg, new THREE.MeshBasicMaterial({map: bark.map, color: bark.color})))
 sc.add(new THREE.Mesh(lod.lg, new THREE.MeshBasicMaterial({map: leaves.map, color: leaves.color, alphaTest: .45, side: THREE.DoubleSide})))
 const bb = new THREE.Box3().setFromObject(sc)
 const w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 1.02, h = (bb.max.y - bb.min.y) * 1.02
 const cam = new THREE.OrthographicCamera(-w / 2, w / 2, bb.max.y, bb.max.y - h, .1, 200)
 cam.position.set((bb.min.x + bb.max.x) / 2, 0, 100); cam.lookAt((bb.min.x + bb.max.x) / 2, 0, 0); cam.position.y = 0
 const rt = new THREE.WebGLRenderTarget(256, 512, {generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter})
 const prevTarget = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha(), prevTone = renderer.toneMapping
 renderer.toneMapping = THREE.NoToneMapping
 renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam)
 renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevClear, prevAlpha); renderer.toneMapping = prevTone
 const geos = [0, Math.PI / 2].map(r => new THREE.PlaneGeometry(w, h).translate(0, bb.max.y - h / 2, 0).rotateY(r))
 const geo = mergeGeometries(geos)
 const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .5, .85, n.getZ(i) * .5)
 const mat = new THREE.MeshLambertMaterial({map: rt.texture, alphaTest: .5, side: THREE.DoubleSide})
 return {geo, mat}
}

export function forest(root: THREE.Object3D, profile: Profile, renderer: THREE.WebGLRenderer) {
 // Zwei Detailstufen je Variante: nah (mit Schatten) und fern (grob, ohne Schatten).
 type LOD = {bg: THREE.BufferGeometry, lg: THREE.BufferGeometry}
 const variants: {lod: LOD[], bark: THREE.Material, leaves: THREE.Material, list: THREE.Matrix4[], h: number, imp: {geo: THREE.BufferGeometry, mat: THREE.Material}}[] = []
 const presets = ['Pine Medium', 'Pine Large', 'Pine Small']
 let bark: THREE.MeshStandardMaterial | null = null, leaves: THREE.MeshStandardMaterial | null = null
 for (let v = 0; v < 3; v++) {
  const lod: LOD[] = []
  let h = 0
  for (const far of [false, true]) {
   const t = new Tree()
   t.loadPreset(presets[v])
   t.options.seed = 1000 + v * 77
   const o = t.options as any
   o.branch.sections = far ? {0: 5, 1: 3, 2: 3, 3: 2} : {0: 8, 1: 4, 2: 3, 3: 3}
   o.branch.segments = far ? {0: 5, 1: 3, 2: 3, 3: 3} : {0: 7, 1: 4, 2: 3, 3: 3}
   if (far) {o.leaves.count = Math.round(o.leaves.count * .5); o.leaves.size *= 1.4; o.leaves.billboard = 'single'}
   t.generate(); t.updateMatrixWorld(true)
   const bb = new THREE.Box3().setFromObject(t)
   const scale = (v === 1 ? 24 : v === 0 ? 17 : 10) / (bb.max.y - bb.min.y)
   if (!bark) {
    const bm = t.branchesMesh.material as any, lm = t.leavesMesh.material as any
    bark = new THREE.MeshStandardMaterial({map: bm.map, normalMap: bm.normalMap, roughnessMap: bm.roughnessMap, color: 0x6d6458, roughness: 1})
    leaves = new THREE.MeshStandardMaterial({map: lm.map, alphaTest: .45, side: THREE.DoubleSide, color: 0x46573e, roughness: .9})
    windy(leaves, .012, 'needles')
   }
   const m = new THREE.Matrix4().makeScale(scale, scale, scale)
   lod.push({bg: t.branchesMesh.geometry.clone().applyMatrix4(m), lg: t.leavesMesh.geometry.clone().applyMatrix4(m)})
   h = bb.max.y * scale
  }
  variants.push({lod, bark: bark!, leaves: leaves!, list: [], h, imp: impostor(renderer, lod[1], bark, leaves)})
 }
 // Verteilung: Waldgürtel um das Areal, dichter im Osten (Bild: Fichten hinter dem Zug)
 const count = Math.round(520 * profile.trees)
 for (let i = 0; i < count; i++) {
  const a = rnd() * Math.PI * 2, r = 30 + Math.pow(rnd(), .7) * 120
  const x = 2 + Math.cos(a) * r * (Math.cos(a) > 0 ? .85 : 1.2), z = -10 + Math.sin(a) * r * 1.5
  if (Math.abs(x - 5.5) < 11 && (z < -70 || z > 50)) continue
  if (x > 30 && x < 130 && z < -60 && z > -190) continue
  const v = variants[rnd() < .45 ? 0 : rnd() < .6 ? 1 : 2]
  const s = .75 + rnd() * .55
  v.list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundAt(x, z) - .2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - .5) * .05, rnd() * 6.28, (rnd() - .5) * .05)), new THREE.Vector3(s, s * (.9 + rnd() * .25), s)))
 }
 // Einzelne Bäume näher am Bahnsteig für Tiefe
 for (const [x, z, s] of [[22, -8, 1], [21.5, 6, .8], [-21, 22, .9], [-22, -32, 1.1], [16, 28, .7], [23, -42, .9]] as const) variants[0].list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundAt(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, x * z, 0)), new THREE.Vector3(s, s, s)))
 // Nach Entfernung zum Spielbereich und Himmelsrichtung in Gruppen teilen (Frustum-Culling greift je Gruppe)
 const p = new THREE.Vector3()
 for (const v of variants) {
  const groups = new Map<string, THREE.Matrix4[]>()
  for (const m of v.list) {
   p.setFromMatrixPosition(m)
   const dx = Math.max(0, Math.abs(p.x) - 24), dz = Math.max(0, p.z > 34 ? p.z - 34 : -56 - p.z)
   const far = Math.hypot(dx, dz) > 26 ? 1 : 0
   const key = far + ':' + Math.floor((Math.atan2(p.z + 10, p.x) + Math.PI) / (Math.PI / 6))
   if (!groups.has(key)) groups.set(key, [])
   groups.get(key)!.push(m)
  }
  for (const [key, list] of groups) {
   const lod = v.lod[0]
   const parts: [THREE.BufferGeometry, THREE.Material][] = key[0] === '1' ? [[v.imp.geo, v.imp.mat]] : [[lod.bg, v.bark], [lod.lg, v.leaves]]
   for (const [geo, mat] of parts) {
    const im = new THREE.InstancedMesh(geo, mat, list.length)
    list.forEach((m, i) => im.setMatrixAt(i, m))
    im.castShadow = key[0] === '0'; im.receiveShadow = true; im.computeBoundingSphere()
    root.add(im)
   }
  }
 }
 return variants.reduce((n, v) => n + v.list.length, 0)
}

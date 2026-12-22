import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as THREE from 'three'
import {Tree} from 'ez-tree-src'
import {shared} from '../render/materials'
import {instanceScene} from '../render/kit'
import {BED, tracks, height, walls, props} from '../sim'
import {Profile} from '../render/quality'

let seed = 91
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

// Wind: Vertexverschiebung nach Höhe, für Gras, Nadeln, Äste und Impostoren (#38). Böen wandern als langsame Welle
// über das Gelände, uWind folgt dem Wetter. fade = [von, bis, aus]: Baum blendet zwischen zwei Kameraabständen
// gerastert aus (aus = true) bzw. ein, so wechseln Nah-Baum und Impostor ohne harten Sprung.
function windy(m: THREE.Material, amount: number, key: string, fade?: [number, number, boolean]) {
 m.onBeforeCompile = s => {
  s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind; s.uniforms.uEye = shared.uEye
  s.vertexShader = 'uniform float uTime, uWind;\nuniform vec3 uEye;\nvarying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
   {
    vec4 wp = vec4(transformed, 1.), org = vec4(0., 0., 0., 1.);
    #ifdef USE_INSTANCING
     wp = instanceMatrix * wp; org = instanceMatrix * org;
    #endif
    wp = modelMatrix * wp; org = modelMatrix * org;
    float gust = .55 + .45 * sin(uTime * .37 + wp.x * .045 + wp.z * .03) * sin(uTime * .19 - wp.z * .02);
    float k = max(position.y, 0.) * ${amount.toFixed(3)} * uWind * (.6 + gust * .8);
    transformed.x += sin(uTime * 1.7 + org.x * .35 + org.z * .2) * k + sin(uTime * 4.1 + wp.z + wp.y) * k * .25;
    transformed.z += cos(uTime * 1.3 + org.z * .3) * k * .6 + sin(uTime * 5.3 + wp.x * 2.1) * k * .08;
    vFade = ${fade ? `clamp((length(org.xyz - uEye) - ${fade[0].toFixed(1)}) / ${(fade[1] - fade[0]).toFixed(1)}, 0., 1.)` : '0.'};
   }`)
  if (fade) s.fragmentShader = 'varying float vFade;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
   {
    float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    if (${fade[2] ? 'dz < vFade' : 'dz > vFade'}) discard;
   }`)
 }
 m.customProgramCacheKey = () => 'wind' + key + (fade ? fade.join() : '')
}

// Schatten-Tiefenmaterial für den Übergangsgürtel: gleicher Wind, gleiches gerastertes Ausblenden wie das Bild
const depthCache = new Map<THREE.Material, THREE.MeshDepthMaterial>()
function fadeDepth(m: THREE.MeshStandardMaterial) {
 let d = depthCache.get(m)
 if (!d) {
  d = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: m.alphaTest, side: m.side})
  windy(d, .012, 'depth' + (m.alphaTest ? 'leaf' : 'bark'), [FADE[0], FADE[1], true])
  depthCache.set(m, d)
 }
 return d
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

const free = (x: number, z: number, pad = .4) => ![...walls, ...props].some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + pad && Math.abs(z - b) < d / 2 + pad)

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
 // Gleisfeld (#38): Büschel in unregelmäßigen Flecken, kleine Horste aus mehreren Büscheln, dichter neben den Schienen
 const patch = (x: number, z: number) => Math.max(0, Math.min(1, .5 + .45 * Math.sin(x * .83 + Math.sin(z * .11) * 2.3) * Math.sin(z * .29 + x * .17) + .25 * Math.sin(z * .053 + 1.3)))
 const bedAt = (x: number) => BED - .02 + (tracks.some(t => Math.abs(x - t) < 1.4) ? .14 : 0)
 for (let i = 0; i < 4200 * n; i++) {
  const x = -2.8 + rnd() * 16.5, z = -90 + rnd() * 170, k = patch(x, z), rail = tracks.some(t => Math.abs(Math.abs(x - t) - .75) < .25) ? .25 : 0
  if (rnd() > .15 + .7 * k + rail || !free(x, z, .2)) continue
  add(x, bedAt(x), z, .45 + rnd() * .5 + k * .35)
  if (k > .6 && rnd() < .5) for (let j = 0; j < 2 + rnd() * 3; j++) {const ax = x + (rnd() - .5) * .9, az = z + (rnd() - .5) * .9; if (free(ax, az, .2)) add(ax, bedAt(ax), az, .35 + rnd() * .55)}
 }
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
 let y = height(Math.max(-23.9, Math.min(23.9, x)), Math.max(-55.9, Math.min(33.9, z))) - .04
 if (corridor && (z < -56 || z > 34)) y = BED - .04
 y += (Math.sin(x * .07) * Math.cos(z * .05) * 2.4 + Math.sin(x * .021 + z * .017) * 4) * Math.min(1, inside / 40) * (1 - corridor * .9)
 y += Math.min(1, inside / 60) * inside * .09 * (1 - corridor)
 return y
}

// Kameraabstand in m, über den Nah-Baum und Impostor im Übergangsgürtel wechseln
const FADE = [36, 52]
// Nadelwald: drei ez-tree-Varianten (MIT), instanziert, PBR statt Phong.
// Impostor: Baum einmal von der Seite in eine Textur rendern, fern als zwei gekreuzte Flächen zeigen.
function impostor(renderer: THREE.WebGLRenderer, lod: {bg: THREE.BufferGeometry, lg: THREE.BufferGeometry}, bark: any, leaves: any, rich: boolean) {
 const sc = new THREE.Scene()
 sc.add(new THREE.Mesh(lod.bg, new THREE.MeshBasicMaterial({map: bark.map, color: bark.color})))
 sc.add(new THREE.Mesh(lod.lg, new THREE.MeshBasicMaterial({map: leaves.map, color: leaves.color, alphaTest: .45, side: THREE.DoubleSide})))
 const bb = new THREE.Box3().setFromObject(sc)
 const w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 1.02, h = (bb.max.y - bb.min.y) * 1.02
 const cam = new THREE.OrthographicCamera(-w / 2, w / 2, bb.max.y, bb.max.y - h, .1, 200)
 cam.position.set((bb.min.x + bb.max.x) / 2, 0, 100); cam.lookAt((bb.min.x + bb.max.x) / 2, 0, 0); cam.position.y = 0
 const rt = new THREE.WebGLRenderTarget(rich ? 512 : 256, rich ? 1024 : 512, {generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter})
 const prevTarget = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha(), prevTone = renderer.toneMapping
 renderer.toneMapping = THREE.NoToneMapping
 renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam)
 renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevClear, prevAlpha); renderer.toneMapping = prevTone
 // Drei statt zwei Flächen (alle 60°): von schräg wirkt der Fernbaum runder
 const geos = (rich ? [0, Math.PI / 3, Math.PI * 2 / 3] : [0, Math.PI / 2]).map(r => new THREE.PlaneGeometry(w, h).translate(0, bb.max.y - h / 2, 0).rotateY(r))
 const geo = mergeGeometries(geos)
 const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .5, .85, n.getZ(i) * .5)
 const mat = new THREE.MeshLambertMaterial({map: rt.texture, alphaTest: .5, side: THREE.DoubleSide})
 windy(mat, .012, 'impostor')
 return {geo, mat}
}

export function forest(root: THREE.Object3D, profile: Profile, renderer: THREE.WebGLRenderer) {
 // Ab Profil Hoch: feinere Nah-Bäume, schärfere Impostoren und weicher Übergang zwischen beiden (#38)
 const rich = profile.trees >= 1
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
   o.branch.sections = far ? {0: 5, 1: 3, 2: 3, 3: 2} : rich ? {0: 10, 1: 5, 2: 4, 3: 3} : {0: 8, 1: 4, 2: 3, 3: 3}
   o.branch.segments = far ? {0: 5, 1: 3, 2: 3, 3: 3} : rich ? {0: 9, 1: 5, 2: 4, 3: 3} : {0: 7, 1: 4, 2: 3, 3: 3}
   if (!far && rich) {o.leaves.count = Math.round(o.leaves.count * 1.3); o.leaves.size *= .9}
   if (far) {o.leaves.count = Math.round(o.leaves.count * .5); o.leaves.size *= 1.4; o.leaves.billboard = 'single'}
   t.generate(); t.updateMatrixWorld(true)
   const bb = new THREE.Box3().setFromObject(t)
   const scale = (v === 1 ? 24 : v === 0 ? 17 : 10) / (bb.max.y - bb.min.y)
   if (!bark) {
    const bm = t.branchesMesh.material as any, lm = t.leavesMesh.material as any
    bark = new THREE.MeshStandardMaterial({map: bm.map, normalMap: bm.normalMap, roughnessMap: bm.roughnessMap, color: 0x6d6458, roughness: 1})
    leaves = new THREE.MeshStandardMaterial({map: lm.map, alphaTest: .45, side: THREE.DoubleSide, color: 0x46573e, roughness: .9})
    windy(leaves, .012, 'needles'); windy(bark, .012, 'bark') // Stamm und Äste schwingen mit den Nadeln
   }
   const m = new THREE.Matrix4().makeScale(scale, scale, scale)
   lod.push({bg: t.branchesMesh.geometry.clone().applyMatrix4(m), lg: t.leavesMesh.geometry.clone().applyMatrix4(m)})
   h = bb.max.y * scale
  }
  variants.push({lod, bark: bark!, leaves: leaves!, list: [], h, imp: impostor(renderer, lod[1], bark, leaves, rich)})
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
   // 0 = nah, 1 = fern (Impostor), 2 = Übergangsgürtel: beide Formen, je nach Kameraabstand gerastert überblendet
   const dist = Math.hypot(dx, dz), far = rich ? (dist > 34 ? 1 : dist > 18 ? 2 : 0) : dist > 26 ? 1 : 0
   const key = far + ':' + Math.floor((Math.atan2(p.z + 10, p.x) + Math.PI) / (Math.PI / (far === 2 ? 3 : 6)))
   if (!groups.has(key)) groups.set(key, [])
   groups.get(key)!.push(m)
  }
  const fadeOut = {bark: v.bark.clone(), leaves: v.leaves.clone()}, fadeIn = v.imp.mat.clone()
  windy(fadeOut.bark, .012, 'bark', [FADE[0], FADE[1], true]); windy(fadeOut.leaves, .012, 'needles', [FADE[0], FADE[1], true]); windy(fadeIn, .012, 'impostor', [FADE[0], FADE[1], false])
  for (const [key, list] of groups) {
   const lod = v.lod[0], band = key[0] === '2'
   const parts: [THREE.BufferGeometry, THREE.Material, boolean][] = key[0] === '1' ? [[v.imp.geo, v.imp.mat, false]]
    : band ? [[lod.bg, fadeOut.bark, true], [lod.lg, fadeOut.leaves, true], [v.imp.geo, fadeIn, false]] : [[lod.bg, v.bark, true], [lod.lg, v.leaves, true]]
   for (const [geo, mat, near] of parts) {
    const im = new THREE.InstancedMesh(geo, mat, list.length)
    // Ausgeblendete Nah-Bäume werfen ihren Schatten gleich gerastert, sonst bleiben Schattenreste stehen
    if (band && near) im.customDepthMaterial = fadeDepth(mat as THREE.MeshStandardMaterial)
    list.forEach((m, i) => im.setMatrixAt(i, m))
    im.castShadow = near; im.receiveShadow = true; im.computeBoundingSphere()
    root.add(im)
   }
  }
 }
 return variants.reduce((n, v) => n + v.list.length, 0)
}

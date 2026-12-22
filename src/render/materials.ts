import * as THREE from 'three'
import {SMALL} from './tex1k'

// Gemeinsame Uniforms für Zeit, Nässe und Regen. Werden pro Bild aktualisiert.
export const shared = {
 uTime: {value: 0},
 uWet: {value: 1},
 uRain: {value: 1},
 puddleMap: {value: null as THREE.Texture | null},
}

// Texturen laden über einen eigenen Zähler: Der Start wartet darauf (texturesReady), sonst steht man bei langsamer Leitung in einer weißen Welt.
let loading = false, waiting: (() => void)[] = [], onProgress: ((n: number, total: number) => void) | null = null
const manager = new THREE.LoadingManager()
manager.onStart = () => {loading = true}
manager.onProgress = (_url, n, total) => onProgress?.(n, total)
manager.onLoad = () => {loading = false; waiting.splice(0).forEach(f => f())}
// Fertig, sobald keine Textur mehr unterwegs ist. Eine fehlende Datei hält den Start nicht auf (three meldet sie und zählt sie als erledigt).
export function texturesReady(report?: (n: number, total: number) => void) {
 onProgress = report || null
 return loading ? new Promise<void>(done => waiting.push(done)) : Promise.resolve()
}
const loader = new THREE.TextureLoader(manager)
const cache = new Map<string, THREE.Texture>()
let anisotropy = 4
export function setAnisotropy(n: number) {anisotropy = n}

// Volle Auflösung nachladen, eine Datei nach der anderen, damit das Bild nicht stockt. Kopien teilen sich die Quelle und werden mit scharf.
const full: [THREE.Texture, string][] = []
let sharp = false
export function sharpen() {
 if (sharp) return
 sharp = true
 const images = new THREE.ImageLoader(), next = () => {
  const job = full.shift()
  if (!job) return
  images.load(job[1], img => {job[0].source.data = img; job[0].source.needsUpdate = true; setTimeout(next, 120)}, undefined, () => next())
 }
 next()
}
export function tex(path: string, repeat: [number, number] = [1, 1], color = true) {
 const key = path + repeat.join('x')
 let t = cache.get(key)
 if (!t) {
  // Geladen wird zuerst die 1K-Fassung (tools/assets/build_1k.py), sharpen() tauscht später die volle Datei ein
  const small = path.replace(/(assets\/tex\/([^/]+)\/)([^/]+)$/, (all, dir, id, file) => SMALL.has(id) ? dir + '1k/' + file : all)
  const base = cache.get(path) || loader.load(small)
  if (!cache.has(path) && small !== path) full.push([base, path])
  if (!cache.has(path)) cache.set(path, base)
  t = repeat[0] === 1 && repeat[1] === 1 ? base : base.clone()
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.anisotropy = anisotropy
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.needsUpdate = true
  cache.set(key, t)
 }
 return t
}

type PBR = {
 repeat?: [number, number], color?: THREE.ColorRepresentation, rough?: number, normal?: number,
 metal?: number, wet?: number, side?: THREE.Side, triplanar?: boolean, ao?: boolean
}
// Poly-Haven-Satz aus public/assets/tex/<id>/{diff,nor_gl,rough}.webp
export function pbr(id: string, o: PBR = {}) {
 const r = o.repeat || [1, 1]
 const base = 'assets/tex/' + id + '/'
 const m = new THREE.MeshStandardMaterial({
  map: tex(base + 'diff.webp', r),
  normalMap: tex(base + 'nor_gl.webp', r, false),
  roughnessMap: tex(base + 'rough.webp', r, false),
  roughness: o.rough ?? 1,
  metalness: o.metal ?? 0,
  color: o.color ?? 0xffffff,
  side: o.side ?? THREE.FrontSide,
 })
 m.normalScale.setScalar(o.normal ?? 1)
 if (o.metal) {m.metalnessMap = tex(base + 'arm.webp', r, false)}
 if (o.wet) wet(m, o.wet)
 return m
}

// Kachelbare Pfützenmaske (Weltkoordinaten XZ), einmal erzeugt.
export function puddleTexture() {
 if (shared.puddleMap.value) return shared.puddleMap.value
 const n = 256, data = new Uint8Array(n * n * 4)
 const rnd = (x: number, y: number) => {const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s)}
 const smooth = (x: number, y: number, f: number) => {
  const X = x * f / n, Y = y * f / n, xi = Math.floor(X), yi = Math.floor(Y), xf = X - xi, yf = Y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = (a: number, b: number) => rnd((a % f + f) % f, (b % f + f) % f)
  return (w(xi, yi) * (1 - u) + w(xi + 1, yi) * u) * (1 - v) + (w(xi, yi + 1) * (1 - u) + w(xi + 1, yi + 1) * u) * v
 }
 for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
  const v = smooth(x, y, 4) * .55 + smooth(x, y, 9) * .3 + smooth(x, y, 23) * .15
  const i = (y * n + x) * 4
  data[i] = data[i + 1] = data[i + 2] = Math.round(v * 255); data[i + 3] = 255
 }
 const t = new THREE.DataTexture(data, n, n)
 t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
 t.generateMipmaps = true; t.needsUpdate = true
 shared.puddleMap.value = t
 return t
}

// Nasse Oberfläche: Grundnässe dunkelt und glättet, Pfützen werden spiegelglatt mit Regenringen.
// amount: 0..1 Pfützenanteil.
export function wet(m: THREE.MeshStandardMaterial, amount = .5, scale = .09) {
 puddleTexture()
 m.userData.wet = amount
 const prev = m.onBeforeCompile
 m.onBeforeCompile = (s, r) => {
  prev?.call(m, s, r)
  Object.assign(s.uniforms, shared, {uPuddle: {value: amount}, uPuddleScale: {value: scale}})
  s.vertexShader = 'varying vec3 vWetPos;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
   vec4 wetWorld = vec4(transformed, 1.0);
   #ifdef USE_INSTANCING
    wetWorld = instanceMatrix * wetWorld;
   #endif
   vWetPos = (modelMatrix * wetWorld).xyz;`)
  s.fragmentShader = `varying vec3 vWetPos;
   uniform float uTime, uWet, uRain, uPuddle, uPuddleScale;
   uniform sampler2D puddleMap;
   float wetHash(vec2 p){return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);}
   float ripple(vec2 p){
    vec2 c = floor(p), f = fract(p) - .5;
    float acc = 0.;
    for(int i=0;i<2;i++){
     float h = wetHash(c + float(i) * 3.7);
     float t = fract(uTime * (.7 + h * .5) + h);
     vec2 o = vec2(wetHash(c + 1.3 + float(i)), wetHash(c + 7.1 + float(i))) - .5;
     float d = length(f - o * .6);
     acc += sin((d - t * .45) * 70.) * smoothstep(.45 * t + .02, .45 * t - .05, d) * (1. - t);
    }
    return acc;
   }
  ` + s.fragmentShader
   .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    float pud = texture2D(puddleMap, vWetPos.xz * uPuddleScale).r;
    float wetMask = smoothstep(1. - uPuddle - .06, 1. - uPuddle + .06, pud) * uWet;
    float damp = uWet * .55;
    roughnessFactor = mix(roughnessFactor, roughnessFactor * .45, damp);
    roughnessFactor = mix(roughnessFactor, .035, wetMask);`)
   .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    {
     float pudN = texture2D(puddleMap, vWetPos.xz * uPuddleScale).r;
     float wm = smoothstep(1. - uPuddle - .06, 1. - uPuddle + .06, pudN) * uWet;
     vec3 flatN = normalize(nonPerturbedNormal);
     normal = normalize(mix(normal, flatN, wm));
     float e = .015;
     vec2 rp = vWetPos.xz * 2.6;
     float r0 = ripple(rp), rx = ripple(rp + vec2(e, 0.)), rz = ripple(rp + vec2(0., e));
     vec3 rippleN = normalize(vec3(-(rx - r0), 1. / (e * 18.), -(rz - r0)));
     normal = normalize(mix(normal, normalize((viewMatrix * vec4(rippleN, 0.)).xyz), wm * uRain * .55));
    }`)
   .replace('#include <color_fragment>', `#include <color_fragment>
    {
     float pudC = texture2D(puddleMap, vWetPos.xz * uPuddleScale).r;
     float wm2 = smoothstep(1. - uPuddle - .06, 1. - uPuddle + .06, pudC) * uWet;
     diffuseColor.rgb *= mix(1. - .32 * uWet, .42, wm2);
    }`)
 }
 m.customProgramCacheKey = () => 'wet' + amount + scale
 return m
}

// Höhennebel: dichter in Bodennähe, dünner oben. Ersetzt den Standardnebel aller Materialien.
let fogPatched = false
export function heightFog() {
 if (fogPatched) return
 fogPatched = true
 const C = THREE.ShaderChunk
 C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogWorld;\n#endif\n'
 C.fog_vertex = '#ifdef USE_FOG\n vFogWorld = (inverse(viewMatrix) * mvPosition).xyz;\n#endif\n'
 C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor;\n varying vec3 vFogWorld;\n #ifdef FOG_EXP2\n  uniform float fogDensity;\n #else\n  uniform float fogNear; uniform float fogFar;\n #endif\n#endif\n'
 C.fog_fragment = `#ifdef USE_FOG
  vec3 fogRay = vFogWorld - cameraPosition;
  float fogDist = length(fogRay);
  #ifdef FOG_EXP2
   float low = exp(-max(vFogWorld.y + .6, 0.) * .085);
   float fogAmt = 1. - exp(-fogDensity * fogDensity * fogDist * fogDist * (.5 + 1.4 * low));
  #else
   float fogAmt = smoothstep(fogNear, fogFar, fogDist);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogAmt, 0., 1.));
 #endif`
}

// Einfache Lack-/Rost-Textur für Fahrzeuge und Stahlbau, im Browser erzeugt.
export function paintTexture(base: string, rust = .4, size = 1024, seed = 3) {
 const c = document.createElement('canvas'); c.width = c.height = size
 const g = c.getContext('2d')!
 let s = seed
 const r = () => (s = (s * 16807) % 2147483647) / 2147483647
 g.fillStyle = base; g.fillRect(0, 0, size, size)
 // Ausbleichen in Flecken
 for (let i = 0; i < 260; i++) {
  const x = r() * size, y = r() * size, rad = 20 + r() * 120
  const grad = g.createRadialGradient(x, y, 0, x, y, rad)
  grad.addColorStop(0, `rgba(255,240,220,${.06 * r()})`); grad.addColorStop(1, 'rgba(255,240,220,0)')
  g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
 }
 // Rostflecken und Laufspuren
 for (let i = 0; i < 900 * rust; i++) {
  const x = r() * size, y = r() * size, rad = 2 + r() * 26 * rust
  const grad = g.createRadialGradient(x, y, 0, x, y, rad)
  const a = .35 + r() * .5
  grad.addColorStop(0, `rgba(${90 + r() * 40},${42 + r() * 20},${18 + r() * 10},${a})`)
  grad.addColorStop(1, 'rgba(70,35,15,0)')
  g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  if (r() < .35) {
   g.strokeStyle = `rgba(80,40,18,${.12 + r() * .2})`; g.lineWidth = 1 + r() * 3
   g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 4, y + 20 + r() * 140 * rust); g.stroke()
  }
 }
 // Schmutz unten
 const dirt = g.createLinearGradient(0, size * .6, 0, size)
 dirt.addColorStop(0, 'rgba(30,25,18,0)'); dirt.addColorStop(1, 'rgba(30,25,18,.55)')
 g.fillStyle = dirt; g.fillRect(0, 0, size, size)
 const t = new THREE.CanvasTexture(c)
 t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy
 return t
}

// Verwitterter Lack (#23): Grundfarbe mit Rost aus paintTexture, dazu abblätternde Stellen
// (heller Grundierungsrand, darunter Rost) und eine passende Rauheit: Lack glatt und nass glänzend,
// Rost und Blätterstellen stumpf, Laufspuren unter den Fenstern feucht.
export function weathered(base: string, {rust = .5, peel = .5, size = 1024, seed = 3} = {}) {
 const map = paintTexture(base, rust, size, seed)
 const c = map.image as HTMLCanvasElement, g = c.getContext('2d')!
 const rc = document.createElement('canvas'); rc.width = rc.height = size
 const q = rc.getContext('2d')!
 q.fillStyle = 'rgb(120,120,120)'; q.fillRect(0, 0, size, size) // Lack: Rauheit ~0,47
 let s = seed * 7 + 1
 const r = () => (s = (s * 16807) % 2147483647) / 2147483647
 const blob = (ctx: CanvasRenderingContext2D, x: number, y: number, rad: number, k: number) => {
  ctx.beginPath()
  for (let i = 0; i <= 14; i++) {const a = i / 14 * Math.PI * 2, d = rad * (.55 + k * Math.sin(a * 3 + x) * .25 + r() * .35); i ? ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .7) : ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .7)}
  ctx.closePath()
 }
 for (let i = 0; i < 160 * peel; i++) {
  const x = r() * size, y = r() * size, rad = 4 + r() * 30 * peel, k = r()
  g.fillStyle = 'rgba(150,146,134,.85)'; blob(g, x, y, rad * 1.18, k); g.fill() // Grundierung am Rand
  g.fillStyle = `rgba(${78 + r() * 30},${38 + r() * 14},${18 + r() * 8},.95)`; blob(g, x, y, rad, k); g.fill() // blankes, rostiges Blech
  q.fillStyle = 'rgb(235,235,235)'; blob(q, x, y, rad * 1.18, k); q.fill()
 }
 // Feuchte Laufspuren: glänzen (niedrige Rauheit), Farbe etwas dunkler
 for (let i = 0; i < 70; i++) {
  const x = r() * size, y = r() * size * .7, len = 40 + r() * 200, w = 2 + r() * 6
  const grad = q.createLinearGradient(0, y, 0, y + len); grad.addColorStop(0, 'rgba(40,40,40,.8)'); grad.addColorStop(1, 'rgba(40,40,40,0)')
  q.fillStyle = grad; q.fillRect(x, y, w, len)
  const dark = g.createLinearGradient(0, y, 0, y + len); dark.addColorStop(0, 'rgba(20,14,10,.25)'); dark.addColorStop(1, 'rgba(20,14,10,0)')
  g.fillStyle = dark; g.fillRect(x, y, w, len)
 }
 map.needsUpdate = true
 const roughnessMap = new THREE.CanvasTexture(rc)
 roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.anisotropy = map.anisotropy
 return {map, roughnessMap}
}

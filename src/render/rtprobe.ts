import * as THREE from 'three'
import {buildBVH, BVH} from './bvh'
// Raytracing-Probe (#36): Strahlverfolgung gegen eine BVH der festen Welt im WebGPU-Compute-Shader.
// Nur Messwerkzeug (ECHODEV.rt mit ?dev=1), nicht Teil der Bildpipeline: Die Probe holt sich ein eigenes
// WebGPU-Gerät neben dem WebGL-Renderer und rechnet aus der aktuellen Kamera fünf Durchgänge:
//  primary  Blickstrahl je Pixel (ersetzt im echten Einsatz der G-Puffer des Rasterers)
//  shadow   ein Schattenstrahl je Pixel zum Mond
//  refl     ein Spiegelstrahl je Pixel mit Rauheit unter der Schwelle (nasses Pflaster, Metall, Glas)
//  ssr      dieselben Pixel per Bildschirmraum-Spiegelung (64 Schritte gegen den Tiefenpuffer) zum Vergleich
//  shade    einfache Beleuchtung für das Vergleichsbild
// Bilder kommen als PNG (Daten-URL), Zeiten je Durchgang aus Zeitstempel-Abfragen (falls vorhanden) und Uhr.

const WGSL = /* wgsl */`
struct U {invVP: mat4x4f, viewProj: mat4x4f, cam: vec4f, sun: vec4f, info: vec4f}
@group(0) @binding(0) var<uniform> u: U;
// Ganzzahlen als u32-Feld statt bitcast aus f32: kleine Zahlen wären sonst Subnormale, die manche GPUs auf 0 setzen
struct Node {lo: vec3f, f0: u32, hi: vec3f, count: u32}
struct Tri {a: vec3f, col: u32, e1: vec3f, rough: f32, e2: vec3f, pad: f32}
@group(0) @binding(1) var<storage, read> nodes: array<Node>;
@group(0) @binding(2) var<storage, read> tris: array<Tri>;
@group(0) @binding(3) var<storage, read_write> gbuf: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> gid: array<u32>;
@group(0) @binding(5) var<storage, read_write> img: array<u32>;
@group(0) @binding(6) var<storage, read_write> cnt: array<atomic<u32>, 4>;
const NONE = 0xffffffffu;
const SKY = vec3f(.035, .045, .07);
struct Hit {t: f32, tri: u32}

fn slab(i: u32, o: vec3f, inv: vec3f, tmax: f32) -> f32 {
 let t0 = (nodes[i].lo - o) * inv; let t1 = (nodes[i].hi - o) * inv;
 let lo = max(max(min(t0.x, t1.x), min(t0.y, t1.y)), max(min(t0.z, t1.z), 0.0));
 let hi = min(min(max(t0.x, t1.x), max(t0.y, t1.y)), min(max(t0.z, t1.z), tmax));
 return select(1e30, lo, lo <= hi);
}
fn hitTri(j: u32, o: vec3f, d: vec3f) -> f32 {
 let a = tris[j].a; let e1 = tris[j].e1; let e2 = tris[j].e2;
 let p = cross(d, e2); let det = dot(e1, p);
 if (abs(det) < 1e-10) {return -1.0;}
 let id = 1.0 / det; let s = o - a; let uu = dot(s, p) * id;
 if (uu < 0.0 || uu > 1.0) {return -1.0;}
 let q = cross(s, e1); let v = dot(d, q) * id;
 if (v < 0.0 || uu + v > 1.0) {return -1.0;}
 return dot(e2, q) * id;
}
fn trace(o: vec3f, d: vec3f, tmax: f32, shadowRay: bool) -> Hit {
 var h = Hit(tmax, NONE);
 let inv = 1.0 / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9));
 if (slab(0u, o, inv, tmax) >= 1e30) {return h;}
 var stack: array<u32, 48>; var sp = 0u; var node = 0u;
 loop {
  let f0 = nodes[node].f0; let count = nodes[node].count;
  if (count > 0u) {
   for (var j = f0; j < f0 + count; j++) {
    let t = hitTri(j, o, d);
    if (t > 1e-3 && t < h.t) {h.t = t; h.tri = j; if (shadowRay) {return h;}}
   }
   if (sp == 0u) {break;}
   sp--; node = stack[sp]; continue;
  }
  var tl = slab(f0, o, inv, h.t); var tr = slab(f0 + 1u, o, inv, h.t);
  var n0 = f0; var n1 = f0 + 1u;
  if (tr < tl) {let x = tl; tl = tr; tr = x; n0 = f0 + 1u; n1 = f0;}
  if (tl >= 1e30) {
   if (sp == 0u) {break;}
   sp--; node = stack[sp]; continue;
  }
  node = n0;
  if (tr < 1e30) {if (sp < 48u) {stack[sp] = n1; sp++;} else {atomicAdd(&cnt[3], 1u);}}
 }
 return h;
}
fn albedo(j: u32) -> vec3f {
 let c = tris[j].col;
 return pow(vec3f(f32((c >> 16u) & 255u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.0, vec3f(2.2));
}
fn normalOf(j: u32, d: vec3f) -> vec3f {
 let n = normalize(cross(tris[j].e1, tris[j].e2));
 return select(n, -n, dot(n, d) > 0.0);
}
fn pack(c: vec3f) -> u32 {
 let s = pow(clamp(c, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)) * 255.0;
 return u32(s.r) | (u32(s.g) << 8u) | (u32(s.b) << 16u) | 0xff000000u;
}
fn light(j: u32, n: vec3f) -> vec3f {return albedo(j) * (0.2 + 0.8 * max(dot(n, u.sun.xyz), 0.0));}
fn dims() -> vec2u {return vec2u(u32(u.info.x), u32(u.info.y));}
fn rayDir(g: vec2u, s: vec2u) -> vec3f {
 let ndc = vec2f((f32(g.x) + 0.5) / f32(s.x) * 2.0 - 1.0, 1.0 - (f32(g.y) + 0.5) / f32(s.y) * 2.0);
 let p = u.invVP * vec4f(ndc, 1.0, 1.0);
 return normalize(p.xyz / p.w - u.cam.xyz);
}

@compute @workgroup_size(8, 8) fn primary(@builtin(global_invocation_id) g: vec3u) {
 let s = dims(); if (g.x >= s.x || g.y >= s.y) {return;}
 let i = g.y * s.x + g.x; let d = rayDir(g.xy, s);
 let h = trace(u.cam.xyz, d, 3000.0, false);
 gid[i] = h.tri;
 if (h.tri == NONE) {gbuf[i] = vec4f(0.0, 0.0, 0.0, -1.0); return;}
 gbuf[i] = vec4f(normalOf(h.tri, d), h.t);
}
@compute @workgroup_size(8, 8) fn shadow(@builtin(global_invocation_id) g: vec3u) {
 let s = dims(); if (g.x >= s.x || g.y >= s.y) {return;}
 let i = g.y * s.x + g.x; let n = s.x * s.y;
 if (gid[i] == NONE) {img[n + i] = pack(vec3f(1.0)); return;}
 let gb = gbuf[i]; let p = u.cam.xyz + rayDir(g.xy, s) * gb.w + gb.xyz * 0.02;
 var lit = 0.0;
 if (dot(gb.xyz, u.sun.xyz) > 0.0 && trace(p, u.sun.xyz, 250.0, true).tri == NONE) {lit = 1.0;}
 img[n + i] = pack(vec3f(lit));
}
@compute @workgroup_size(8, 8) fn refl(@builtin(global_invocation_id) g: vec3u) {
 let s = dims(); if (g.x >= s.x || g.y >= s.y) {return;}
 let i = g.y * s.x + g.x; let n = s.x * s.y;
 let j = gid[i];
 if (j == NONE || tris[j].rough >= u.info.z) {img[2u * n + i] = pack(vec3f(0.0)); return;}
 atomicAdd(&cnt[0], 1u);
 let gb = gbuf[i]; let d = rayDir(g.xy, s); let p = u.cam.xyz + d * gb.w + gb.xyz * 0.02;
 let r = reflect(d, gb.xyz);
 let h = trace(p, r, 250.0, false);
 var c = SKY;
 if (h.tri != NONE) {c = light(h.tri, normalOf(h.tri, r)); atomicAdd(&cnt[1], 1u);}
 img[2u * n + i] = pack(c);
}
@compute @workgroup_size(8, 8) fn ssr(@builtin(global_invocation_id) g: vec3u) {
 let s = dims(); if (g.x >= s.x || g.y >= s.y) {return;}
 let i = g.y * s.x + g.x; let n = s.x * s.y;
 let j = gid[i];
 if (j == NONE || tris[j].rough >= u.info.z) {img[3u * n + i] = pack(vec3f(0.0)); return;}
 let gb = gbuf[i]; let d = rayDir(g.xy, s); let p = u.cam.xyz + d * gb.w + gb.xyz * 0.02;
 let r = reflect(d, gb.xyz);
 var c = SKY; var stp = 0.15; var q = p;
 for (var k = 0; k < 64; k++) {
  q += r * stp; stp *= 1.07;
  let cl = u.viewProj * vec4f(q, 1.0);
  if (cl.w <= 0.0) {break;}
  let ndc = cl.xy / cl.w;
  if (abs(ndc.x) > 1.0 || abs(ndc.y) > 1.0) {break;}
  let px = vec2u(u32((ndc.x * 0.5 + 0.5) * f32(s.x)), u32((0.5 - ndc.y * 0.5) * f32(s.y)));
  let o = min(px.y, s.y - 1u) * s.x + min(px.x, s.x - 1u);
  let t = gbuf[o].w; if (t < 0.0) {continue;}
  let dq = distance(q, u.cam.xyz);
  if (dq > t + 0.02 && dq < t + 0.6) {c = light(gid[o], gbuf[o].xyz); atomicAdd(&cnt[2], 1u); break;}
 }
 img[3u * n + i] = pack(c);
}
@compute @workgroup_size(8, 8) fn shade(@builtin(global_invocation_id) g: vec3u) {
 let s = dims(); if (g.x >= s.x || g.y >= s.y) {return;}
 let i = g.y * s.x + g.x; let n = s.x * s.y;
 let j = gid[i];
 if (j == NONE) {img[i] = pack(SKY); return;}
 let lit = f32(img[n + i] & 255u) / 255.0; let gb = gbuf[i];
 img[i] = pack(albedo(j) * (0.2 + 0.8 * max(dot(gb.xyz, u.sun.xyz), 0.0) * lit));
}
`
const PASSES = ['primary', 'shadow', 'refl', 'ssr', 'shade'] as const

export type RtOptions = {rough?: number, runs?: number, images?: boolean, scale?: number}
export type RtWorld = {scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer, moon: THREE.DirectionalLight, skip?: (THREE.Object3D | null | undefined)[]}

// Mittlere Farbe einer Textur über ein 1×1-Bild (reicht für die Albedo im Vergleichsbild)
const texColor = new Map<any, THREE.Color | null>()
function average(map: THREE.Texture | null | undefined): THREE.Color | null {
 const img: any = map?.image
 if (!img) return null
 if (texColor.has(img)) return texColor.get(img)!
 let c: THREE.Color | null = null
 try {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1
  const g = cv.getContext('2d', {willReadFrequently: true})!
  g.drawImage(img, 0, 0, 1, 1)
  const d = g.getImageData(0, 0, 1, 1).data
  c = new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace)
 } catch {}
 texColor.set(img, c)
 return c
}

// Feste Welt einsammeln: sichtbare, deckende Netze (auch Instanzen). Figuren, Wächter, Ego-Arme, Himmel,
// Nebel, Regen, Gras und Alpha-Blätter fehlen absichtlich (bewegt oder ohne Alpha-Test im Shader nicht sinnvoll).
export function collect(w: RtWorld) {
 const skip = new Set<THREE.Object3D>()
 for (const o of [w.camera, ...(w.skip || [])]) if (o) o.traverse(c => {skip.add(c)})
 const pos: number[] = [], col: number[] = [], rough: number[] = []
 const left = {alpha: 0, transparent: 0, shader: 0, skinned: 0, hidden: 0, decor: 0}
 const a = new THREE.Vector3(), m = new THREE.Matrix4(), im = new THREE.Matrix4(), tmp = new THREE.Color()
 w.scene.updateMatrixWorld(true)
 w.scene.traverse(o => {
  const mesh = o as THREE.Mesh
  if (!mesh.isMesh || skip.has(o)) return
  let vis = true; for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) vis = false
  const geo = mesh.geometry as THREE.BufferGeometry, P = geo.attributes.position
  if (!P) return
  const tris = (geo.index ? geo.index.count : P.count) / 3
  const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1
  if (!vis) {left.hidden += tris * inst; return}
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {left.skinned += tris * inst; return}
  // Gras und ferne Baum-Ersatzbilder werfen auch im Rasterbild keinen Schatten
  if ((mesh as THREE.InstancedMesh).isInstancedMesh && !mesh.castShadow) {left.decor += tris * inst; return}
  // Mehrere Materialien: jede Gruppe für sich prüfen und einfärben
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  const all = (geo.index ? geo.index.count : P.count)
  const ranges = Array.isArray(mesh.material) && geo.groups.length
   ? geo.groups.map(g => ({start: g.start, count: Math.min(g.count, all - g.start), mat: mats[g.materialIndex ?? 0]}))
   : [{start: 0, count: all, mat: mats[0]}]
  const I = geo.index
  for (const g of ranges) {
   const mat = g.mat as THREE.MeshStandardMaterial, n = Math.floor(Math.max(0, g.count) / 3)
   if (!mat || !n) continue
   if ((mat as any).isShaderMaterial || mat.side === THREE.BackSide) {left.shader += n * inst; continue}
   if (mat.transparent) {left.transparent += n * inst; continue}
   if (mat.alphaTest > 0) {left.alpha += n * inst; continue}
   tmp.copy(mat.color || tmp.set(0xb0b0b0))
   const avg = average(mat.map); if (avg) tmp.multiply(avg)
   const hex = tmp.getHex(), r = mat.roughness ?? 1
   for (let k = 0; k < inst; k++) {
    m.copy(mesh.matrixWorld)
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) {(mesh as THREE.InstancedMesh).getMatrixAt(k, im); m.multiply(im)}
    for (let t = g.start; t < g.start + n * 3; t++) {
     a.fromBufferAttribute(P as THREE.BufferAttribute, I ? I.getX(t) : t).applyMatrix4(m)
     pos.push(a.x, a.y, a.z)
    }
    for (let t = 0; t < n; t++) {col.push(hex); rough.push(r)}
   }
  }
 })
 return {pos: new Float32Array(pos), col: new Uint32Array(col), rough: new Float32Array(rough), left}
}

let cached: {bvh: BVH, left: any, collectMs: number} | null = null
let gpu: {device: any, timestamps: boolean, adapter: string} | null = null

export async function rtProbe(w: RtWorld, opt: RtOptions = {}) {
 const nav: any = navigator
 if (!nav.gpu) return {ok: false, reason: 'WebGPU fehlt in diesem Browser'}
 if (!gpu) {
  const adapter = await nav.gpu.requestAdapter({powerPreference: 'high-performance'})
  if (!adapter) return {ok: false, reason: 'kein WebGPU-Adapter'}
  const timestamps = adapter.features.has('timestamp-query')
  const device = await adapter.requestDevice({
   requiredFeatures: timestamps ? ['timestamp-query'] : [],
   requiredLimits: {maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize, maxBufferSize: adapter.limits.maxBufferSize},
  })
  const info = adapter.info || {}
  gpu = {device, timestamps, adapter: [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || '?'}
 }
 if (!cached) {
  const t0 = performance.now()
  const c = collect(w)
  const collectMs = performance.now() - t0
  cached = {bvh: buildBVH(c.pos, c.col, c.rough), left: c.left, collectMs}
 }
 const {device, timestamps} = gpu, bvh = cached.bvh
 const GPUBufferUsage = (window as any).GPUBufferUsage, GPUMapMode = (window as any).GPUMapMode, GPUShaderStage = (window as any).GPUShaderStage
 const size = new THREE.Vector2(); w.renderer.getDrawingBufferSize(size)
 const W = Math.max(8, Math.round(size.x * (opt.scale ?? 1))), H = Math.max(8, Math.round(size.y * (opt.scale ?? 1))), N = W * H
 const rough = opt.rough ?? .5, runs = Math.max(1, opt.runs ?? 10)
 // Fehlerprüfung ab dem ersten Puffer, damit auch ungültige Bindungen und Pipelines auffallen
 const err = device.pushErrorScope ? (device.pushErrorScope('validation'), true) : false
 const buf = (bytes: number, usage: number, data?: ArrayBufferView) => {
  const b = device.createBuffer({size: Math.max(16, Math.ceil(bytes / 4) * 4), usage})
  if (data) device.queue.writeBuffer(b, 0, data.buffer, data.byteOffset, data.byteLength)
  return b
 }
 const S = GPUBufferUsage.STORAGE, C = GPUBufferUsage.COPY_SRC, D = GPUBufferUsage.COPY_DST
 // Kamera und Mond wie im Rasterbild
 const cam = w.camera; cam.updateMatrixWorld(); cam.updateProjectionMatrix()
 const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
 const inv = vp.clone().invert()
 const sun = new THREE.Vector3().subVectors(w.moon.position, w.moon.target.position).normalize()
 const cp = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld)
 const uni = new Float32Array(44)
 uni.set(inv.elements, 0); uni.set(vp.elements, 16); uni.set([cp.x, cp.y, cp.z, 0], 32); uni.set([sun.x, sun.y, sun.z, 0], 36); uni.set([W, H, rough, 0], 40)
 const bufs = {
  u: buf(uni.byteLength, GPUBufferUsage.UNIFORM | D, uni),
  nodes: buf(bvh.nodes.byteLength, S | D, bvh.nodes),
  tris: buf(bvh.tris.byteLength, S | D, bvh.tris),
  gbuf: buf(N * 16, S), gid: buf(N * 4, S), img: buf(N * 16, S | C), cnt: buf(16, S | C | D),
 }
 const layout = device.createBindGroupLayout({entries: [
  {binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: {type: 'uniform'}},
  {binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: {type: 'read-only-storage'}},
  {binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: {type: 'read-only-storage'}},
  ...[3, 4, 5, 6].map(binding => ({binding, visibility: GPUShaderStage.COMPUTE, buffer: {type: 'storage'}})),
 ]})
 const group = device.createBindGroup({layout, entries: [bufs.u, bufs.nodes, bufs.tris, bufs.gbuf, bufs.gid, bufs.img, bufs.cnt].map((buffer, binding) => ({binding, resource: {buffer}}))})
 const module = device.createShaderModule({code: WGSL})
 const info = await module.getCompilationInfo?.()
 const errs = (info?.messages || []).filter((m: any) => m.type === 'error').map((m: any) => `${m.lineNum}:${m.linePos} ${m.message}`)
 if (errs.length) {if (err) await device.popErrorScope(); return {ok: false, reason: 'Shader-Fehler', errors: errs}}
 const pl = device.createPipelineLayout({bindGroupLayouts: [layout]})
 const pipes = PASSES.map(entryPoint => device.createComputePipeline({layout: pl, compute: {module, entryPoint}}))
 const qs = timestamps ? device.createQuerySet({type: 'timestamp', count: 2}) : null
 const qr = qs ? buf(16, GPUBufferUsage.QUERY_RESOLVE | C) : null
 const qm = qs ? buf(16, GPUBufferUsage.MAP_READ | D) : null
 const gx = Math.ceil(W / 8), gy = Math.ceil(H / 8)
 // Ein Durchgang allein: GPU-Zeit aus Zeitstempeln (falls erlaubt), dazu Uhrzeit bis zur Fertigmeldung
 const run = async (k: number) => {
  const enc = device.createCommandEncoder()
  if (k === 0) enc.clearBuffer(bufs.cnt)
  const pass = enc.beginComputePass(qs ? {timestampWrites: {querySet: qs, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1}} : {})
  pass.setPipeline(pipes[k]); pass.setBindGroup(0, group); pass.dispatchWorkgroups(gx, gy); pass.end()
  if (qs) {enc.resolveQuerySet(qs, 0, 2, qr, 0); enc.copyBufferToBuffer(qr, 0, qm, 0, 16)}
  const t0 = performance.now()
  device.queue.submit([enc.finish()])
  await device.queue.onSubmittedWorkDone()
  const wall = performance.now() - t0
  let ts = NaN
  if (qm) {await qm.mapAsync(GPUMapMode.READ); const v = new BigUint64Array(qm.getMappedRange()); ts = Number(v[1] - v[0]) / 1e6; qm.unmap()}
  return {wall, ts}
 }
 // Aufwärmen (Pipeline-Übersetzung), danach Messläufe; Mittelwert und schnellster Lauf je Durchgang
 for (let k = 0; k < PASSES.length; k++) await run(k)
 const times: Record<string, {gpuMs: number, wallMs: number, bestMs: number}> = {}
 for (let k = 0; k < PASSES.length; k++) {
  const list: {wall: number, ts: number}[] = []
  for (let r = 0; r < runs; r++) {if (k === 0 || k === 4) list.push(await run(k)); else {await run(0); list.push(await run(k))}}
  const avg = (f: (x: {wall: number, ts: number}) => number) => +(list.reduce((s, x) => s + f(x), 0) / list.length).toFixed(3)
  times[PASSES[k]] = {gpuMs: avg(x => x.ts), wallMs: avg(x => x.wall), bestMs: +Math.min(...list.map(x => isNaN(x.ts) ? x.wall : x.ts)).toFixed(3)}
 }
 // Endstand für Bilder und Zähler: alle Durchgänge einmal sauber hintereinander
 for (let k = 0; k < PASSES.length; k++) await run(k)
 const vErr = err ? await device.popErrorScope() : null
 const read = async (src: any, bytes: number) => {
  const m = buf(bytes, GPUBufferUsage.MAP_READ | D), enc = device.createCommandEncoder()
  enc.copyBufferToBuffer(src, 0, m, 0, bytes); device.queue.submit([enc.finish()])
  await m.mapAsync(GPUMapMode.READ); const out = m.getMappedRange().slice(0); m.unmap(); m.destroy(); return out
 }
 const cnt = new Uint32Array(await read(bufs.cnt, 16))
 const images: Record<string, string> = {}
 if (opt.images !== false) {
  const all = new Uint8ClampedArray(await read(bufs.img, N * 16))
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')!
  ;['shade', 'shadow', 'refl', 'ssr'].forEach((name, k) => {
   g.putImageData(new ImageData(all.slice(k * N * 4, (k + 1) * N * 4), W, H), 0, 0)
   images[name] = cv.toDataURL('image/png')
  })
 }
 for (const b of Object.values(bufs)) b.destroy()
 qr?.destroy(); qm?.destroy(); qs?.destroy()
 const mray = (ms: number, rays: number) => ms > 0 ? +(rays / ms / 1e3).toFixed(1) : 0 // Millionen Strahlen je Sekunde
 const sec = (k: string) => isNaN(times[k].gpuMs) ? times[k].wallMs : times[k].gpuMs
 return {
  ok: true, adapter: gpu.adapter, timestamps, size: [W, H], rough, runs,
  bvh: {tris: bvh.count, nodes: bvh.nodeCount, depth: bvh.depth, buildMs: Math.round(bvh.ms), collectMs: Math.round(cached.collectMs), mb: +((bvh.nodes.byteLength + bvh.tris.byteLength) / 1e6).toFixed(1), left: cached.left},
  times, validation: vErr ? String(vErr.message) : '',
  reflective: cnt[0], reflHits: cnt[1], ssrHits: cnt[2], stackFull: cnt[3],
  mrays: {primary: mray(sec('primary'), N), shadow: mray(sec('shadow'), N), refl: mray(sec('refl'), cnt[0])},
  images,
 }
}

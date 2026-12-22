// BVH (Hüllkörper-Baum) der festen Welt für die Raytracing-Probe (#36).
// Reines Rechnen ohne Three.js, damit es unter node --test prüfbar ist.
// Eingabe: Dreiecke als Float32Array (je 9 Werte: a, b, c), dazu je Dreieck Farbe (0xRRGGBB) und Rauheit.
// Ausgabe für die Grafikkarte:
//  nodes: je Knoten 8 Werte  [min.x, min.y, min.z, links|erstes Dreieck, max.x, max.y, max.z, Anzahl]
//         (Index und Anzahl als u32 im selben Puffer; Anzahl 0 = innerer Knoten, rechts = links + 1)
//  tris:  je Dreieck 12 Werte [a.xyz, Farbe(u32), b-a.xyz, Rauheit, c-a.xyz, 0]
export type BVH = {nodes: Float32Array, tris: Float32Array, count: number, nodeCount: number, depth: number, ms: number}

const LEAF = 4, BINS = 12

export function buildBVH(pos: Float32Array, color?: Uint32Array, rough?: Float32Array): BVH {
 const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
 const n = pos.length / 9 | 0
 if (!n) throw new Error('BVH ohne Dreiecke')
 const cx = new Float32Array(n * 3), bmin = new Float32Array(n * 3), bmax = new Float32Array(n * 3)
 for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
  const a = pos[i * 9 + k], b = pos[i * 9 + 3 + k], c = pos[i * 9 + 6 + k]
  const lo = Math.min(a, b, c), hi = Math.max(a, b, c)
  bmin[i * 3 + k] = lo; bmax[i * 3 + k] = hi; cx[i * 3 + k] = (lo + hi) / 2
 }
 const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i
 const cap = Math.max(1, 2 * n)
 const buf = new ArrayBuffer(cap * 32), nf = new Float32Array(buf), nu = new Uint32Array(buf)
 let used = 1, depth = 0
 const bounds = (node: number, first: number, count: number) => {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let j = first; j < first + count; j++) {
   const t = idx[j] * 3
   x0 = Math.min(x0, bmin[t]); y0 = Math.min(y0, bmin[t + 1]); z0 = Math.min(z0, bmin[t + 2])
   x1 = Math.max(x1, bmax[t]); y1 = Math.max(y1, bmax[t + 1]); z1 = Math.max(z1, bmax[t + 2])
  }
  const o = node * 8
  nf[o] = x0; nf[o + 1] = y0; nf[o + 2] = z0; nf[o + 4] = x1; nf[o + 5] = y1; nf[o + 6] = z1
 }
 const area = (x: number, y: number, z: number) => x < 0 ? 0 : x * y + y * z + z * x
 const bc = new Uint32Array(BINS), bb = new Float32Array(BINS * 6), la = new Float32Array(BINS), ra = new Float32Array(BINS), lc = new Uint32Array(BINS)
 // Stapel statt Rekursion: tiefe Bäume sprengen sonst den Aufrufstapel
 const stack: number[] = [0, 0, n, 0]
 while (stack.length) {
  const d = stack.pop()!, count = stack.pop()!, first = stack.pop()!, node = stack.pop()!
  depth = Math.max(depth, d)
  bounds(node, first, count)
  const o = node * 8
  const leaf = () => {nu[o + 3] = first; nu[o + 7] = count}
  if (count <= LEAF) {leaf(); continue}
  // Teilung nach Oberflächen-Heuristik (SAH) über Mittelpunkte, 12 Fächer je Achse
  let best = Infinity, axis = -1, split = 0, cmin = 0, cscale = 0
  for (let k = 0; k < 3; k++) {
   let lo = Infinity, hi = -Infinity
   for (let j = first; j < first + count; j++) {const v = cx[idx[j] * 3 + k]; if (v < lo) lo = v; if (v > hi) hi = v}
   if (hi - lo < 1e-6) continue
   const sc = BINS / (hi - lo)
   bc.fill(0); bb.fill(Infinity)
   for (let b = 0; b < BINS; b++) bb[b * 6 + 3] = bb[b * 6 + 4] = bb[b * 6 + 5] = -Infinity
   for (let j = first; j < first + count; j++) {
    const t = idx[j] * 3, b = Math.min(BINS - 1, (cx[t + k] - lo) * sc | 0), q = b * 6
    bc[b]++
    for (let m = 0; m < 3; m++) {if (bmin[t + m] < bb[q + m]) bb[q + m] = bmin[t + m]; if (bmax[t + m] > bb[q + 3 + m]) bb[q + 3 + m] = bmax[t + m]}
   }
   let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, c = 0
   for (let b = 0; b < BINS - 1; b++) {
    const q = b * 6; c += bc[b]
    x0 = Math.min(x0, bb[q]); y0 = Math.min(y0, bb[q + 1]); z0 = Math.min(z0, bb[q + 2]); x1 = Math.max(x1, bb[q + 3]); y1 = Math.max(y1, bb[q + 4]); z1 = Math.max(z1, bb[q + 5])
    la[b] = area(x1 - x0, y1 - y0, z1 - z0); lc[b] = c
   }
   x0 = y0 = z0 = Infinity; x1 = y1 = z1 = -Infinity
   for (let b = BINS - 1; b > 0; b--) {
    const q = b * 6
    x0 = Math.min(x0, bb[q]); y0 = Math.min(y0, bb[q + 1]); z0 = Math.min(z0, bb[q + 2]); x1 = Math.max(x1, bb[q + 3]); y1 = Math.max(y1, bb[q + 4]); z1 = Math.max(z1, bb[q + 5])
    ra[b - 1] = area(x1 - x0, y1 - y0, z1 - z0)
   }
   for (let b = 0; b < BINS - 1; b++) {
    if (!lc[b] || lc[b] === count) continue
    const cost = la[b] * lc[b] + ra[b] * (count - lc[b])
    if (cost < best) {best = cost; axis = k; split = b; cmin = lo; cscale = sc}
   }
  }
  const pa = area(nf[o + 4] - nf[o], nf[o + 5] - nf[o + 1], nf[o + 6] - nf[o + 2])
  if (axis < 0 || best >= pa * count) {leaf(); continue}
  // Umsortieren: links alle Dreiecke bis zum gewählten Fach
  let i = first, j = first + count - 1
  while (i <= j) {
   const b = Math.min(BINS - 1, (cx[idx[i] * 3 + axis] - cmin) * cscale | 0)
   if (b <= split) i++
   else {const s = idx[i]; idx[i] = idx[j]; idx[j] = s; j--}
  }
  const left = i - first
  if (!left || left === count) {leaf(); continue}
  const l = used; used += 2
  nu[o + 3] = l; nu[o + 7] = 0
  stack.push(l, first, left, d + 1, l + 1, i, count - left, d + 1)
 }
 const tris = new Float32Array(n * 12), tu = new Uint32Array(tris.buffer)
 for (let j = 0; j < n; j++) {
  const s = idx[j] * 9, o = j * 12
  for (let k = 0; k < 3; k++) {
   tris[o + k] = pos[s + k]; tris[o + 4 + k] = pos[s + 3 + k] - pos[s + k]; tris[o + 8 + k] = pos[s + 6 + k] - pos[s + k]
  }
  tu[o + 3] = color ? color[idx[j]] : 0xb0b0b0
  tris[o + 7] = rough ? rough[idx[j]] : 1
 }
 const ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0
 return {nodes: new Float32Array(buf.slice(0, used * 32)), tris, count: n, nodeCount: used, depth, ms}
}

// Vergleichsrechnung auf dem Prozessor (gleiche Regeln wie der Shader): nächster Treffer oder -1.
export function trace(b: BVH, o: number[], d: number[], tmax = Infinity): {t: number, tri: number} {
 const nu = new Uint32Array(b.nodes.buffer, b.nodes.byteOffset, b.nodes.length), nf = b.nodes, T = b.tris
 const inv = d.map(v => 1 / (Math.abs(v) < 1e-12 ? (v < 0 ? -1e-12 : 1e-12) : v))
 let best = tmax, tri = -1
 const box = (q: number) => {
  let lo = 0, hi = best
  for (let k = 0; k < 3; k++) {
   let a = (nf[q + k] - o[k]) * inv[k], c = (nf[q + 4 + k] - o[k]) * inv[k]
   if (a > c) {const s = a; a = c; c = s}
   lo = Math.max(lo, a); hi = Math.min(hi, c)
  }
  return lo <= hi
 }
 const stack = [0]
 while (stack.length) {
  const q = stack.pop()! * 8
  if (!box(q)) continue
  const count = nu[q + 7], first = nu[q + 3]
  if (count === 0) {stack.push(first, first + 1); continue}
  for (let j = first; j < first + count; j++) {
   const t = hitTri(T, j * 12, o, d)
   if (t > 1e-4 && t < best) {best = t; tri = j}
  }
 }
 return {t: tri < 0 ? -1 : best, tri}
}

// Möller-Trumbore, Dreieck als a, e1 = b-a, e2 = c-a
export function hitTri(T: Float32Array, o: number, ro: number[], rd: number[]): number {
 const e1x = T[o + 4], e1y = T[o + 5], e1z = T[o + 6], e2x = T[o + 8], e2y = T[o + 9], e2z = T[o + 10]
 const px = rd[1] * e2z - rd[2] * e2y, py = rd[2] * e2x - rd[0] * e2z, pz = rd[0] * e2y - rd[1] * e2x
 const det = e1x * px + e1y * py + e1z * pz
 if (Math.abs(det) < 1e-12) return -1
 const id = 1 / det, sx = ro[0] - T[o], sy = ro[1] - T[o + 1], sz = ro[2] - T[o + 2]
 const u = (sx * px + sy * py + sz * pz) * id
 if (u < 0 || u > 1) return -1
 const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x
 const v = (rd[0] * qx + rd[1] * qy + rd[2] * qz) * id
 if (v < 0 || u + v > 1) return -1
 return (e2x * qx + e2y * qy + e2z * qz) * id
}

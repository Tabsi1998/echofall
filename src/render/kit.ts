import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Statischer Baukasten: sammelt Teile je Material und verschmilzt sie zu wenigen Draw Calls.
// UVs werden in Metern geführt (box mit uvScale), damit Texturen auf allen Bauteilen gleich groß wirken.
export class Kit {
 parts = new Map<THREE.Material, THREE.BufferGeometry[]>()
 private m = new THREE.Matrix4()
 add(mat: THREE.Material, g: THREE.BufferGeometry, matrix?: THREE.Matrix4) {
  const geo = g.index ? g.toNonIndexed() : g.clone()
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2))
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k)
  if (matrix) geo.applyMatrix4(matrix)
  if (!this.parts.has(mat)) this.parts.set(mat, [])
  this.parts.get(mat)!.push(geo)
  return geo
 }
 // Quader mit Welt-UVs (1 Kachel = uv Meter)
 box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, uv = 1, ry = 0, rx = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  const pos = g.attributes.position, nor = g.attributes.normal, u = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
   const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i))
   const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i)
   if (ny > .5) u.setXY(i, (px + x) / uv, (pz + z) / uv)
   else if (nx > .5) u.setXY(i, (pz + z) / uv, (py + y) / uv)
   else u.setXY(i, (px + x) / uv, (py + y) / uv)
  }
  this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
  return this.add(mat, g, this.m)
 }
 cyl(mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, n = 12, r2 = r, rx = 0, rz = 0, ry = 0) {
  const g = new THREE.CylinderGeometry(r2, r, h, n, 1)
  const u = g.attributes.uv
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.PI * 2 * r, u.getY(i) * h)
  this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)
  return this.add(mat, g, this.m)
 }
 // Profilstab zwischen zwei Punkten (Fachwerk, Streben, Rohre)
 beam(mat: THREE.Material, a: THREE.Vector3Like, b: THREE.Vector3Like, r: number, n = 6, square = false) {
  const A = new THREE.Vector3().copy(a as any), B = new THREE.Vector3().copy(b as any)
  const len = A.distanceTo(B)
  const g = square ? new THREE.BoxGeometry(r * 2, len, r * 2) : new THREE.CylinderGeometry(r, r, len, n, 1)
  const u = g.attributes.uv
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r * 6, u.getY(i) * len)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
  this.m.compose(A.clone().lerp(B, .5), q, new THREE.Vector3(1, 1, 1))
  return this.add(mat, g, this.m)
 }
 build(parent: THREE.Object3D, shadows = true) {
  const out: THREE.Mesh[] = []
  for (const [mat, list] of this.parts) {
   const g = mergeGeometries(list, false)!
   g.computeBoundingSphere()
   const mesh = new THREE.Mesh(g, mat)
   mesh.castShadow = shadows && !(mat as any).transparent
   mesh.receiveShadow = true
   parent.add(mesh); out.push(mesh)
   list.forEach(x => x.dispose())
  }
  this.parts.clear()
  return out
 }
}

// Gitter-Fachwerkmast (Oberleitung, Funkmast): vier Eckstiele mit Diagonalen.
export function lattice(kit: Kit, mat: THREE.Material, x: number, z: number, h: number, w0: number, w1: number, step = 1.1, r = .045) {
 const c = (y: number, sx: number, sz: number) => {const w = THREE.MathUtils.lerp(w0, w1, y / h) / 2; return new THREE.Vector3(x + sx * w, y, z + sz * w)}
 const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
 for (const [sx, sz] of corners) kit.beam(mat, c(0, sx, sz), c(h, sx, sz), r * 1.6, 4, true)
 for (let y = 0, i = 0; y < h - .01; y += step, i++) {
  const y2 = Math.min(h, y + step)
  for (let k = 0; k < 4; k++) {
   const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 4]
   kit.beam(mat, c(y, ax, az), c(y, bx, bz), r, 4, true)
   if (i % 2) kit.beam(mat, c(y, ax, az), c(y2, bx, bz), r * .8, 4, true)
   else kit.beam(mat, c(y, bx, bz), c(y2, ax, az), r * .8, 4, true)
  }
 }
}

// Instanzen aus einer GLB-Szene (alle Meshes mit gleicher Transform pro Instanz).
export function instanceScene(src: THREE.Object3D, matrices: THREE.Matrix4[], parent: THREE.Object3D, shadows = true) {
 src.updateWorldMatrix(true, true)
 const out: THREE.InstancedMesh[] = []
 src.traverse((o: any) => {
  if (!o.isMesh) return
  const im = new THREE.InstancedMesh(o.geometry, o.material, matrices.length)
  const local = o.matrixWorld
  matrices.forEach((m, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(m, local)))
  im.castShadow = shadows; im.receiveShadow = true
  im.computeBoundingSphere()
  parent.add(im); out.push(im)
 })
 return out
}

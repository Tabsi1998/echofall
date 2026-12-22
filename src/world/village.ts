import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {skyColors, skyState} from '../render/sky'
import {groundAt} from './nature'

// Ort im Hintergrund (#37): Häuser mit flachen Satteldächern und eine Kirche mit Zwiebelturm rechts hinter den Gleisen (Zielbild station.png).
// Steht 90–190 m entfernt, wo der Wald ausgespart ist. Eigener Dunst statt Szenennebel, sonst verschwände der Ort ganz.
// Eine Zeichnung für alles; Fenster leuchten nachts zum Teil (glow), tagsüber sind sie dunkel.
let seed = 4242
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

function part(g: THREE.BufferGeometry, color: THREE.Color | number, glow = 0, m?: THREE.Matrix4) {
 const geo = g.index ? g.toNonIndexed() : g
 if (m) geo.applyMatrix4(m)
 if (!geo.attributes.normal) geo.computeVertexNormals()
 for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k)
 const n = geo.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), gl = new Float32Array(n).fill(glow)
 for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
 geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('glow', new THREE.BufferAttribute(gl, 1))
 return geo
}
// Satteldach: zwei Flächen plus Giebeldreiecke, First entlang x, mit Überstand
function gable(w: number, d: number, rise: number, over = .6) {
 const x = w / 2 + over, z = d / 2 + over, p = [
  -x, 0, z, x, 0, z, x, rise, 0, -x, 0, z, x, rise, 0, -x, rise, 0,
  x, 0, -z, -x, 0, -z, -x, rise, 0, x, 0, -z, -x, rise, 0, x, rise, 0,
  -w / 2, 0, -d / 2, -w / 2, 0, d / 2, -w / 2, rise, 0, w / 2, 0, d / 2, w / 2, 0, -d / 2, w / 2, rise, 0,
 ]
 const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals()
 return g
}
const mat4 = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1))

export function village(scene: THREE.Scene) {
 const parts: THREE.BufferGeometry[] = []
 const plaster = [0x9a958a, 0x8c867b, 0xa49c8e, 0x7f7a72], roofCol = [0x3a3430, 0x2f2b29, 0x46392f]
 const windows = (place: THREE.Matrix4, w: number, d: number, floors: number, lit: number) => {
  for (let f = 0; f < floors; f++) for (const s of [-1, 1]) for (let i = 0; i < Math.max(1, Math.floor(w / 2.6)); i++) {
   const on = rnd() < lit ? 1 : 0, x = -w / 2 + (i + .5) * w / Math.max(1, Math.floor(w / 2.6))
   const m = new THREE.Matrix4().makeTranslation(x, 1.6 + f * 2.9, s * (d / 2 + .06)).premultiply(place)
   parts.push(part(new THREE.PlaneGeometry(.9, 1.2).rotateY(s < 0 ? Math.PI : 0), on ? 0xffc477 : 0x15171a, on, m))
  }
 }
 const house = (x: number, z: number, ry: number, w: number, d: number, floors: number) => {
  const y = groundAt(x, z) - 1.2, h = floors * 2.9 + 1.4, place = mat4(x, y, z, ry)
  parts.push(part(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), plaster[Math.floor(rnd() * plaster.length)], 0, place))
  parts.push(part(gable(w, d, d * .28), roofCol[Math.floor(rnd() * roofCol.length)], 0, new THREE.Matrix4().makeTranslation(0, h, 0).premultiply(place)))
  windows(place, w, d, floors, .22)
 }
 // Häuserzeile entlang einer Straße und ein paar verstreute Höfe
 for (let i = 0; i < 9; i++) house(44 + i * 9.5 + rnd() * 2, -92 - i * 6.5 + rnd() * 3, -.6 + rnd() * .2, 9 + rnd() * 4, 7 + rnd() * 3, 2 + (rnd() < .4 ? 1 : 0))
 for (let i = 0; i < 12; i++) house(50 + rnd() * 70, -120 - rnd() * 65, rnd() * Math.PI, 8 + rnd() * 5, 7 + rnd() * 3, 1 + Math.round(rnd() * 2))
 // Kirche: Schiff, Chor, Turm mit Uhr, Zwiebelhaube und Spitze
 const cx = 62, cz = -128, cy = groundAt(cx, cz) - 1, ry = -.55, at = mat4(cx, cy, cz, ry), rel = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z).premultiply(at)
 const wall = 0xb3ab9c
 parts.push(part(new THREE.BoxGeometry(22, 11, 11).translate(0, 5.5, 0), wall, 0, at))
 parts.push(part(gable(22, 11, 5.5, .5), 0x3b3532, 0, rel(0, 11, 0)))
 parts.push(part(new THREE.CylinderGeometry(4.6, 4.6, 9, 12, 1, false, 0, Math.PI).translate(0, 4.5, 0).rotateY(Math.PI), wall, 0, rel(-11, 0, 0)))
 parts.push(part(new THREE.BoxGeometry(5.6, 30, 5.6).translate(0, 15, 0), wall, 0, rel(13.6, 0, 0)))
 for (const s of [-1, 1]) {
  parts.push(part(new THREE.CircleGeometry(1.1, 16).rotateY(s < 0 ? Math.PI : 0), 0xd9d2bd, 0, rel(13.6, 25.5, s * 2.86)))
  for (let i = 0; i < 3; i++) parts.push(part(new THREE.PlaneGeometry(1.1, 2.6).rotateY(s < 0 ? Math.PI : 0), i === 1 ? 0xffb35e : 0x131417, i === 1 ? .7 : 0, rel(-7 + i * 7, 5.5, s * 5.56)))
 }
 const onion = [[0, 0], [2.9, 0], [3.4, 1.4], [3.1, 3.2], [1.7, 4.6], [.7, 5.6], [.45, 7], [1, 7.6], [.35, 8.3], [0, 11]].map(([r, y]) => new THREE.Vector2(r, y))
 parts.push(part(new THREE.LatheGeometry(onion, 12), 0x4b5a50, 0, rel(13.6, 30, 0)))
 parts.push(part(new THREE.BoxGeometry(.12, 1.6, .12).translate(0, .8, 0), 0x6b5a3a, 0, rel(13.6, 41, 0)))
 parts.push(part(new THREE.BoxGeometry(.9, .12, .12), 0x6b5a3a, 0, rel(13.6, 41.9, 0)))
 const geo = mergeGeometries(parts)
 const mat = new THREE.ShaderMaterial({
  fog: false,
  uniforms: {fogColor: {value: skyColors.fog}, lit: skyState.lit, night: skyState.night, flash: skyState.flash, haze: skyState.haze, sunDir: skyState.sunDir},
  vertexShader: 'attribute vec3 color;attribute float glow;varying vec3 vC,vN,vW;varying float vG;void main(){vC=color;vG=glow;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `varying vec3 vC,vN,vW;varying float vG;uniform vec3 fogColor,lit,sunDir;uniform float night,flash,haze;
   void main(){
    vec3 N=normalize(vN);
    vec3 L=normalize(vec3(sunDir.x,max(sunDir.y,.35),sunDir.z));
    vec3 col=vC*(lit*(max(dot(N,L),0.)*.6+.4)+flash*.6);
    col+=vC*vG*night*2.2;
    float d=length(vW-cameraPosition);
    float air=(1.-exp(-d*.0072*haze))*mix(1.,.55,vG*night);
    col=mix(col,fogColor*1.05,clamp(air,0.,.95));
    gl_FragColor=vec4(max(col,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
 })
 const mesh = new THREE.Mesh(geo, mat)
 mesh.renderOrder = -3
 scene.add(mesh)
 return mesh
}

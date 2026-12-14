import * as THREE from 'three'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {human} from './human'

// Jonas Falk von hinten (Hauptmenü): die Rocketbox-Figur mit nasser Regenjacke, Rucksack und Emmas Plüschhasen.
// Ausstattung entsteht im Code und hängt an den Knochen, damit sie Atmen und Gewichtsverlagerung mitmacht.
// Rumpf und Arme tragen die Jacke; die Hände stecken in dunklen Handschuhen derselben Farbe
const JACKET = /(Spine|Clavicle|UpperArm|UpArmTwist|Forearm|ForeTwist|Pelvis|Hand|Finger)/

export function jonas(src: GLTF) {
 const fig = human(src, {idle: ['m_idle_neutral_01', 'm_idle_neutral_02']})
 const jacketColor = {value: new THREE.Color(0x1c2933)}
 fig.root.traverse((o: any) => {
  if (!o.isSkinnedMesh || !/body/.test(o.material?.name || '')) return
  // Maske je Eckpunkt: wie stark hängt er an Rumpf und Armen? Die Geometrie teilen sich alle Figuren, das Attribut stört die anderen nicht.
  const g = o.geometry as THREE.BufferGeometry
  if (!g.attributes.jacket) {
   const names = o.skeleton.bones.map((b: THREE.Bone) => b.name), si = g.attributes.skinIndex, sw = g.attributes.skinWeight
   const mask = new Float32Array(si.count)
   for (let v = 0; v < si.count; v++) for (let k = 0; k < 4; k++) if (JACKET.test(names[si.getComponent(v, k)] || '')) mask[v] += sw.getComponent(v, k)
   g.setAttribute('jacket', new THREE.BufferAttribute(mask, 1))
  }
  // Eigenes Material: dunkler, nasser Stoff dort, wo die Maske greift
  const m = o.material.clone() as THREE.MeshStandardMaterial
  m.onBeforeCompile = s => {
   s.uniforms.jacketColor = jacketColor
   s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float jacket;varying float vJacket;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJacket=jacket;')
   s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vJacket;uniform vec3 jacketColor;')
    .replace('#include <map_fragment>', '#include <map_fragment>\nfloat jk=smoothstep(.35,.65,vJacket);float jl=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,jacketColor*(.45+jl*1.5),jk);')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.4,jk);')
  }
  m.customProgramCacheKey = () => 'jonas-jacket'
  o.material = m
 })
 // Halter am Knochen, dessen Achsen wie die der Figur liegen: x rechts, y oben, z Blickrichtung
 fig.update(0, 0, null)
 const mount = (name: string) => {
  const b = fig.bones['Bip01 ' + name]
  if (!b) return null
  const h = new THREE.Group(), s = b.getWorldScale(new THREE.Vector3())
  h.quaternion.copy(b.getWorldQuaternion(new THREE.Quaternion()).invert()); h.scale.set(1 / s.x, 1 / s.y, 1 / s.z)
  b.add(h)
  return h
 }
 const M = {
  canvas: new THREE.MeshStandardMaterial({color: 0x2c352d, roughness: .78}),
  dark: new THREE.MeshStandardMaterial({color: 0x15191a, roughness: .7}),
  roll: new THREE.MeshStandardMaterial({color: 0x4b4133, roughness: .9}),
  metal: new THREE.MeshStandardMaterial({color: 0x8a8d8f, roughness: .35, metalness: .9}),
  jacket: new THREE.MeshStandardMaterial({color: 0x1a252e, roughness: .42, side: THREE.DoubleSide}),
  plush: new THREE.MeshStandardMaterial({color: 0x8f8474, roughness: 1}),
  pink: new THREE.MeshStandardMaterial({color: 0x8a6660, roughness: 1}),
  eye: new THREE.MeshStandardMaterial({color: 0x0c0c0c, roughness: .25}),
 }
 const part = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; parent.add(o); return o
 }
 const back = mount('Spine2')
 let bunny: THREE.Group | null = null
 if (back) {
  // Rucksack: Korpus, Deckel, Fronttasche, Riemen mit Schnallen, Schlafrolle obenauf
  const pack = new THREE.Group(); pack.position.set(0, -.07, -.2); pack.rotation.x = .06; back.add(pack)
  part(pack, new RoundedBoxGeometry(.31, .44, .16, 3, .055), M.canvas, 0, 0, 0)
  part(pack, new RoundedBoxGeometry(.325, .13, .18, 3, .05), M.dark, 0, .175, -.005)
  part(pack, new RoundedBoxGeometry(.21, .17, .06, 2, .025), M.canvas, 0, -.09, -.095)
  for (const x of [-.07, .07]) {
   part(pack, new THREE.BoxGeometry(.028, .3, .006), M.dark, x, .03, -.085)
   part(pack, new THREE.BoxGeometry(.036, .022, .012), M.metal, x, .105, -.09)
  }
  part(pack, new THREE.CapsuleGeometry(.055, .26, 4, 12), M.roll, 0, .285, 0, 0, 0, Math.PI / 2)
  for (const x of [-.09, .09]) part(pack, new THREE.TorusGeometry(.058, .007, 6, 14), M.dark, x, .285, 0, 0, Math.PI / 2)
  // Schulterriemen: vom Deckel über die Schulter nach vorn
  for (const x of [-.105, .105]) {
   part(pack, new THREE.BoxGeometry(.05, .2, .014), M.dark, x, .2, .11, -1.05)
   part(pack, new THREE.BoxGeometry(.05, .3, .014), M.dark, x * 1.1, .02, .24, .12)
  }
  // Kapuze liegt zusammengefallen im Nacken
  const hood = part(back, new THREE.SphereGeometry(.13, 16, 10), M.jacket, 0, .185, -.105, .45)
  hood.scale.set(1.05, .42, .6)
  // Emmas Plüschhase baumelt an einer Schlaufe links am Rucksack, Gesicht nach hinten
  const loop = new THREE.Group(); loop.position.set(-.168, .03, -.03); pack.add(loop)
  part(loop, new THREE.TorusGeometry(.016, .004, 6, 12), M.metal, 0, 0, 0, 0, Math.PI / 2)
  bunny = new THREE.Group(); loop.add(bunny)
  const b = bunny, sphere = (r: number) => new THREE.SphereGeometry(r, 14, 10)
  part(b, new THREE.CylinderGeometry(.003, .003, .05, 5), M.dark, 0, -.035, 0)
  part(b, sphere(.043), M.plush, 0, -.095, 0).scale.set(1, .95, .95)
  part(b, sphere(.02), M.plush, 0, -.105, -.036).scale.set(1.15, .8, .8)
  part(b, sphere(.006), M.pink, 0, -.098, -.052)
  for (const s of [-1, 1]) {
   part(b, sphere(.0055), M.eye, s * .017, -.085, -.038)
   // Schlappohren: eines steht ab, eines hängt
   const ear = part(b, new THREE.CapsuleGeometry(.013, .075, 3, 8), M.plush, s * .034, s < 0 ? -.07 : -.105, .004, 0, 0, s < 0 ? -.75 : 2.75)
   ear.scale.set(1, 1, .5)
   part(b, new THREE.CapsuleGeometry(.012, .04, 3, 8), M.plush, s * .04, -.17, -.008, .25, 0, s * .5)
   part(b, new THREE.CapsuleGeometry(.014, .045, 3, 8), M.plush, s * .022, -.245, -.006, .2, 0, s * .12)
   part(b, sphere(.017), M.plush, s * .026, -.282, -.014).scale.set(1, .7, 1.3)
  }
  part(b, sphere(.048), M.plush, 0, -.18, 0).scale.set(.95, 1.2, .82)
  part(b, sphere(.014), M.plush, 0, -.2, .04)
 }
 let swing = 0, swingV = 0
 return {
  root: fig.root,
  // look: Punkt, dem der Kopf folgt (der Wächter). Der Hase pendelt träge und reagiert auf Windstöße.
  update(dt: number, t: number, look: THREE.Vector3 | null) {
   fig.update(dt, t, look)
   if (bunny) {
    const gust = Math.max(0, Math.sin(t * .31) * Math.sin(t * .13 + 2)) * .5
    swingV += (-swing * 14 - swingV * 1.1 + Math.sin(t * 1.9) * .35 + gust * Math.sin(t * 3.3) * 2.2) * dt
    swing = Math.max(-.5, Math.min(.5, swing + swingV * dt))
    bunny.rotation.set(swing * .6 + .05, Math.sin(t * .7) * .25, swing)
   }
  },
 }
}

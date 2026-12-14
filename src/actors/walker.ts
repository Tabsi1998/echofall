import * as THREE from 'three'
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {pbr} from '../render/materials'
import {height} from '../sim'

// Wächter: zweibeiniger Läufer aus starren Teilen. Die Teile kommen aus Blender (tools/models/build_walker.py),
// je Gelenk ein Netz. Beine werden per analytischer Zwei-Knochen-IK auf geplante Fußpunkte gestellt.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const HIP = 3.35, HIP_X = 1.5, THIGH = 2.05, SHIN = 2.15, STEP = 1.9, LIFT = .55, STRIDE_T = .95

// Eckfarben aus dem Modell: dunkel = Schmutz, hell = abgeriebener Lack. Helle Stellen werden blankes Metall.
function worn(m: THREE.MeshStandardMaterial) {
 m.vertexColors = true
 const prev = m.onBeforeCompile, key = m.customProgramCacheKey
 m.onBeforeCompile = (s, r) => {
  prev?.call(m, s, r)
  s.fragmentShader = s.fragmentShader
   .replace('#include <color_fragment>', '#include <color_fragment>\n float wear = smoothstep(.68, .9, vColor.g);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .55, .52), wear * .85);')
   .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .32, wear);')
   .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 1., wear);')
 }
 m.customProgramCacheKey = () => key.call(m) + 'worn'
 return m
}
function materials() {
 // Farben heller als der Zielton: die Eckfarben des Modells dunkeln im Mittel auf rund 55 % ab
 const hull = worn(pbr('green_metal_rust', {metal: .3, color: 0xd0d6c8, normal: 1.1, wet: .08}))
 const plate = worn(pbr('green_metal_rust', {metal: .35, color: 0x97a2a6, normal: 1.1, wet: .08}))
 const steel = worn(pbr('rusty_metal_02', {metal: .8, color: 0xd6c8ba, wet: .05}))
 const warn = worn(new THREE.MeshStandardMaterial({color: 0xe0ae22, roughness: .6, metalness: .2}))
 const chrome = new THREE.MeshStandardMaterial({color: 0xb7bcc0, metalness: 1, roughness: .22})
 const rubber = new THREE.MeshStandardMaterial({color: 0x121314, roughness: .7})
 const eye = new THREE.MeshStandardMaterial({color: 0x301c08, emissive: 0xffc56a, emissiveIntensity: 12})
 const heat = new THREE.MeshStandardMaterial({color: 0x1a0803, emissive: 0xff4a12, emissiveIntensity: 2.2})
 const lamp = new THREE.MeshStandardMaterial({color: 0x2a1404, emissive: 0xff7a1a, emissiveIntensity: 3})
 const barrel = new THREE.MeshStandardMaterial({color: 0x2c3236, metalness: .6, roughness: .45})
 return {hull, plate, steel, warn, chrome, rubber, eye, heat, lamp, barrel}
}

export function walker(scene: THREE.Scene, spotShadow: boolean, model: GLTF) {
 const M = materials()
 // Teil aus dem Modell holen, in eine eigene Gruppe gesetzt: das Netz behält seine Entpack-Skalierung, die Gruppe wird bewegt
 const part = (name: string) => {
  // Der Lader hängt bei gleichnamigen Netzen eine Nummer an, deshalb nur die oberste Ebene und mit Nummer suchen
  const g = new THREE.Group(), o = model.scene.children.find(c => new RegExp('^' + name + '(_\\d+)?$').test(c.name))!.clone()
  o.traverse((m: any) => {if (m.isMesh) {m.material = (M as any)[m.material.name] || M.hull; m.castShadow = m.receiveShadow = true}})
  g.add(o)
  return g
 }
 const root = new THREE.Group(); scene.add(root)
 const body = new THREE.Group(); root.add(body)
 body.add(part('body'))
 // Sensorkopf mit Scheinwerfer (dreht separat)
 const sensor = part('sensor'); sensor.position.set(.55, .62, 1.62); body.add(sensor)
 const spot = new THREE.SpotLight(0xffd7a0, 260, 34, .36, .55, 1.6)
 spot.position.set(0, 0, .32); sensor.add(spot)
 const aim = new THREE.Object3D(); aim.position.set(0, -.55, 6); sensor.add(aim); spot.target = aim
 spot.castShadow = spotShadow; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0004; spot.shadow.camera.near = .5
 // Sichtbarer Lichtkegel (additiv, weich)
 const coneMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: {color: {value: new THREE.Color(0xffcf90)}, strength: {value: .4}},
  vertexShader: 'varying float vY;varying float vD;varying vec3 vN;varying vec3 vV;void main(){vY=position.z/14.;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'varying float vY;varying float vD;varying vec3 vN;varying vec3 vV;uniform vec3 color;uniform float strength;void main(){float edge=smoothstep(0.,.6,abs(dot(vN,vV)));float a=pow(1.-clamp(vY,0.,1.),1.7)*(.06+.94*edge)*strength*smoothstep(0.,.04,vY)*smoothstep(1.5,7.,vD);gl_FragColor=vec4(color*a,a);}',
 })
 const coneGeo = new THREE.ConeGeometry(4.9, 14, 32, 1, true); coneGeo.translate(0, -7, 0); coneGeo.rotateX(-Math.PI / 2)
 const cone = new THREE.Mesh(coneGeo, coneMat); cone.position.z = .32; cone.rotation.x = Math.atan2(.55, 5.7); sensor.add(cone)
 // Warnleuchten
 const warns: THREE.Mesh[] = []
 for (const [x, y, z] of [[-.95, 1.3, -1.05], [.95, 1.3, -1.05], [0, 1.24, .88]]) {const w = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), M.lamp); w.position.set(x, y, z); body.add(w); warns.push(w)}
 // Warnleuchten nur emissiv (Bloom), kein zusätzliches Echtzeitlicht
 // Beine
 const legs = [-1, 1].map(side => {
  const hipJ = part('hip'); body.add(hipJ); hipJ.position.set(side * HIP_X, -.25, 0)
  const thigh = part('thigh'), knee = part('knee'), shin = part('shin'), ankle = part('ankle'), foot = part('foot')
  // Hydraulikzylinder Rumpf -> Schienbein
  const piston = new THREE.Group()
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, 1, 14), M.barrel); barrel.geometry.translate(0, .5, 0); barrel.rotation.x = Math.PI / 2
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, 1, 10), M.chrome); rod.geometry.translate(0, .5, 0); rod.rotation.x = Math.PI / 2
  const bp = new THREE.Group(), rp = new THREE.Group(); bp.add(barrel); rp.add(rod); piston.add(bp, rp)
  barrel.castShadow = rod.castShadow = true
  scene.add(thigh, knee, shin, ankle, foot, piston)
  return {side, hipJ, thigh, knee, shin, ankle, foot, bp, rp, plant: V(), from: V(), to: V(), t: 1, moving: false, yaw: 0, fy0: 0, fy: 0}
 })
 let first = true, lastMove = 0, frozen = 0
 const bodyPos = V(), vel = V(), prev = V()
 let bob = 0, sway = 0, heading = 0
 const onStep: ((p: THREE.Vector3) => void)[] = []
 const ground = (p: THREE.Vector3) => (p.y = height(p.x, p.z), p)
 function home(leg: typeof legs[0], ahead: number) {
  const right = V(Math.cos(heading), 0, -Math.sin(heading))
  const fwd = V(Math.sin(heading), 0, Math.cos(heading))
  return ground(bodyPos.clone().addScaledVector(right, leg.side * HIP_X).addScaledVector(fwd, ahead))
 }
 // Zwei-Knochen-IK: Knie zeigt nach vorn
 function solve(leg: typeof legs[0], hip: THREE.Vector3, ankle: THREE.Vector3) {
  const d = Math.min(hip.distanceTo(ankle), THIGH + SHIN - .01)
  const dir = ankle.clone().sub(hip).normalize()
  const a = Math.acos(THREE.MathUtils.clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1))
  const fwd = V(Math.sin(heading), 0, Math.cos(heading))
  const bend = fwd.clone().sub(dir.clone().multiplyScalar(fwd.dot(dir))).normalize()
  const knee = hip.clone().addScaledVector(dir, Math.cos(a) * THIGH).addScaledVector(bend, Math.sin(a) * THIGH)
  const place = (seg: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) => {
   seg.position.copy(from)
   const up = to.clone().sub(from).normalize()
   const side = V(Math.cos(heading), 0, -Math.sin(heading))
   const z = side.clone().cross(up).normalize()
   const x = up.clone().cross(z).normalize()
   seg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z))
  }
  place(leg.thigh, hip, knee); place(leg.shin, knee, ankle)
  leg.knee.position.copy(knee); leg.knee.rotation.set(0, heading, 0)
  leg.ankle.position.copy(ankle); leg.ankle.rotation.set(0, heading, 0)
  // Kolben: Zylinder an der Hüfte, Stange zum Schienbein
  const a0 = body.localToWorld(V(leg.side, -.05, -.95))
  const a1 = knee.clone().lerp(ankle, .35).addScaledVector(fwd, -.3)
  const len = a0.distanceTo(a1)
  leg.bp.position.copy(a0); leg.bp.lookAt(a1); leg.bp.scale.set(1, 1, len * .6)
  leg.rp.position.copy(a1); leg.rp.lookAt(a0); leg.rp.scale.set(1, 1, len * .55)
 }
 return {
  root, body, spot, onStep,
  get position() {return bodyPos},
  update(dt: number, t: number, x: number, z: number, h: number, freeze: number, mode: string) {
   const target = V(x, 0, z)
   // Erster Aufruf oder Sprung (Wechsel zwischen Menü-Szene und Spiel, Neustart): hinstellen statt hingleiten
   if (bodyPos.distanceToSquared(target) > 25) first = true
   if (first) {bodyPos.copy(target); prev.copy(target); heading = h; for (const l of legs) {l.plant.copy(home(l, 0)); l.from.copy(l.plant); l.to.copy(l.plant); l.yaw = l.fy = l.fy0 = h}; first = false}
   // Server-/Simulationsposition glätten
   bodyPos.lerp(target, Math.min(1, dt * 6))
   heading += Math.atan2(Math.sin(h - heading), Math.cos(h - heading)) * Math.min(1, dt * 5)
   vel.copy(bodyPos).sub(prev).divideScalar(Math.max(dt, 1e-3)); prev.copy(bodyPos)
   const speed = Math.hypot(vel.x, vel.z)
   frozen += ((freeze > 0 ? 1 : 0) - frozen) * Math.min(1, dt * 3)
   // Schritt auslösen: Fuß weit vom Ziel und anderer Fuß steht
   for (const l of legs) {
    const other = legs.find(o => o !== l)!
    const want = home(l, Math.min(1.2, speed * .55))
    const off = want.distanceTo(l.plant)
    const turned = Math.abs(Math.atan2(Math.sin(heading - l.yaw), Math.cos(heading - l.yaw)))
    if (!l.moving && !other.moving && frozen < .5 && (off > STEP * .55 || (turned > .45 && off > .25))) {
     l.moving = true; l.t = 0; l.from.copy(l.plant); l.to.copy(want); l.fy0 = l.fy; l.yaw = heading
    }
    if (l.moving) {
     l.t = Math.min(1, l.t + dt / STRIDE_T)
     const e = l.t * l.t * (3 - 2 * l.t)
     l.plant.lerpVectors(l.from, l.to, e)
     l.plant.y = THREE.MathUtils.lerp(l.from.y, l.to.y, e) + Math.sin(l.t * Math.PI) * LIFT
     if (l.t >= 1) {l.moving = false; l.plant.copy(l.to); onStep.forEach(f => f(l.plant)); lastMove = t}
    }
   }
   // Rumpf: senkt sich beim Schritt, verlagert Gewicht auf Standbein, neigt sich in Laufrichtung
   const stepping = legs.find(l => l.moving)
   const swayTarget = stepping ? -stepping.side * .22 : 0
   sway += (swayTarget - sway) * Math.min(1, dt * 3)
   const bobTarget = stepping ? -.18 * Math.sin(stepping.t * Math.PI) : 0
   bob += (bobTarget - bob) * Math.min(1, dt * 8)
   const groundY = (legs[0].plant.y + legs[1].plant.y) / 2 - (legs.some(l => l.moving) ? LIFT * .3 : 0)
   const idle = Math.sin(t * 1.3) * .03
   root.position.set(0, 0, 0)
   body.position.set(bodyPos.x + Math.cos(heading) * sway, Math.max(groundY, height(bodyPos.x, bodyPos.z)) + HIP + bob + idle - frozen * .6, bodyPos.z - Math.sin(heading) * sway)
   body.rotation.set(Math.min(.12, speed * .05) + frozen * .18, heading, sway * .25 + frozen * .05, 'YXZ')
   body.updateMatrixWorld(true)
   for (const l of legs) {
    const hip = l.hipJ.getWorldPosition(V())
    const ankle = l.plant.clone().add(V(0, .35, 0))
    solve(l, hip, ankle)
    if (l.moving) l.fy = l.fy0 + Math.atan2(Math.sin(l.yaw - l.fy0), Math.cos(l.yaw - l.fy0)) * l.t
    l.foot.position.copy(l.plant); l.foot.rotation.set(l.moving ? -Math.sin(l.t * Math.PI) * .25 : 0, l.fy, 0, 'YXZ')
   }
   // Sensor sucht: Patrouille schwenkt, Jagd fixiert
   const sweep = mode === 'patrol' ? Math.sin(t * .6) * .55 : mode === 'search' ? Math.sin(t * 1.4) * .8 : 0
   sensor.rotation.y += (sweep - sensor.rotation.y) * Math.min(1, dt * 2)
   sensor.rotation.x = .12 + Math.sin(t * .4) * .04
   const blink = Math.sin(t * (mode === 'hunt' ? 14 : 3)) > 0
   for (const w of warns) w.visible = blink && frozen < .5
   const flicker = frozen > .5 ? (Math.random() < .3 ? .2 : 0) : 1
   spot.intensity = 260 * flicker * (mode === 'hunt' ? 1.25 : 1)
   coneMat.uniforms.strength.value = .4 * flicker
   M.eye.emissive.set(frozen > .5 ? 0x45fff0 : mode === 'hunt' ? 0xff4a1a : 0xffc56a)
   coneMat.uniforms.color.value.set(mode === 'hunt' ? 0xff9a70 : 0xffcf90)
  },
 }
}

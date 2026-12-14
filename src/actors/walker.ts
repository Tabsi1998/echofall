import * as THREE from 'three'
import {Kit} from '../render/kit'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {pbr} from '../render/materials'
import {height} from '../sim'

// Wächter: zweibeiniger Läufer aus starren Teilen. Jedes Gelenk hat einen festen Drehpunkt,
// Beine werden per analytischer Zwei-Knochen-IK auf geplante Fußpunkte gestellt.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const HIP = 3.35, THIGH = 2.05, SHIN = 2.15, STEP = 1.9, LIFT = .55, STRIDE_T = .95

function materials() {
 const hull = pbr('rusty_painted_metal', {metal: .25, color: 0x8a8c84, normal: 1.1})
 const plate = pbr('rusty_painted_metal', {metal: .3, color: 0x5d666b, normal: 1.1})
 const joint = pbr('rusty_metal_02', {metal: .8, color: 0x8a7e74})
 const chrome = new THREE.MeshStandardMaterial({color: 0xb7bcc0, metalness: 1, roughness: .22})
 const rubber = new THREE.MeshStandardMaterial({color: 0x121314, roughness: .7})
 const warn = new THREE.MeshStandardMaterial({color: 0x2a1404, emissive: 0xff7a1a, emissiveIntensity: 3})
 const eye = new THREE.MeshStandardMaterial({color: 0x301c08, emissive: 0xffc56a, emissiveIntensity: 12})
 const stripe = new THREE.MeshStandardMaterial({color: 0x9a7a1c, roughness: .6, metalness: .3})
 return {hull, plate, joint, chrome, rubber, warn, eye, stripe}
}

// Starres Segment zwischen zwei Gelenken: wird entlang +Y gebaut und per lookAt ausgerichtet.
function segment(M: ReturnType<typeof materials>, len: number, w: number, heavy: boolean) {
 const g = new THREE.Group()
 const kit = new Kit()
 kit.add(M.hull, new RoundedBoxGeometry(w, len * .82, w * .8, 3, w * .18), new THREE.Matrix4().makeTranslation(0, len / 2, 0))
 kit.box(M.plate, 0, len / 2, w * .45, w * .7, len * .6, .06, .8)
 kit.box(M.plate, w * .52, len * .5, 0, .06, len * .5, w * .5, .8)
 kit.box(M.stripe, -w * .52, len * .78, 0, .05, len * .12, w * .45, .5)
 if (heavy) {kit.box(M.hull, 0, len * .28, -w * .45, w * .8, len * .3, .25, .8)}
 // Kabelstrang
 for (const s of [-1, 1]) kit.beam(M.rubber, V(s * w * .38, .2, -w * .42), V(s * w * .3, len - .2, -w * .45), .035, 5)
 kit.build(g)
 return g
}
function jointMesh(M: ReturnType<typeof materials>, r: number, wide: number) {
 const g = new THREE.Group(), kit = new Kit()
 kit.cyl(M.joint, 0, 0, 0, r, wide, 16, r, 0, Math.PI / 2)
 kit.cyl(M.plate, 0, 0, 0, r * .55, wide + .14, 10, r * .55, 0, Math.PI / 2)
 for (const s of [-1, 1]) kit.cyl(M.hull, s * wide * .55, 0, 0, r * 1.05, .08, 8, r * 1.05, 0, Math.PI / 2)
 kit.build(g)
 return g
}

export function walker(scene: THREE.Scene, spotShadow: boolean) {
 const M = materials()
 const root = new THREE.Group(); scene.add(root)
 const body = new THREE.Group(); root.add(body)
 // Rumpf/Kanzel: kantige Panzerung, Lüftungsgitter, Antennen, Kabel
 {
  const kit = new Kit()
  const rb = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r: number, rx = 0) =>
   kit.add(m, new RoundedBoxGeometry(w, h, d, 3, r), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(1, 1, 1)))
  rb(M.hull, 0, .55, 0, 2.6, 1.3, 2.4, .18)
  rb(M.plate, 0, 1.28, -.1, 2.2, .25, 2.0, .08)
  rb(M.plate, 0, .95, .95, 2.3, .5, .7, .12, -.35)
  rb(M.hull, 0, .5, 1.3, 1.9, .95, .4, .1, -.25)
  kit.box(M.plate, 0, -.2, .1, 2.0, .35, 1.8, 1)
  rb(M.hull, 0, 1.55, -.5, 1.0, .35, 1.1, .1)
  for (let i = 0; i < 6; i++) kit.box(M.rubber, -.75 + i * .3, 1.42, .7, .18, .04, .5, .5)
  for (const s of [-1, 1]) {
   kit.box(M.plate, s * 1.36, .5, 0, .14, 1.0, 2.1, 1)
   kit.box(M.stripe, s * 1.44, .82, .8, .03, .16, .5, .5)
   kit.beam(M.rubber, V(s * 1.1, -.25, -.9), V(s * 1.42, -.55, -.1), .05, 6)
   kit.cyl(M.chrome, s * .75, 1.9, -.8, .025, 1.1, 5)
  }
  kit.box(M.hull, 0, .5, -1.35, 2.2, 1.1, .3, 1)
  for (let i = 0; i < 4; i++) kit.cyl(M.joint, -.6 + i * .4, .55, -1.55, .12, .25, 10, .12, Math.PI / 2)
  kit.build(body)
 }
 // Sensorkopf mit Scheinwerfer (dreht separat)
 const sensor = new THREE.Group(); sensor.position.set(.55, .62, 1.5); body.add(sensor)
 {
  const kit = new Kit()
  kit.cyl(M.hull, 0, 0, 0, .34, .5, 16, .34, Math.PI / 2)
  kit.cyl(M.rubber, 0, 0, .27, .29, .06, 16, .29, Math.PI / 2)
  kit.build(sensor)
  const lens = new THREE.Mesh(new THREE.CircleGeometry(.24, 24), M.eye); lens.position.z = .31; sensor.add(lens)
 }
 const spot = new THREE.SpotLight(0xffd7a0, 260, 34, .36, .55, 1.6)
 spot.position.set(0, 0, .35); sensor.add(spot)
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
 const cone = new THREE.Mesh(coneGeo, coneMat); cone.position.z = .3; cone.rotation.x = Math.atan2(.55, 5.7); sensor.add(cone)
 // Warnleuchten
 const warns: THREE.Mesh[] = []
 for (const [x, z] of [[-1.1, -1.2], [1.1, -1.2], [0, 1.1]]) {const w = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), M.warn); w.position.set(x, 1.45, z); body.add(w); warns.push(w)}
 // Warnleuchten nur emissiv (Bloom), kein zusätzliches Echtzeitlicht
 // Beine
 const legs = [-1, 1].map(side => {
  const hipJ = jointMesh(M, .32, .6); body.add(hipJ); hipJ.position.set(side * 1.25, -.25, 0)
  const thigh = segment(M, THIGH, .55, true); scene.add(thigh)
  const knee = jointMesh(M, .3, .62); scene.add(knee)
  const shin = segment(M, SHIN, .45, false); scene.add(shin)
  const ankle = jointMesh(M, .22, .5); scene.add(ankle)
  const foot = new THREE.Group(); scene.add(foot)
  {
   const kit = new Kit()
   kit.box(M.hull, 0, .12, .15, .9, .24, 1.3, .8)
   kit.box(M.rubber, 0, .03, .15, .95, .06, 1.35, .8)
   for (const x of [-.32, 0, .32]) kit.box(M.plate, x, .1, .9, .22, .16, .4, .5, 0, -.15)
   kit.box(M.plate, 0, .12, -.55, .6, .2, .35, .5)
   kit.build(foot)
  }
  // Hydraulikzylinder Hüfte -> Schienbein
  const piston = new THREE.Group(); scene.add(piston)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, 1, 10), M.joint); barrel.geometry.translate(0, .5, 0); barrel.rotation.x = Math.PI / 2
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1, 8), M.chrome); rod.geometry.translate(0, .5, 0); rod.rotation.x = Math.PI / 2
  const bp = new THREE.Group(), rp = new THREE.Group(); bp.add(barrel); rp.add(rod); piston.add(bp, rp)
  for (const o of [thigh, knee, shin, ankle, foot, barrel, rod]) o.traverse((m: any) => {if (m.isMesh) {m.castShadow = true; m.receiveShadow = true}})
  return {side, hipJ, thigh, knee, shin, ankle, foot, bp, rp, plant: V(), from: V(), to: V(), t: 1, moving: false, yaw: 0, fy0: 0, fy: 0}
 })
 body.traverse((m: any) => {if (m.isMesh && m !== cone) {m.castShadow = true; m.receiveShadow = true}})
 let first = true, lastMove = 0, frozen = 0
 const bodyPos = V(), vel = V(), prev = V()
 let bob = 0, sway = 0, heading = 0
 const onStep: ((p: THREE.Vector3) => void)[] = []
 const ground = (p: THREE.Vector3) => (p.y = height(p.x, p.z), p)
 function home(leg: typeof legs[0], ahead: number) {
  const right = V(Math.cos(heading), 0, -Math.sin(heading))
  const fwd = V(Math.sin(heading), 0, Math.cos(heading))
  return ground(bodyPos.clone().addScaledVector(right, leg.side * 1.25).addScaledVector(fwd, ahead))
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
  const a0 = hip.clone().add(V(0, .35, 0)).addScaledVector(fwd, -.45)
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
    const ankle = l.plant.clone().add(V(0, .32, 0))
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

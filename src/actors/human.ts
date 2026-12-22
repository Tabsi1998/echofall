import * as THREE from 'three'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {VISEMES, openness} from '../audio/lips'

// Geriggter Mensch (Microsoft Rocketbox, MIT): Clips mit Überblendung, Blick zum Spieler,
// Blinzeln, Mundöffnung beim Sprechen. Kein Laufzeit-Verbiegen statischer Meshes.
// Für Elena (#21, #22) zusätzlich: Gehen als stufenlose Überblendung (gait), Ducken über die Beinknochen (crouch),
// Mundformen aus einer Spur (visemes, 15 Gewichte wie VISEMES), Blinzeln beim Blickwechsel.
// walk darf ein Clip eines anderen Rocketbox-Körpers sein (gleiche Knochennamen): dann zählen nur Drehungen.
export type Human = ReturnType<typeof human>
export function human(src: GLTF, opts: {idle: string[], talk?: string[], walk?: string | THREE.AnimationClip, bag?: boolean} ) {
 const root = new THREE.Group()
 const model = clone(src.scene) as THREE.Object3D
 root.add(model)
 const bones: Record<string, THREE.Bone> = {}
 const morphs: {mesh: THREE.Mesh, blink: number[], mouth: number[], vis: number[]}[] = []
 model.traverse((o: any) => {
  if (o.isBone) bones[o.name.replace(/_/g, ' ')] = o
  if (o.isMesh) {
   o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false
   const mats = Array.isArray(o.material) ? o.material : [o.material]
   for (const m of mats) {
    m.envMapIntensity = .55
    if (m.transparent || m.alphaMap || /opacity/.test(m.name)) {m.transparent = false; m.alphaTest = .45; m.side = THREE.DoubleSide; m.depthWrite = true}
    if (/head/.test(m.name)) m.roughness = 1
   }
   const dict = o.morphTargetDictionary
   if (dict) {
    const find = (re: RegExp) => Object.entries(dict).filter(([k]) => re.test(k)).map(([, v]) => v as number)
    const vis = VISEMES.map((_, i) => find(new RegExp('^AA_VI_' + String(i).padStart(2, '0') + '_'))[0] ?? -1)
    morphs.push({mesh: o, blink: find(/blink/i), mouth: find(/(_aa$|VI_.*_AA|jaw_?open|AA_VI_09)/i), vis})
   }
  }
 })
 const bone = (n: string) => bones['Bip01 ' + n]
 const head = bone('Head'), neck = bone('Neck'), jaw = bone('MJaw')
 const eyes = [bone('LEye'), bone('REye')].filter(Boolean)
 const lids = [bone('LEyeBlinkTop'), bone('REyeBlinkTop')].filter(Boolean)
 const mixer = new THREE.AnimationMixer(model)
 const clip = (c0: string | THREE.AnimationClip) => {
  const own = typeof c0 === 'string'
  const c = own ? src.animations.find(a => a.name === c0) : c0
  if (!c) return null
  const copy = c.clone()
  // Eigene Clips: nur Root-Motion entfernen (Becken bleibt über dem Ursprung).
  // Fremder Körper: nur Drehungen übernehmen, seine Positionen/Skalen würden Elenas Proportionen verschieben.
  copy.tracks = own ? copy.tracks.filter(t => !(/Pelvis\.position|Bip01\.position/.test(t.name)))
   : copy.tracks.filter(t => t.name.endsWith('.quaternion'))
  return mixer.clipAction(copy, model)
 }
 const idle = opts.idle.map(clip).filter(Boolean) as THREE.AnimationAction[]
 const talk = (opts.talk || []).map(clip).filter(Boolean) as THREE.AnimationAction[]
 const walk = opts.walk ? clip(opts.walk) : null
 let current: THREE.AnimationAction | null = null
 const play = (a: THREE.AnimationAction | null, fade = .6) => {
  if (!a || a === current) return
  a.reset().setEffectiveWeight(1).fadeIn(fade).play()
  current?.fadeOut(fade)
  current = a
 }
 play(idle[0], 0)
 // Gehen läuft ständig mit, sein Gewicht folgt dem Tempo (gait): weiches Anlaufen und Anhalten ohne Sprung
 let gait = 0
 if (walk) {walk.setEffectiveWeight(0).play()}
 const legs = ['L', 'R'].map(sd => [bone(sd + ' Thigh'), bone(sd + ' Calf'), bone(sd + ' Foot')]).filter(l => l.every(Boolean)) as THREE.Bone[][]
 const spine = bone('Spine1') || bone('Spine')
 let legLen = 0
 const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qp = new THREE.Quaternion(), axis = new THREE.Vector3()
 // Knochen um eine Weltachse drehen (Rocketbox-Achsen sind lokal verdreht, siehe Kopf)
 const turnWorld = (b: THREE.Bone, ax: THREE.Vector3, angle: number) => {
  b.parent!.getWorldQuaternion(qp); b.getWorldQuaternion(qb)
  qa.setFromAxisAngle(ax, angle).multiply(qb)
  b.quaternion.copy(qp.invert().multiply(qa)); b.updateMatrixWorld(true)
 }
 let lastYaw = 0
 // Sanitätstasche in der rechten Hand
 if (opts.bag) {
  const hand = bone('R Hand') || bone('RHand')
  if (hand) {
   const bag = new THREE.Group()
   const red = new THREE.MeshStandardMaterial({color: 0x7a1712, roughness: .62})
   const strap = new THREE.MeshStandardMaterial({color: 0x161616, roughness: .8})
   const body = new THREE.Mesh(new THREE.BoxGeometry(.36, .26, .16, 2, 2, 2), red)
   const pos = body.geometry.attributes.position
   for (let i = 0; i < pos.count; i++) {const y = pos.getY(i); pos.setX(i, pos.getX(i) * (1 - Math.max(0, y) * .25))}
   body.geometry.computeVertexNormals()
   body.position.y = -.2; bag.add(body)
   const cross = new THREE.Mesh(new THREE.BoxGeometry(.09, .025, .165), new THREE.MeshStandardMaterial({color: 0xd9d4c8, roughness: .5}))
   cross.position.set(0, -.2, 0); cross.rotation.x = Math.PI / 2; bag.add(cross)
   const cross2 = cross.clone(); cross2.rotation.z = Math.PI / 2; bag.add(cross2)
   const handle = new THREE.Mesh(new THREE.TorusGeometry(.06, .012, 6, 16, Math.PI), strap)
   handle.position.y = -.07; bag.add(handle)
   bag.traverse((o: any) => {if (o.isMesh) o.castShadow = true})
   hand.add(bag)
   bag.position.set(0, 0, 0)
   bag.userData.fix = true
   ;(root as any).bag = bag
  }
 }
 const shapes = new Array(VISEMES.length).fill(0)
 let talkIdx = -1, blinkT = 2, blinkPhase = 0, talking = 0, mouth = 0, look = new THREE.Vector2(), idleT = 0, idleIdx = 0
 const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler()
 return {
  root, mixer, bones,
  // Gesten beim Sprechen: jede Zeile nimmt die nächste Sprechgeste
  set talking(v: boolean) {if (v && talking) return; talking = v ? 1 : 0; if (v) talkIdx = (talkIdx + 1) % Math.max(1, talk.length); play(v ? talk[talkIdx] || idle[0] : idle[idleIdx])},
  walking(v: boolean) {if (walk) play(v ? walk : idle[idleIdx], .3)},
  // target: Weltpunkt (Augen des Spielers) oder null
  // more: gait 0…1 (Gehanteil), crouch 0…1 (geduckt), visemes (Mundformen; ohne: simuliertes Sprechen)
  update(dt: number, t: number, target: THREE.Vector3 | null, loud = 0, more: {gait?: number, crouch?: number, visemes?: number[] | null} = {}) {
   idleT += dt
   if (!talking && idle.length > 1 && idleT > 14) {idleT = 0; idleIdx = (idleIdx + 1) % idle.length; play(idle[idleIdx], 1.2)}
   if (walk && more.gait !== undefined) {
    gait += (more.gait - gait) * Math.min(1, dt * 6)
    walk.setEffectiveWeight(gait); walk.timeScale = .55 + .35 * gait // Schrittlänge wächst mit dem Tempo
    for (const a of [...idle, ...talk]) a.weight = 1 - gait * .95
   }
   const crouch = more.crouch || 0
   model.position.y = 0
   mixer.update(dt)
   root.updateMatrixWorld(true)
   // Ducken: Oberschenkel nach vorn, Unterschenkel zurück, Fuß flach – die Füße bleiben unter der Hüfte, der Körper sinkt
   if (crouch > .01 && legs.length) {
    if (!legLen) {const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); legs[0][0].getWorldPosition(a); legs[0][1].getWorldPosition(b); legs[0][2].getWorldPosition(c); legLen = a.distanceTo(b) + b.distanceTo(c)}
    const k = crouch * crouch * (3 - 2 * crouch), ang = k * .95
    axis.set(1, 0, 0).applyQuaternion(root.quaternion)
    model.position.y = -legLen * (1 - Math.cos(ang))
    root.updateMatrixWorld(true)
    if (spine) turnWorld(spine, axis, k * .45)
    for (const [thigh, calf, foot] of legs) {turnWorld(thigh, axis, -ang); turnWorld(calf, axis, 2 * ang); turnWorld(foot, axis, -ang)}
   }
   // Kopf/Nacken drehen sich (begrenzt) zum Ziel, additiv nach der Animation
   if (head && target) {
    const hp = new THREE.Vector3(); head.getWorldPosition(hp)
    const local = root.worldToLocal(target.clone()).sub(root.worldToLocal(hp.clone()))
    const yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(local.x, local.z)))
    const pitch = Math.max(-.35, Math.min(.35, Math.atan2(local.y, Math.hypot(local.x, local.z))))
    if (Math.abs(yaw - lastYaw) > .6 && blinkPhase <= 0) blinkT = 0 // großer Blickwechsel: Lidschlag
    lastYaw = yaw
    look.x += (yaw - look.x) * Math.min(1, dt * 3)
    look.y += (pitch - look.y) * Math.min(1, dt * 3)
   } else {look.multiplyScalar(1 - Math.min(1, dt * 2))}
   if (head && neck) {
    // Rocketbox-Biped: Kopfknochen-Achsen sind lokal rotiert, daher über Weltachsen drehen
    const apply = (b: THREE.Bone, k: number) => {
     const parentQ = new THREE.Quaternion(); b.parent!.getWorldQuaternion(parentQ)
     const worldYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0).applyQuaternion(root.quaternion), look.x * k)
     const right = new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion).applyAxisAngle(new THREE.Vector3(0, 1, 0), look.x * k)
     const worldPitch = new THREE.Quaternion().setFromAxisAngle(right, -look.y * k)
     const bw = new THREE.Quaternion(); b.getWorldQuaternion(bw)
     const nw = worldPitch.multiply(worldYaw).multiply(bw)
     b.quaternion.copy(parentQ.invert().multiply(nw))
     b.updateMatrixWorld(true)
    }
    apply(neck, .4); apply(head, .6)
   }
   // Blinzeln alle 2–6 s
   blinkT -= dt
   if (blinkT < 0) {blinkPhase = .16; blinkT = 2 + Math.random() * 4}
   blinkPhase = Math.max(0, blinkPhase - dt)
   const blink = blinkPhase > 0 ? Math.sin((1 - blinkPhase / .16) * Math.PI) : 0
   // Mund: Mundformen aus der Spur, sonst Lautstärke der Stimme oder simuliertes Sprechen
   const vis = more.visemes
   if (vis) for (let i = 0; i < shapes.length; i++) shapes[i] += ((vis[i] || 0) - shapes[i]) * Math.min(1, dt * 18)
   else shapes.fill(0)
   const target2 = vis ? openness(shapes) : talking ? (loud || (.35 + .35 * Math.sin(t * 17) * Math.sin(t * 6.3))) : 0
   mouth += (Math.max(0, target2) - mouth) * Math.min(1, dt * 14)
   for (const m of morphs) {
    const inf = m.mesh.morphTargetInfluences!
    for (const i of m.blink) inf[i] = blink
    const lips = vis && m.vis.some(i => i >= 0)
    if (lips) m.vis.forEach((i, j) => {if (i >= 0) inf[i] = Math.min(1, shapes[j])})
    else for (const i of m.mouth) inf[i] = mouth * .8
   }
   if (!morphs.some(m => m.blink.length)) for (const l of lids) l.rotation.z += blink * .5
   if (jaw && !morphs.some(m => m.mouth.length)) jaw.rotation.z += mouth * .18
  },
 }
}

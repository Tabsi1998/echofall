import * as THREE from 'three'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'

// Geriggter Mensch (Microsoft Rocketbox, MIT): Clips mit Überblendung, Blick zum Spieler,
// Blinzeln, Mundöffnung beim Sprechen. Kein Laufzeit-Verbiegen statischer Meshes.
export type Human = ReturnType<typeof human>
export function human(src: GLTF, opts: {idle: string[], talk?: string[], walk?: string, bag?: boolean} ) {
 const root = new THREE.Group()
 const model = clone(src.scene) as THREE.Object3D
 root.add(model)
 const bones: Record<string, THREE.Bone> = {}
 const morphs: {mesh: THREE.Mesh, blink: number[], mouth: number[]}[] = []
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
    morphs.push({mesh: o, blink: find(/blink/i), mouth: find(/(_aa$|VI_.*_AA|jaw_?open|AA_VI_09)/i)})
   }
  }
 })
 const bone = (n: string) => bones['Bip01 ' + n]
 const head = bone('Head'), neck = bone('Neck'), jaw = bone('MJaw')
 const eyes = [bone('LEye'), bone('REye')].filter(Boolean)
 const lids = [bone('LEyeBlinkTop'), bone('REyeBlinkTop')].filter(Boolean)
 const mixer = new THREE.AnimationMixer(model)
 const clip = (name: string) => {
  const c = src.animations.find(a => a.name === name)
  if (!c) return null
  // Root-Motion entfernen: Becken bleibt über dem Ursprung
  const copy = c.clone()
  copy.tracks = copy.tracks.filter(t => !(/Pelvis\.position|Bip01\.position/.test(t.name)))
  return mixer.clipAction(copy)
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
 let blinkT = 2, blinkPhase = 0, talking = 0, mouth = 0, look = new THREE.Vector2(), idleT = 0, idleIdx = 0
 const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler()
 return {
  root, mixer, bones,
  set talking(v: boolean) {talking = v ? 1 : 0; play(v ? talk[0] || idle[0] : idle[idleIdx])},
  walking(v: boolean) {if (walk) play(v ? walk : idle[idleIdx], .3)},
  // target: Weltpunkt (Augen des Spielers) oder null
  update(dt: number, t: number, target: THREE.Vector3 | null, loud = 0) {
   idleT += dt
   if (!talking && idle.length > 1 && idleT > 14) {idleT = 0; idleIdx = (idleIdx + 1) % idle.length; play(idle[idleIdx], 1.2)}
   mixer.update(dt)
   root.updateMatrixWorld(true)
   // Kopf/Nacken drehen sich (begrenzt) zum Ziel, additiv nach der Animation
   if (head && target) {
    const hp = new THREE.Vector3(); head.getWorldPosition(hp)
    const local = root.worldToLocal(target.clone()).sub(root.worldToLocal(hp.clone()))
    const yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(local.x, local.z)))
    const pitch = Math.max(-.35, Math.min(.35, Math.atan2(local.y, Math.hypot(local.x, local.z))))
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
   // Mund: Lautstärke der Stimme oder simuliertes Sprechen
   const target2 = talking ? (loud || (.35 + .35 * Math.sin(t * 17) * Math.sin(t * 6.3))) : 0
   mouth += (Math.max(0, target2) - mouth) * Math.min(1, dt * 14)
   for (const m of morphs) {
    const inf = m.mesh.morphTargetInfluences!
    for (const i of m.blink) inf[i] = blink
    for (const i of m.mouth) inf[i] = mouth * .8
   }
   if (!morphs.some(m => m.blink.length)) for (const l of lids) l.rotation.z += blink * .5
   if (jaw && !morphs.some(m => m.mouth.length)) jaw.rotation.z += mouth * .18
  },
 }
}

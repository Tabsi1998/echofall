import * as THREE from 'three'

// Lichtpool: feste Anzahl echter Lichter (Shader bleibt gleich, kein Neukompilieren),
// die jeweils den Quellen nahe der Kamera zugewiesen werden. Ferne Lampen wirken über
// emissive Körper, Bloom und Pfützenreflexe weiter.
export type Source = {
 kind: 'spot' | 'point', pos: THREE.Vector3, color: number, intensity: number, distance: number, decay?: number,
 angle?: number, penumbra?: number, target?: THREE.Vector3, shadow?: boolean, on?: () => boolean, follow?: THREE.Object3D,
}
export class LightPool {
 sources: Source[] = []
 spots: THREE.SpotLight[] = []
 points: THREE.PointLight[] = []
 private fade = new Map<THREE.Light, number>()
 constructor(scene: THREE.Scene, spots: number, points: number, shadows: number) {
  for (let i = 0; i < spots; i++) {
   const l = new THREE.SpotLight(0xffffff, 0, 10, 1, .5, 2)
   l.castShadow = i < shadows; l.shadow.mapSize.set(512, 512); l.shadow.bias = -.0006; l.shadow.camera.near = .3
   scene.add(l, l.target); this.spots.push(l)
  }
  for (let i = 0; i < points; i++) {const l = new THREE.PointLight(0xffffff, 0, 8, 2); scene.add(l); this.points.push(l)}
 }
 add(s: Source) {this.sources.push(s); return s}
 private tmp = new THREE.Vector3()
 update(camera: THREE.Camera) {
  const cam = camera.position
  const fwd = this.tmp.set(0, 0, -1).applyQuaternion(camera.quaternion)
  const score = (s: Source) => {
   const p = s.follow ? s.follow.getWorldPosition(new THREE.Vector3()) : s.pos
   const d = p.distanceTo(cam)
   const dir = p.clone().sub(cam).normalize()
   // Hinter der Kamera zählt weniger, starke Quellen zählen mehr
   return d * (dir.dot(fwd) < -.3 && d > 4 ? 1.8 : 1) / Math.sqrt(Math.max(.2, s.intensity / 30))
  }
  for (const kind of ['spot', 'point'] as const) {
   const pool = kind === 'spot' ? this.spots : this.points
   const list = this.sources.filter(s => s.kind === kind && (!s.on || s.on())).map(s => ({s, k: score(s)})).sort((a, b) => a.k - b.k)
   // Schattenwerfende Pool-Lichter bekommen bevorzugt schattenwerfende Quellen
   const ordered = [...list.filter(x => x.s.shadow), ...list.filter(x => !x.s.shadow)]
   const chosen = pool.map((l, i) => l.castShadow ? ordered.shift() : null)
   const rest = list.filter(x => !chosen.includes(x))
   pool.forEach((l, i) => {
    const pick = chosen[i] || rest.shift()
    if (!pick) {l.intensity = 0; l.visible = true; return}
    const s = pick.s
    if (s.follow) s.follow.getWorldPosition(l.position); else l.position.copy(s.pos)
    l.color.setHex(s.color); l.distance = s.distance; l.decay = s.decay ?? 2
    // Weich einblenden, damit ein Wechsel nicht flackert
    const key = (l as any).__src
    if (key !== s) {(l as any).__src = s; this.fade.set(l, 0)}
    const f = Math.min(1, (this.fade.get(l) ?? 1) + .08); this.fade.set(l, f)
    l.intensity = s.intensity * f
    if (l instanceof THREE.SpotLight) {
     l.angle = s.angle ?? 1; l.penumbra = s.penumbra ?? .5
     l.target.position.copy(s.target ?? s.pos.clone().setY(0)); l.target.updateMatrixWorld()
    }
   })
  }
 }
}

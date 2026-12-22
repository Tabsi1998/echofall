import * as THREE from 'three'
import {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {pipeline} from './render/pipeline'
import {profiles, detect} from './render/quality'
import {shared, heightFog, setAnisotropy} from './render/materials'
import {sky, mountains, mistLayers, skyColors, skyState, boltStrike} from './render/sky'
import {village} from './world/village'
import {loadAll} from './render/assets'
import {stationMaterials, buildStation} from './world/station'
import {vegetation, forest} from './world/nature'
import {rain, streaks, groundMist} from './world/atmo'
import {dressing} from './world/dressing'
import {lightning} from './world/lightning'
import {LightPool} from './render/lights'
import {human, Human} from './actors/human'
import {walker} from './actors/walker'
import {gunfire} from './actors/gunfire'
import {scanView} from './actors/scan'
import {jonas} from './actors/jonas'
import {viewmodel} from './actors/viewmodel'
import {places, visible, height, GUN, STANCE, leanOffset, sun, daylight, climate} from './sim'

let lib: Record<string, GLTF> = {}
export async function load(report: (n: number, total: number) => void) {lib = await loadAll(report)}
// fight: Kampf für den Ton, kind = charge | shot | pass | cover | ground | hit (Wächter), gun (Schuss eines Mitspielers), plate | weak (Treffer am Wächter), down | boot, d = Abstand zur Kamera in m
export const events = {step: [] as ((d: number) => void)[], flash: [] as ((strength: number) => void)[], fight: [] as ((kind: string, d: number) => void)[]}
// Feste Kameraeinstellung (Hauptmenü): Standort, Blickziel, Brennweite
// figure: Jonas im Bild, [x, z, Drehung]
export type Shot = {pos: [number, number, number], look: [number, number, number], fov?: number, figure?: [number, number, number]}

export function scene() {
 heightFog()
 const renderer = new THREE.WebGLRenderer({powerPreference: 'high-performance', antialias: false, stencil: false})
 renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
 document.body.append(renderer.domElement)
 const profileKey = detect(renderer.getContext())
 const profile = {...profiles[profileKey]}
 const ov = new URLSearchParams(location.search).get('scale'); if (ov) profile.scale = +ov
 setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()))
 const scene = new THREE.Scene()
 const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .03, 3000)
 scene.add(camera)
 scene.fog = new THREE.FogExp2(skyColors.fog, .0165)
 const dome = sky(scene); mountains(scene); mistLayers(scene); village(scene)
 const bolt3d = boltStrike(scene)
 // Umgebungslicht aus dem eigenen Himmel (gleiche Stimmung in Reflexionen)
 {
  const envScene = new THREE.Scene(); sky(envScene); mountains(envScene)
  const pm = new THREE.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(envScene, .02, .1, 3000).texture
  scene.environmentIntensity = .55
  pm.dispose()
 }
 const hemi = new THREE.HemisphereLight(0x6a80a2, 0x24221e, .8); scene.add(hemi)
 const moon = new THREE.DirectionalLight(0x9db4d6, .95)
 moon.position.set(-24, 38, -30); moon.castShadow = true
 moon.shadow.mapSize.set(profile.shadow, profile.shadow)
 Object.assign(moon.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120})
 moon.shadow.bias = -.0004; moon.shadow.normalBias = .03
 scene.add(moon, moon.target)
 const world = new THREE.Group(); scene.add(world)
 const M = stationMaterials()
 buildStation(world, M)
 const props: Record<string, THREE.Object3D> = {}
 for (const k in lib) props[k] = lib[k].scene
 vegetation(world, profile, props)
 const trees = forest(world, profile, renderer)
 const streak = streaks(scene)
 const pool = new LightPool(scene, profile.spots, profile.points, profile.lampShadows)
 const dress = dressing(scene, world, lib, M, profile, streak, pool)
 const weather = rain(scene, profile)
 const mist = groundMist(scene, profile.mist)
 // Figuren
 const elena = lib.elena ? human(lib.elena, {idle: ['f_hold_bag_idle_01', 'f_idle_breathe_01', 'f_idle_look_around_01', 'f_idle_nervous_01'], talk: ['f_hold_bag_talk', 'f_gestic_talk_nervous_01'], bag: true}) : null
 if (elena) {elena.root.position.set(places.elena[0] as number, 0, places.elena[1] as number); elena.root.rotation.y = Math.PI * .85; scene.add(elena.root)}
 // Fehlt eine Stufe des Modells, nimmt der Wächter die andere; ohne Modell gibt es eine klare Meldung statt eines Folgefehlers
 const botModel = (profileKey === 'niedrig' ? lib.walker_low : lib.walker) || lib.walker || lib.walker_low
 if (!botModel) throw new Error('Wächter-Modell fehlt (assets/actors/walker.glb)')
 const bot = walker(scene, profile.lampShadows > 0, botModel)
 bot.onStep.push(p => {const d = camera.position.distanceTo(p); events.step.forEach(f => f(d)); stepShake = Math.max(stepShake, Math.max(0, 1 - d / 22))})
 const scan = scanView(scene)
 const fire = gunfire(scene, (kind, at) => events.fight.forEach(f => f(kind, camera.position.distanceTo(at))))
 let lastShot = 0, lastWarn = 0, lastHp = 100, joltX = 0, joltY = 0, lastFired = 0, lastBoots = 0, wasDown = false, lastMode = '', lastTime = 0, smokeIn = 0, lastYaw = 0, lastPitch = 0
 const muzzle = new THREE.Vector3()
 // Haltung (#16): Augenhöhe, seitlicher Versatz und Neigung beim Lehnen, Einfedern beim Landen
 let eyeH = STANCE.eye, leanX = 0, leanZ = 0, roll = 0, land = 0, wasAir = false, fallV = 0, prevY = 0
 const impact = new THREE.Vector3(), seg = new THREE.Line3(), near = new THREE.Vector3()
 const arms = lib.daniel ? viewmodel(camera, lib.daniel) : null
 const others = new Map<string, Human>()
 // Jonas von hinten, nur in festen Einstellungen (Hauptmenü). Im Spiel ist er der Spieler selbst.
 const hero = lib.daniel ? jonas(lib.daniel) : null
 if (hero) {hero.root.visible = false; scene.add(hero.root)}
 const heroLook = new THREE.Vector3()
 let stepShake = 0, last = performance.now() / 1000, talking = false, bob = 0
 // Live-Interaktion, vom Client je Bild gesetzt: Ziel im Blick, gehaltene Aktion und Fortschritt
 const act = {focus: '', hold: '', v: 0, reach: 0, calm: false, gun: false, ads: false, mode: 'pulse'}, ndc = new THREE.Vector3()
 const pipe = pipeline(renderer, scene, camera, profile)

 ;(window as any).ECHOSCENE = {scene, renderer, camera, moon, elena, pipe, arms, hero, scan}; (window as any).ECHOTHREE = THREE
 ;(window as any).ECHOINFO = () => ({profile: profileKey, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length, trees})
 renderer.info.autoReset = false
 const eye = new THREE.Vector3()
 // Tageszeit und Wetter (#39): Farben je Tageszeit, Dämmerung = abgestimmter Normalfall, bedeckter Tag grauer
 const hex = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new THREE.Color(v)])) as Record<'zenith' | 'mid' | 'horizon' | 'glow' | 'fog', THREE.Color>
 const tone = {
  night: hex({zenith: 0x03060b, mid: 0x08101b, horizon: 0x161e2a, glow: 0x1b2230, fog: 0x10161e}),
  dusk: hex({zenith: 0x0f1c2e, mid: 0x2c4260, horizon: 0x6d7d93, glow: 0xc78e98, fog: 0x4a5a6c}),
  day: hex({zenith: 0x4d6d93, mid: 0x7d97b5, horizon: 0xaab7c4, glow: 0xd8d2c4, fog: 0x7f8c99}),
  grey: hex({zenith: 0x3c4550, mid: 0x56606b, horizon: 0x7a838c, glow: 0x8a8f94, fog: 0x6a737c}),
 }
 const calm = hex({zenith: 0, mid: 0, horizon: 0, glow: 0, fog: 0}), tmp = new THREE.Color()
 const moonCol = {night: new THREE.Color(0x6f86b0), dusk: new THREE.Color(0x9db4d6), day: new THREE.Color(0xfff1dc)}
 const lit = {night: new THREE.Color(.12, .14, .2), dusk: new THREE.Color(.55, .62, .75), day: new THREE.Color(1.1, 1.1, 1.05)}
 const glow0 = Math.atan2(-.83, -.55), sunHome = new THREE.Vector3()
 let weatherNow = climate()
 // Wert zwischen Nacht und Tag, dann zur Dämmerung hin
 const mix3 = (night: number, dusk: number, day: number, L: number, D: number) => (night + (day - night) * L) * (1 - D) + dusk * D
 const climateView = (w: any) => {
  weatherNow = w && Number.isFinite(w.hour) ? w : weatherNow
  const {hour, cloud, fog, rain, storm} = weatherNow, e = sun(hour), L = daylight(hour)
  const D = Math.max(0, Math.min(1, (.42 - Math.abs(e + .1)) / .3)), Ds = D * D * (3 - 2 * D) // um 18,8 Uhr (Spielstart, Menü) volle Dämmerung wie bisher
  for (const k of ['zenith', 'mid', 'horizon', 'glow', 'fog'] as const) {
   tmp.copy(tone.day[k]).lerp(tone.grey[k], cloud * .8)
   calm[k].copy(tone.night[k]).lerp(tmp, L).lerp(tone.dusk[k], Ds)
  }
  // Sonne zieht 15° je Stunde; nachts steht der Mond gegenüber
  const az = glow0 + (hour - 18.8) / 12 * Math.PI, c = Math.sqrt(Math.max(0, 1 - e * e))
  sunHome.set(Math.cos(az) * c, e, Math.sin(az) * c)
  dome.glowDir.set(sunHome.x, 0, sunHome.z).normalize()
  if (e > -.05) {skyState.sunDir.value.copy(sunHome); skyState.sunCol.value.setRGB(1, .93, .8).multiplyScalar(Math.max(L, .2) * (1 - cloud * .7))}
  else {skyState.sunDir.value.set(-sunHome.x, -e, -sunHome.z).normalize(); skyState.sunCol.value.setRGB(.5, .56, .68).multiplyScalar(.5 * (1 - L) * (1 - cloud * .8))}
  skyState.cover.value = .12 + cloud * .59
  skyState.stars.value = (1 - L) * (1 - Ds) // in der vollen Dämmerung noch keine Sterne
  skyState.rags.value = cloud
  skyState.night.value = 1 - L
  skyState.cloudLit.value.setScalar(mix3(.25, 1, 2.2 * (1 - .3 * cloud), L, Ds))
  skyState.lit.value.copy(lit.night).lerp(tmp.copy(lit.day).multiplyScalar(1 - .35 * cloud), L).lerp(lit.dusk, Ds)
  moon.color.copy(moonCol.night).lerp(moonCol.day, L).lerp(moonCol.dusk, Ds)
  const thick = .55 + .9 * fog
  skyState.haze.value = thick
  ;(scene.fog as THREE.FogExp2).density = .0165 * thick
  shared.uRain.value = rain; shared.uWet.value = weatherNow.wet ?? rain
  shared.uWind.value = .55 + .3 * cloud + .4 * storm
  storm3.rate = storm * 2
  return {light: mix3(.45, .95, 2.4 * (1 - .55 * cloud), L, Ds), hemi: mix3(.35, .8, 1.5 * (1 - .3 * cloud), L, Ds), env: mix3(.25, .55, 1, L, Ds)}
 }
 // Wetterleuchten hellt Himmel, Dunst und Gelände kurz auf; im Gewitter mit sichtbarem Blitzkanal
 const storm3 = lightning(), bolt = new THREE.Color(0xd4e0f6), playFov = camera.fov
 scene.fog.color = skyColors.fog.clone()
 const flash = (dt: number, w: any) => {
  const base = climateView(w)
  const f = storm3.update(dt)
  if (storm3.struck) {events.flash.forEach(fn => fn(storm3.strength)); bolt3d.shape()}
  bolt3d.show(f); skyState.flash.value = f
  for (const k of ['zenith', 'mid', 'horizon', 'glow'] as const) skyColors[k].copy(calm[k]).lerp(bolt, k === 'glow' ? 0 : f * .85)
  scene.fog!.color.copy(calm.fog).lerp(bolt, f * .18) // Dunst nur leicht: die Berge sollen als Silhouette vor dem hellen Himmel stehen
  skyColors.fog.copy(calm.fog)
  hemi.intensity = base.hemi + f * 1.6; moon.intensity = base.light + f * 2.6; scene.environmentIntensity = base.env + f * .9
 }
 const frame = (s: any, id: string, yaw: number, pitch: number, t: number, walking: boolean, intro: number, run = false, shot: Shot | null = null) => {
  const now = performance.now() / 1000, dt = Math.min(.1, now - last); last = now
  renderer.info.reset()
  shared.uTime.value = t
  const p = s.players[id]
  // Kamera: Augenhöhe über dem Boden, leichtes Wippen beim Gehen
  bob += dt * (walking ? (run ? 11 : 7.5) : 0)
  const ground = Number.isFinite(p.y) ? p.y : height(p.x, p.z) // eigene Höhe: im Sprung und im Fall über dem Boden
  eyeH += ((p.duck ? STANCE.duckEye : STANCE.eye) - eyeH) * Math.min(1, dt * 9)
  const [lx, lz] = shot || intro ? [0, 0] : leanOffset(s, p), k = Math.min(1, dt * 9)
  leanX += (lx - leanX) * k; leanZ += (lz - leanZ) * k; roll += (-(p.lean || 0) * (lx || lz ? .09 : .03) - roll) * k
  // Landen: je tiefer der Fall, desto stärker federt der Blick ein
  const air = ground > height(p.x, p.z) + .05
  if (air) fallV = (ground - prevY) / Math.max(dt, 1e-3); else if (wasAir && !p.climb) land = Math.min(.16, Math.max(0, -fallV) * .03)
  wasAir = air; prevY = ground; land *= Math.exp(-dt * 6)
  const climb = p.climb ? Math.sin(Math.min(1, p.climb.t) * Math.PI) : 0 // Hochziehen: Blick nickt zur Kante, Hände sind beschäftigt
  const target = new THREE.Vector3(p.x + leanX, ground + eyeH - land + (walking ? (Math.abs(Math.sin(bob)) * .035 - .017) * (p.duck ? .5 : 1) : 0), p.z + leanZ)
  if (eye.distanceToSquared(target) > 4 || eye.lengthSq() === 0) eye.copy(target); else eye.lerp(target, Math.min(1, dt * 18))
  camera.position.copy(eye)
  stepShake = Math.max(0, stepShake - dt * 3)
  const shake = stepShake * .012 * Math.sin(t * 60)
  // Treffer: kurzer Ruck nach oben und zur Seite
  if (p.hp < lastHp && !shot && !intro) {joltX = .035 + Math.random() * .02; joltY = (Math.random() - .5) * .05}
  lastHp = p.hp; joltX *= Math.exp(-dt * 11); joltY *= Math.exp(-dt * 11)
  camera.rotation.set(pitch + shake + joltX - climb * .16 - land * .25, yaw + (walking ? Math.sin(bob * .5) * .004 : 0) + joltY, shake * .5 + roll + climb * .05, 'YXZ')
  if (intro) introCam(intro)
  if (shot) {camera.position.set(...shot.pos); camera.lookAt(...shot.look)}
  const fov = shot?.fov || playFov - (arms?.ads || 0) * 20 // über Kimme und Korn rückt das Bild heran
  if (Math.abs(camera.fov - fov) > .01) {camera.fov = fov; camera.updateProjectionMatrix()}
  flash(dt, s.sky)
  camera.updateMatrixWorld()
  shared.uEye.value.copy(camera.position)
  // Maschine
  bot.update(dt, t, s.bot.x, s.bot.z, s.bot.h, s.freeze, s.bot.mode, s.bot)
  // Kampf: Warnung beginnt, neue Schüsse aus der Simulation werden Mündungsfeuer und Leuchtspur
  const b = s.bot
  if ((b.warn || 0) > lastWarn && b.aim > 0 && b.aim < .3) events.fight.forEach(f => f('charge', camera.position.distanceTo(bot.position)))
  lastWarn = b.warn || 0
  if ((b.shot || 0) < lastShot) lastShot = 0
  for (const q of b.shots || []) {
   if (q.n <= lastShot) continue
   lastShot = q.n
   if (s.time - q.t > .4) continue // aus einem alten Spielstand
   const from = bot.fire(); impact.set(q.x, q.y, q.z)
   // Treffer am eigenen Kopf: die Spur endet kurz vor der Kamera statt in ihr
   if (q.to === id && q.k === 'hit') impact.lerp(from, Math.min(.9, 1.6 / Math.max(1.6, from.distanceTo(impact))))
   fire.shoot(from, impact, q.k)
   events.fight.forEach(f => f('shot', camera.position.distanceTo(from)))
   if (q.k !== 'hit' && q.to === id) {const d = seg.set(from, impact).closestPointToPoint(camera.position, true, near).distanceTo(camera.position); if (d < 3.5) events.fight.forEach(f => f('pass', d))}
  }
  // Schüsse der Spieler: Leuchtspur von der eigenen Mündung bzw. von der Figur des Mitspielers, Funken je nach Zone
  if ((s.fired || 0) < lastFired) lastFired = 0
  for (const q of s.fire || []) {
   if (q.n <= lastFired) continue
   lastFired = q.n
   const by = s.players[q.by]
   if (s.time - q.t > .4 || !by || shot || intro) continue
   if (q.by === id && arms) arms.muzzle(muzzle); else muzzle.set(by.x, (Number.isFinite(by.y) ? by.y : height(by.x, by.z)) + 1.4, by.z)
   impact.set(q.x, q.y, q.z)
   fire.shoot(muzzle, impact, q.k === 'plate' || q.k === 'cover' || q.k === 'ground' || q.k === 'air' ? q.k : 'weak')
   if (q.by !== id) events.fight.forEach(f => f('gun', camera.position.distanceTo(muzzle)))
  }
  // Wächter fällt aus bzw. startet neu; beschädigt raucht er am Kühler
  const isDown = b.mode === 'down'
  if (isDown && !wasDown) events.fight.forEach(f => f('down', camera.position.distanceTo(bot.position)))
  if ((b.boots || 0) > lastBoots) events.fight.forEach(f => f('boot', camera.position.distanceTo(bot.position)))
  // Zustandswechsel hörbar machen (#15): Ziel erfasst, Suche (auch nach verlorener Jagd), Entwarnung
  if (s.time < lastTime || s.time - lastTime > 1) lastMode = '' // anderer Spielstand (Menüszene, Laden, Neustart): kein Wechsel
  lastTime = s.time
  if (lastMode && b.mode !== lastMode) {
   const k = b.mode === 'hunt' ? 'alert' : b.mode === 'search' ? 'search' : b.mode === 'patrol' && lastMode === 'search' ? 'calm' : ''
   if (k) events.fight.forEach(f => f(k, camera.position.distanceTo(bot.position)))
  }
  lastMode = b.mode
  wasDown = isDown; lastBoots = b.boots || 0
  if ((isDown || b.hp < 45) && (smokeIn -= dt) <= 0) {smokeIn = isDown ? .28 : .55; fire.smoke(bot.vent())}
  fire.update(dt, camera.position)
  scan.update(dt, t, s.scans || 0, s.scanAt, b, b.mode === 'down' ? 1.55 : 0)
  // Elena dreht sich zum Spieler, wenn er näher kommt
  if (elena) {
   const dx = camera.position.x - elena.root.position.x, dz = camera.position.z - elena.root.position.z, d = Math.hypot(dx, dz)
   if (d < 7 && !intro) {const want = Math.atan2(dx, dz); elena.root.rotation.y += Math.atan2(Math.sin(want - elena.root.rotation.y), Math.cos(want - elena.root.rotation.y)) * Math.min(1, dt * 1.2)}
   elena.update(dt, t, d < 9 || intro ? camera.position : null)
  }
  // Mitspieler
  for (const [key, q] of Object.entries(s.players) as any) {
   if (key === id || !lib.daniel) continue
   if (!others.has(key)) {const h = human(lib.daniel, {idle: ['m_idle_neutral_01'], walk: 'm_walk_neutral_01'}); scene.add(h.root); others.set(key, h)}
   const o = others.get(key)!
   const dist = Math.hypot(q.x - o.root.position.x, q.z - o.root.position.z)
   o.root.position.lerp(new THREE.Vector3(q.x, Number.isFinite(q.y) ? q.y : height(q.x, q.z), q.z), dist > 2 ? 1 : Math.min(1, dt * 10))
   o.root.rotation.y = q.yaw + Math.PI
   o.walking(dist > .02)
   o.update(dt, t, null)
  }
  if (hero) {
   hero.root.visible = !!shot?.figure
   if (shot?.figure) {
    const [x, z, ry] = shot.figure
    hero.root.position.set(x, height(x, z), z); hero.root.rotation.y = ry
    hero.update(dt, t, heroLook.copy(bot.position).setY(2.6))
   }
  }
  for (const [k, o] of others) if (!s.players[k]) {scene.remove(o.root); others.delete(k)}
  dress.update(dt, t, s, k => visible(s, k), act)
  pool.update(camera)
  weather.update(camera.position); streak.update(camera.position); mist.update(dt)
  // Schattenkamera folgt dem Spieler in Rasterschritten (verhindert Flimmern)
  const sx = Math.round(camera.position.x / 2) * 2, sz = Math.round(camera.position.z / 2) * 2
  moon.target.position.set(sx, 0, sz); moon.position.set(sx - 24, 38, sz - 30)
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  arms?.update(dt, t, walking, run, p.energy, s.freeze, !intro && !shot, camera.aspect, act.reach, {gun: act.gun, ads: act.ads, reload: p.reload > 0 ? p.reload / GUN.reload : 0, away: climb, mode: act.mode, scan: b.scan || 0, turn: [wrap(yaw - lastYaw) / Math.max(dt, 1e-3), (pitch - lastPitch) / Math.max(dt, 1e-3)]})
  lastYaw = yaw; lastPitch = pitch
  if ((window as any).ECHORAW || (window as any).GIGRAW) {renderer.setRenderTarget(null); renderer.render(scene, camera)} else pipe.render(dt)
 }
 function introCam(k: number) {
  // Szene 1: Gleisbett, Blick nach Norden auf die Maschine. Szene 2: Fahrt zu Elena unter der Lampe.
  if (k < 4.2) {
   const u = k / 4.2
   camera.position.set(1.2 - u * .8, -.3 + u * .5, 26 - u * 3)
   camera.lookAt(bot.position.x * .7, 3.2 + u, bot.position.z)
  } else {
   const u = Math.min(1, (k - 4.2) / 4.8), e = u * u * (3 - 2 * u)
   camera.position.set(-4.6 - e * .6, 1.75 - e * .1, 11.5 - e * 4.5)
   camera.lookAt(-6.6, 1.5, 4)
  }
 }
 return Object.assign(frame, {arms, act, scan,
  // Eigener Schuss: Mündungsfeuer, Rückstoß in Hand und Blick. dry = Abzug ohne Patrone.
  shot() {arms?.shoot(); joltX += .017; joltY += (Math.random() - .5) * .012}, dry() {arms?.dry()},
  setTalking(v: boolean) {if (elena && v !== talking) {talking = v; elena.talking = v}},
  // Bildschirmlage (0…1) des Ankers eines Objekts, null wenn hinter der Kamera oder außerhalb des Bildes
  project(k: string) {const a = dress.anchors[k]; if (!a) return null; ndc.copy(a).project(camera); return ndc.z > 1 || Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1 ? null : [(ndc.x + 1) / 2, (1 - ndc.y) / 2]}, profile: profileKey, walkerPos: () => bot.position, strike: (k = 1) => storm3.strike(k), holdFlash(v: number) {storm3.fixed = v}})
}

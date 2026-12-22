// Team-Deathmatch-Darstellung (#55): eigene Seite tdm.html, getrennt vom Story-Client (client.ts bleibt unberührt).
// Der Client zeigt nur an und schickt Eingaben; was gilt, rechnet der Server (src/tdm.ts, Raum 'tdm').
// Schlichte Prototyp-Grafik ohne Texturen und mit zwei Lichtern (läuft auch auf Intel-Onboard).
import * as THREE from 'three'
import {Client} from '@colyseus/sdk'
import {MAP, WEAPONS, BODY, ROUND, eye} from './tdm'
import {t} from './text/index'
import * as audio from './audio/engine'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const TEAM = [0x4f86d8, 0xd9823f]
for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = t(el.dataset.t!)
for (const el of document.querySelectorAll<HTMLElement>('[data-t-label]')) {el.setAttribute('aria-label', t(el.dataset.tLabel!)); el.setAttribute('placeholder', t(el.dataset.tLabel!))}

const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'})
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio)); document.body.prepend(renderer.domElement)
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d1418); scene.fog = new THREE.Fog(0x0d1418, 25, 70)
const camera = new THREE.PerspectiveCamera(75, 1, .05, 120); camera.rotation.order = 'YXZ'
scene.add(new THREE.HemisphereLight(0xb8c8d0, 0x202622, 1.6))
const sun = new THREE.DirectionalLight(0xfff0dd, 1.4); sun.position.set(8, 20, 6); scene.add(sun)
const mat = (color: number, rough = .8, metal = 0) => new THREE.MeshStandardMaterial({color, roughness: rough, metalness: metal})
// Halle: Boden, Außenwände, Deckung aus MAP (Wagen rostig, Kisten Holz, Stützen und Wände Beton)
{
 const floor = new THREE.Mesh(new THREE.PlaneGeometry(MAP.x * 2, MAP.z * 2), mat(0x3a3d3b)); floor.rotation.x = -Math.PI / 2; scene.add(floor)
 for (const [x, z, w, d] of [[0, -MAP.z, MAP.x * 2, .4], [0, MAP.z, MAP.x * 2, .4], [-MAP.x, 0, .4, MAP.z * 2], [MAP.x, 0, .4, MAP.z * 2]]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 7, d), mat(0x55585a)); m.position.set(x, 3.5, z); scene.add(m)
 }
 for (const [x, z, w, d, h] of MAP.boxes) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), h > 3 && w < 1 ? mat(0x6b6e70) : h > 3 ? mat(0x6a3b26, .6, .5) : h <= 1 ? mat(0x7a5b3a) : mat(0x5e6265))
  m.position.set(x, h / 2, z); scene.add(m)
 }
 // Startplätze farbig am Boden
 for (const [team, list] of MAP.spawns.entries()) for (const [x, z] of list) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(.6, 20), new THREE.MeshBasicMaterial({color: TEAM[team], transparent: true, opacity: .35})); m.rotation.x = -Math.PI / 2; m.position.set(x, .01, z); scene.add(m)
 }
}
// Mitspieler als schlichte Figur: Körper, Kopf und Lauf, Farbe nach Team
const figures = new Map<string, THREE.Group>()
function figure(team: number) {
 const g = new THREE.Group(), m = mat(TEAM[team], .5)
 const body = new THREE.Mesh(new THREE.CylinderGeometry(BODY.r, BODY.r * .9, 1.4, 12), m); body.position.y = .7; body.name = 'body'; g.add(body)
 const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), mat(0xd8c4a8)); head.position.y = 1.62; head.name = 'head'; g.add(head)
 const gun = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, .6), mat(0x1a1c1e, .4, .8)); gun.position.set(.22, 1.3, -.35); g.add(gun)
 scene.add(g); return g
}
// Eigene Waffe unten rechts im Bild
const held = new THREE.Mesh(new THREE.BoxGeometry(.03, .045, .26), mat(0x1a1c1e, .4, .8)); held.position.set(.15, -.13, -.36); camera.add(held); scene.add(camera)
const tracers: {line: THREE.Line, end: number}[] = []
function tracer(a: THREE.Vector3, b: THREE.Vector3, own: boolean) {
 const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({color: own ? 0xffe3a0 : 0xffb070, transparent: true, opacity: .8}))
 scene.add(line); tracers.push({line, end: performance.now() + 90})
}

let wasDead = true
let room: any = null, s: any = null, id = '', yaw = 0, pitch = 0, keys = new Set<string>(), firing = false, aiming = false, lastShot = 0, lastSeen = 0, lastKill = 0, markEnd = 0
const client = new Client(location.origin)
$('join').onclick = async () => {
 $('join').setAttribute('disabled', ''); $('error').textContent = t('tdm.joining')
 try {
  audio.start(); void audio.load('gun.shot', ['assets/audio/gun_shot_1.ogg', 'assets/audio/gun_shot_2.ogg']); void audio.load('player.hit', 'assets/audio/player_hit.ogg')
  const name = ($('name') as HTMLInputElement).value.trim().slice(0, 16)
  room = await client.joinOrCreate('tdm', {name})
  id = room.sessionId
  room.onMessage('frame', (f: any) => {s = f})
  room.onDrop(() => {$('banner').textContent = t('tdm.drop'); keys.clear(); firing = false}) // das SDK verbindet von selbst neu
  room.onReconnect(() => {wasDead = true})
  room.onLeave(() => {room = null; wasDead = true; $('lobby').hidden = false; $('hud').hidden = true; $('error').textContent = t('tdm.left')})
  $('lobby').hidden = true; $('hud').hidden = false; $('error').textContent = ''
  renderer.domElement.requestPointerLock?.()
 } catch (e: any) {$('error').textContent = t('tdm.failed', {reason: e?.message || ''})}
 finally {$('join').removeAttribute('disabled')}
}
onkeydown = e => {
 if (!room) return
 keys.add(e.code)
 const w = {Digit1: 'pistol', Digit2: 'carbine', Digit3: 'shotgun'}[e.code]
 if (w) room.send('pick', w)
 if (e.code === 'KeyR') room.send('reload')
 if (e.code === 'Tab') e.preventDefault()
}
onkeyup = e => keys.delete(e.code)
onblur = () => {keys.clear(); firing = false}
onmousedown = e => {
 if (room && e.button === 2) {aiming = true; return}
 if (!room || e.button !== 0) return
 if (document.pointerLockElement) firing = true; else renderer.domElement.requestPointerLock?.()
}
onmouseup = e => {if (e.button === 0) firing = false; if (e.button === 2) aiming = false}
oncontextmenu = e => e.preventDefault()
onmousemove = e => {if (document.pointerLockElement) {yaw -= e.movementX * .002; pitch = Math.max(-1.4, Math.min(1.4, pitch - e.movementY * .002))}}
const down = (c: string) => Number(keys.has(c))
// Eingabe wie im Story-Client: 20-mal je Sekunde nur die Richtung, Tempo und Kollision rechnet der Server
setInterval(() => {
 if (!room) return
 const a = down('KeyD') - down('KeyA'), b = down('KeyS') - down('KeyW')
 room.send('move', {x: a * Math.cos(yaw) + b * Math.sin(yaw), z: b * Math.cos(yaw) - a * Math.sin(yaw), yaw, run: !!down('ShiftLeft'), duck: !!down('KeyC')})
}, 50)
const clock = (sec: number) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0')
function hud(p: any) {
 $('score').textContent = t('tdm.score', {a: s.score[0], b: s.score[1], goal: ROUND.score})
 $('clock').textContent = s.phase === 'end' ? t('tdm.next', {s: Math.ceil(s.pause)}) : clock(s.left)
 $('vital').textContent = t('tdm.vital', {hp: Math.ceil(p.hp), mag: p.mag, all: WEAPONS[p.weapon].mag, weapon: t('tdm.weapon.' + p.weapon)}) + (p.reload > 0 ? '   ·   ' + t('tdm.reload') : '')
 $('team').textContent = t('tdm.team.' + p.team); ($('team') as HTMLElement).style.color = '#' + TEAM[p.team].toString(16)
 $('dead').textContent = p.dead > 0 ? t('tdm.dead', {s: Math.ceil(p.dead), weapon: t('tdm.weapon.' + p.next)}) : ''
 $('banner').textContent = s.phase === 'end' ? t(s.winner < 0 ? 'tdm.draw' : 'tdm.win.' + s.winner) : ''
 $('feed').textContent = s.feed.slice(-4).map((k: any) => t('tdm.kill', {by: s.players[k.by]?.name || '?', to: s.players[k.to]?.name || '?', weapon: t('tdm.weapon.' + k.w)})).join('\n')
 $('mark').hidden = performance.now() > markEnd
 const board = $('board'); board.hidden = !keys.has('Tab') && s.phase !== 'end'
 if (!board.hidden) board.textContent = [0, 1].map(team => t('tdm.team.' + team) + '\n' + (Object.values(s.players) as any[]).filter(q => q.team === team).sort((a, b) => b.kills - a.kills).map(q => t('tdm.row', {name: q.name, kills: q.kills, deaths: q.deaths})).join('\n')).join('\n\n')
}
let last = performance.now()
function frame(ms: number) {
 requestAnimationFrame(frame)
 const dt = Math.min(.1, (ms - last) / 1000); last = ms
 if (innerWidth !== renderer.domElement.width / renderer.getPixelRatio() || innerHeight !== renderer.domElement.height / renderer.getPixelRatio()) {renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix()}
 const p = s?.players?.[id]
 if (p) {
  // Beim (Wieder-)Einstieg schaut man in die Richtung, die der Server vorgibt (zur Mitte der Halle)
  if (p.dead <= 0 && wasDead) {yaw = p.yaw; pitch = 0}
  wasDead = p.dead > 0
  // Schießen: höchstens so oft wie die Waffe kann (der Server prüft das ohnehin)
  if (firing && p.dead <= 0 && ms - lastShot > WEAPONS[p.weapon].gap * 1000 + 15) {lastShot = ms; room.send('fire', {yaw, pitch, ads: aiming}); if (p.mag > 0 && p.reload <= 0) audio.play('gun.shot', {gain: .7})}
  if (p.weapon !== 'carbine') firing = firing && ms - lastShot < 5 // Pistole und Flinte: ein Schuss je Klick
  camera.position.lerp(new THREE.Vector3(p.x, eye(p), p.z), Math.min(1, dt * 18)); camera.rotation.set(pitch, yaw, 0)
  held.visible = p.dead <= 0
  for (const [qid, q] of Object.entries(s.players) as [string, any][]) {
   if (qid === id) continue
   let g = figures.get(qid)
   if (!g || g.userData.team !== q.team) {if (g) scene.remove(g); g = figure(q.team); g.userData.team = q.team; figures.set(qid, g)}
   g.visible = q.dead <= 0 && !q.away
   g.position.lerp(new THREE.Vector3(q.x, 0, q.z), Math.min(1, dt * 14)); g.rotation.y = q.yaw
   g.scale.y = q.duck ? BODY.duckH / BODY.h : 1
  }
  for (const [qid, g] of figures) if (!s.players[qid]) {scene.remove(g); figures.delete(qid)}
  // Neue Schüsse als Leuchtspur, eigene Treffer am Fadenkreuz
  for (const q of s.shots) {
   if (q.n <= lastSeen) continue
   lastSeen = q.n
   const by = s.players[q.by]; if (!by) continue
   tracer(new THREE.Vector3(by.x, eye(by) - .15, by.z), new THREE.Vector3(q.x, q.y, q.z), q.by === id)
   if (q.by === id && q.to) markEnd = performance.now() + 160
   if (q.by !== id) audio.play('gun.shot', {gain: Math.max(.05, .6 - Math.hypot(by.x - p.x, by.z - p.z) / 60)})
  }
  if (s.kills > lastKill) {if (s.feed.at(-1)?.to === id) audio.play('player.hit'); lastKill = s.kills}
  hud(p)
 }
 for (let i = tracers.length - 1; i >= 0; i--) if (ms > tracers[i].end) {scene.remove(tracers[i].line); tracers[i].line.geometry.dispose(); tracers.splice(i, 1)}
 renderer.render(scene, camera)
}
requestAnimationFrame(frame)
